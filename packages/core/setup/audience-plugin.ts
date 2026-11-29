import { dirname } from 'node:path'
import type { ResolvedSlidevOptions } from '@slidev/types'
import { readJoinConfig } from '@prezzi/cli/lib/join-config.mjs'
import type { Plugin, ViteDevServer } from 'vite'
import { type AudienceSnapshot, audienceEvents, readAction, readElementSpec, readPresenting, readSlide } from './audience-events.ts'
import { type ElementSpec, leaderboard, summarize, type Summary } from './audience-results.ts'
import { createSession, type Session } from './audience-session.ts'
import { findForExport } from './audience-store.ts'
import { language } from '../i18n/index.ts'

const VIRTUAL = 'virtual:prezzi-audience-results'
const RESOLVED = `\0${VIRTUAL}`
/** How long no window may show an element before phones leave it: covers a remount or reload. */
export const DEACTIVATE_GRACE_MS = 1500
const SNAPSHOT_THROTTLE_MS = 100

/** Final results for exports and builds: what the newest real session left behind. */
export async function exportedResults(deckDir: string): Promise<{ summaries: Record<string, Summary>; leaderboard: { name: string; points: number }[] } | null> {
  const found = await findForExport(deckDir)
  if (!found) return null
  const summaries: Record<string, Summary> = {}
  for (const id of Object.keys(found.file.elements)) {
    const summary = summarize(found.file, id)
    if (summary) summaries[id] = summary
  }
  return { summaries, leaderboard: leaderboard(found.file) }
}

type Client = { send(event: string, data?: unknown): void; socket?: { once?(event: 'close', listener: () => void): unknown } }

/**
 * Audience participation for a deck with `audience: true` in its headmatter.
 * In the dev server it holds the session and bridges it to the slides over
 * Vite's WebSocket; in exports and builds it serves the saved results as a
 * virtual module. Phones never talk to this server: only the relay does.
 */
