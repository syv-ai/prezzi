import { dirname } from 'node:path'
import type { ResolvedSlidevOptions } from '@slidev/types'
import { readJoinConfig } from '@syv/prezzi/lib/join-config.mjs'
import type { Plugin, ViteDevServer } from 'vite'
import { type AudienceSnapshot, audienceEvents, readAction, readElementSpec } from './audience-events.ts'
import { type ElementSpec, leaderboard, summarize, type Summary } from './audience-results.ts'
import { createSession, type Session } from './audience-session.ts'
import { findForExport } from './audience-store.ts'

const VIRTUAL = 'virtual:syv-audience-results'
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
  const locale = String(headmatter().lang ?? '').toLowerCase().startsWith('en') ? 'en' : 'da'

  const results: Plugin = {
    name: 'syv-audience-results',
    resolveId: id => (id === VIRTUAL ? RESOLVED : null),
    async load(id) {
      if (id !== RESOLVED) return null
      const data = enabled() && options.mode !== 'dev' ? await exportedResults(deckDir) : null
      return `export default ${JSON.stringify(data)}`
    },
  }
  if (options.mode !== 'dev') return [results]

  const live: Plugin = {
    name: 'syv-audience-session',
    apply: 'serve',
    async configureServer(server: ViteDevServer) {
      /** Which windows show which element; the session sees only the union. */
      const showing = new Map<string, Set<Client>>()
      const specs = new Map<string, ElementSpec>()
      const leaving = new Map<string, ReturnType<typeof setTimeout>>()
      let session: Session | null = null

      const show = (client: Client, spec: ElementSpec) => {
        clearTimeout(leaving.get(spec.id))
        leaving.delete(spec.id)
        let windows = showing.get(spec.id)
        if (!windows) showing.set(spec.id, windows = new Set())
        if (!windows.has(client)) {
          windows.add(client)
          client.socket?.once?.('close', () => hide(client, spec.id))
        }
        specs.set(spec.id, spec)
        session?.activate(spec)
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
        if (spec) show(client, spec)
      })
      server.ws.on(audienceEvents.deactivate, (data: unknown, client: Client) => {
        const id = (data as { id?: unknown } | null)?.id
        if (typeof id === 'string') hide(client, id)
      })
      server.ws.on(audienceEvents.action, (data: unknown) => {
        const action = readAction(data)
        if (!action || !session) return
        switch (action.type) {
          case 'start': return void session.start({ rehearsal: action.rehearsal }).catch(error => console.error('[audience] could not start:', error))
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
      session = deps.createSession({ deckDir, locale, config })
      for (const spec of specs.values()) session.activate(spec)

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
    },
  }
  return [results, live]
}
