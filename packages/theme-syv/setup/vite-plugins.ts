import { realpath } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'
import type { ResolvedSlidevOptions } from '@slidev/types'
import { VisualSyncError } from './visual-sync'
import { createImageUploadPlugin } from './image-upload'
import { deckRevision, inspectDeckStructure, loadDeck, syncDeckStructureChange, syncDeckVisualChanges } from './visual-deck'

const MAX_BODY = 256 * 1024

/**
 * A deck outside this workspace (a Holi vault's `<name>.deck`) has no
 * node_modules of its own, so a deck file that imports a package by name
 * (`slidev-theme-syv/components/SlideFrame.vue` in a deck-local layout) finds
 * nothing from where it is. Such an import falls back to resolving from the
 * theme's own package, as it would inside a deck in presentations/. An import
 * the deck can resolve itself is untouched.
 */
function deckImportsFromTheme(options: ResolvedSlidevOptions): Plugin {
  const anchor = join(options.themeRoots[0] ?? options.cliRoot, 'package.json')
  const bare = (id: string) => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('\0') && !id.includes(':')
  return {
    name: 'syv-deck-imports-from-theme',
    enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (importer === undefined || !bare(source) || importer === anchor) return null
      const own = await this.resolve(source, importer, { ...opts, skipSelf: true })
      if (own !== null) return own
      return this.resolve(source, anchor, { ...opts, skipSelf: true })
    },
  }
}

export default function syvVitePlugins(options: ResolvedSlidevOptions): Plugin[] {
  return [deckImportsFromTheme(options), ...[visualEditSync(options)].flat(), ...(options.mode === 'dev' ? [createImageUploadPlugin(options)] : [])]
}

function visualEditSync(options: ResolvedSlidevOptions): Plugin | Plugin[] {
  if (options.mode !== 'dev') return []
  // The deck entry. Slides it imports with `src:` are edited in their own files.
  let slidesPath = ''
  const roots = options.roots ?? []
  let pending = Promise.resolve()
  return {
    name: 'pi-visual-edit-sync',
    apply: 'serve',
    async configResolved() {
      slidesPath = await realpath(options.entry)
    },
    configureServer(server) {
      // The editor holds a slide's hot updates while its text is being typed
      // (visual-editor.ts) and asks for them once focus leaves; send them back
      // to that page only.
      const hot = server.environments?.client?.hot ?? server.ws
      hot.on('syv:release-updates', (data: { updates?: unknown }, client: { send: (payload: any) => void }) => {
        const updates = (Array.isArray(data?.updates) ? data.updates : []).filter((update: any) => update?.type === 'js-update'
          && typeof update.path === 'string' && typeof update.acceptedPath === 'string' && Number.isFinite(update.timestamp))
        if (updates.length) client.send({ type: 'update', updates })
      })
      server.middlewares.use('/__pi_visual_edit', async (req, res) => {
        res.setHeader('content-type', 'application/json; charset=utf-8')
        const fail = (code: number, message: string) => { res.statusCode = code; res.end(JSON.stringify({ error: message })) }
        if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) return fail(403, 'Local requests only')
        const origin = req.headers.origin
        if (origin) {
          try {
            const url = new URL(origin)
            const host = new URL(`http://${req.headers.host}`).host
            if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname) || url.host !== host) return fail(403, 'Same local origin required')
          } catch { return fail(403, 'Invalid origin') }
        }
        if (req.method === 'GET' && req.url === '/state') {
          try { res.end(JSON.stringify({ revision: deckRevision(await loadDeck(slidesPath, roots)) })) }
          catch { fail(500, 'Could not read the deck') }
          return
        }
        // GET /receipt?slideNumber=2&path=0,1 returns { revision, receipt: { slideNumber, path, tag, hash } }.
        if (req.method === 'GET' && req.url?.startsWith('/receipt?')) {
          try {
            const url = new URL(req.url, 'http://localhost')
            const slideNumber = Number(url.searchParams.get('slideNumber'))
            const rawPath = url.searchParams.get('path')
            if (rawPath === null || !/^(?:\d{1,3})(?:,\d{1,3}){0,19}$|^$/.test(rawPath)) return fail(400, 'Invalid source path')
            const path = rawPath === '' ? [] : rawPath.split(',').map(Number)
            const hint = {
              ...(url.searchParams.has('tag') ? { tag: url.searchParams.get('tag')! } : {}),
              ...(url.searchParams.has('className') ? { className: url.searchParams.get('className')! } : {}),
              ...(url.searchParams.has('text') ? { text: url.searchParams.get('text')! } : {}),
              ...(url.searchParams.has('identity') ? { identity: url.searchParams.get('identity')! } : {}),
              ...(url.searchParams.has('occurrence') ? { occurrence: Number(url.searchParams.get('occurrence')) } : {}),
              ...(url.searchParams.has('candidateCount') ? { candidateCount: Number(url.searchParams.get('candidateCount')) } : {}),
            }
            res.end(JSON.stringify(await inspectDeckStructure(slidesPath, slideNumber, path, Object.keys(hint).length ? hint : undefined, roots)))
          } catch (error) {
            fail(error instanceof VisualSyncError ? error.status : 400, error instanceof Error ? error.message : 'Invalid receipt request')
          }
          return
        }
        if (req.method !== 'POST' || !['/sync', '/structure'].includes(req.url ?? '')) return fail(404, 'Unknown visual-edit route')
        try {
          const chunks: Buffer[] = []
          let total = 0
          for await (const chunk of req) {
            total += chunk.length
            if (total > MAX_BODY) return fail(413, 'Sync batch too large')
            chunks.push(Buffer.from(chunk))
          }
          const body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
          if (typeof body?.revision !== 'string' || !/^[a-f0-9]{64}$/.test(body.revision)) return fail(400, 'Invalid source revision')
          const next = pending.then(() => req.url === '/structure'
            ? syncDeckStructureChange(slidesPath, body.revision, body.change, roots)
            : syncDeckVisualChanges(slidesPath, body.revision, body.changes, roots).then(revision => ({ revision })))
          pending = next.then(() => {}, () => {})
          res.end(JSON.stringify(await next))
        } catch (error) {
          fail(error instanceof VisualSyncError ? error.status : 400, error instanceof Error ? error.message : 'Invalid sync request')
        }
      })
    },
  }
}