export function createAudiencePlugin(options: ResolvedSlidevOptions, deps = { createSession, readJoinConfig }): Plugin[] {
  const deckDir = dirname(options.entry)
  // Read when needed: Slidev updates options.data in place when slides.md changes, so turning
  // `audience: true` on in a running deck needs no restart.
  const headmatter = () => options.data.headmatter as Record<string, unknown>
  const enabled = () => headmatter().audience === true
  // The phones' language: an explicit `lang:` in the deck, else prezzi's resolved language
  // (deck `language:`, then the machine's, then English). Read when the session opens:
  // the prezzi-language plugin sets it after this plugin is created.
  const locale = (): 'en' | 'da' => {
    const lang = String(headmatter().lang ?? '').toLowerCase()
    if (lang.startsWith('en')) return 'en'
    if (lang.startsWith('da')) return 'da'
    return language === 'da' ? 'da' : 'en'
  }

  const results: Plugin = {
    name: 'prezzi-audience-results',
    resolveId: id => (id === VIRTUAL ? RESOLVED : null),
    async load(id) {
      if (id !== RESOLVED) return null
      const data = enabled() && options.mode !== 'dev' ? await exportedResults(deckDir) : null
      return `export default ${JSON.stringify(data)}`
    },
  }
  if (options.mode !== 'dev') return [results]

  const live: Plugin = {
    name: 'prezzi-audience-session',
    apply: 'serve',
    async configureServer(server: ViteDevServer) {
      /** Which windows show which element; the session sees only the union. */
      const showing = new Map<string, Set<Client>>()
      const specs = new Map<string, { spec: ElementSpec; slide?: number }>()
      const leaving = new Map<string, ReturnType<typeof setTimeout>>()
      let session: Session | null = null
      /**
       * Presenter view's hellos wait until a running room has been resumed (latest per window), so a
       * restarted dev server adopts its room rather than opening a second one. Null once released.
       */
      let heldHellos: Map<string, boolean> | null = new Map()
      const releaseHellos = () => {
        const held = heldHellos
        heldHellos = null
        for (const [window, atEnd] of held ?? []) session?.presenterHello(window, atEnd)
      }

      const show = (client: Client, spec: ElementSpec, slide?: number) => {
        clearTimeout(leaving.get(spec.id))
        leaving.delete(spec.id)
        let windows = showing.get(spec.id)
        if (!windows) showing.set(spec.id, windows = new Set())
        if (!windows.has(client)) {
          windows.add(client)
          client.socket?.once?.('close', () => hide(client, spec.id))
        }
        specs.set(spec.id, { spec, slide })
        session?.activate(spec, slide)
      }
      const hide = (client: Client, id: string) => {
        const windows = showing.get(id)
        if (!windows?.delete(client) || windows.size) return
        clearTimeout(leaving.get(id))
        leaving.set(id, setTimeout(() => {
          leaving.delete(id)
          if (showing.get(id)?.size) return
          showing.delete(id)
          specs.delete(id)
          session?.deactivate(id)
        }, DEACTIVATE_GRACE_MS))
      }

      server.ws.on(audienceEvents.activate, (data: unknown, client: Client) => {
        const spec = readElementSpec(data)
        if (spec) show(client, spec, readSlide(data))
      })
      server.ws.on(audienceEvents.deactivate, (data: unknown, client: Client) => {
        const id = (data as { id?: unknown } | null)?.id
        if (typeof id === 'string') hide(client, id)
      })
      server.ws.on(audienceEvents.presenting, (data: unknown) => {
        const hello = readPresenting(data)
        if (!hello || !enabled()) return
        if (hello.gone) {
          if (heldHellos) heldHellos.delete(hello.window)
          else session?.presenterGone(hello.window)
        }
        else if (heldHellos) heldHellos.set(hello.window, hello.atEnd)
        else session?.presenterHello(hello.window, hello.atEnd)
      })
      server.ws.on(audienceEvents.action, (data: unknown) => {
        const action = readAction(data)
        if (!action || !session) return
        const failed = (what: string) => (error: unknown) => console.error(`[audience] could not ${what}:`, error)
        switch (action.type) {
          // Opening a room, or changing its phase, needs `audience: true`; closing one never does.
          case 'test': return void (enabled() && session.openRehearsal().catch(failed('open the room')))
          case 'go-live': return void (enabled() && session.goLive().catch(failed('go live')))
          case 'back-to-rehearsal': return void (enabled() && session.backToRehearsal().catch(failed('go back to rehearsal')))
          case 'stop': return void session.stop().catch(error => console.error('[audience] could not stop:', error))
          case 'start-quiz': return session.startQuiz(action.id)
          case 'reset': return session.reset(action.id)
          case 'hide': return session.hide(action.id, action.itemId)
        }
      })
      server.ws.on(audienceEvents.hello, (_: unknown, client: Client) => {
        if (session) client.send(audienceEvents.snapshot, session.snapshot())
      })

      const config = await deps.readJoinConfig().catch(() => null)
      session = deps.createSession({ deckDir, locale: locale(), config })
      for (const { spec, slide } of specs.values()) session.activate(spec, slide)

      let pending: ReturnType<typeof setTimeout> | undefined
      session.onChange(() => {
        if (pending) return
        pending = setTimeout(() => {
          pending = undefined
          const snapshot: AudienceSnapshot = session!.snapshot()
          server.ws.send(audienceEvents.snapshot, snapshot)
        }, SNAPSHOT_THROTTLE_MS)
      })
      server.ws.send(audienceEvents.snapshot, session.snapshot())
      server.httpServer?.once('close', () => { void session?.close() })
      // Ctrl+C, prezzi quitting or Slidev's own quit don't close the HTTP server first: save on the way out.
      const save = () => { try { session?.flushSync() } catch (error) { console.error('[audience] could not save:', error) } }
      process.once('exit', save)
      for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const)
        process.once(signal, () => { save(); process.kill(process.pid, signal) })
      if (enabled()) await session.resumeIfLive().catch(error => console.error('[audience] could not resume:', error))
      releaseHellos()
    },
  }
  return [results, live]
}
