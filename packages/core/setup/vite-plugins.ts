import { type ChildProcess, spawn } from 'node:child_process'
import { createReadStream } from 'node:fs'
import { mkdtemp, realpath, rm, stat } from 'node:fs/promises'
import type { IncomingMessage } from 'node:http'
import { createRequire } from 'node:module'
import { pipeline } from 'node:stream/promises'
import { tmpdir } from 'node:os'
import { basename, dirname, join, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Plugin } from 'vite'
import type { ResolvedSlidevOptions } from '@slidev/types'
import { VisualSyncError } from './visual-slides'
import { createImageUploadPlugin } from './image-upload'
import { holiRenderSourcePlugin } from './holi-render-source-plugin'
import { createAudiencePlugin } from './audience-plugin'
import { uneditablePropText } from './prop-text-check'
import { readLanguage } from '@prezzi/cli/lib/language-config.mjs'
import { resolveLanguage, setLanguage } from '../i18n'
import { inspectDeckProp, inspectDeckStructure, loadDeck, syncDeckSlideInsert, syncDeckSlideMove, syncDeckStructureChange, syncDeckVisualChanges } from './visual-deck'

const MAX_BODY = 256 * 1024

/** This package's own package.json: where prezzi resolves its own dependencies from. */
const coreAnchor = join(dirname(dirname(fileURLToPath(import.meta.url))), 'package.json')

/**
 * A deck outside this workspace (a Holi vault's `<name>.deck`) has no
 * node_modules of its own, so a deck file that imports a package by name
 * (`@prezzi/core/layout`, or a theme's component in a deck-local layout) finds
 * nothing from where it is. Such an import falls back to resolving from the
 * deck's theme, then its addons, then prezzi itself, as it would inside a deck
 * in presentations/. An import the deck can resolve itself is untouched.
 */
function deckImportsFromPackages(options: ResolvedSlidevOptions): Plugin {
  const anchors = [...options.themeRoots, ...options.addonRoots].map(root => join(root, 'package.json'))
  if (!anchors.includes(coreAnchor)) anchors.push(coreAnchor)
  const bare = (id: string) => !id.startsWith('.') && !id.startsWith('/') && !id.startsWith('\0') && !id.includes(':')
  return {
    name: 'prezzi-deck-imports',
    enforce: 'pre',
    async resolveId(source, importer, opts) {
      if (importer === undefined || !bare(source) || anchors.includes(importer)) return null
      const own = await this.resolve(source, importer, { ...opts, skipSelf: true })
      if (own !== null) return own
      for (const anchor of anchors) {
        const found = await this.resolve(source, anchor, { ...opts, skipSelf: true })
        if (found !== null) return found
      }
      return null
    },
  }
}

/**
 * A deck component that shows a text prop without marking it `data-visual-prop`
 * fails to load, with the file and line, so the deck does not render text the
 * visual editor cannot save. This applies to dev, export and build alike.
 */
function editablePropText(options: ResolvedSlidevOptions): Plugin {
  const components = join(options.userRoot, 'components') + sep
  return {
    name: 'prezzi-editable-prop-text',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('.vue') || !id.startsWith(components)) return null
      const problems = uneditablePropText(code, id)
      if (!problems.length) return null
      const file = id.slice(options.userRoot.length + 1)
      this.error({
        message: problems.map(problem => `${file}:${problem.line}:${problem.column} ${problem.message}`).join('\n'),
        loc: { file: id, line: problems[0].line, column: problems[0].column },
      })
    },
  }
}

/**
 * The language of prezzi's own text (packages/core/i18n): the deck's `language:`
 * headmatter, else this machine's, else English. Set here for text the dev server
 * sends, and handed to the browser as `__PREZZI_LANGUAGE__`, so dev, build and
 * export agree.
 */
function prezziLanguage(options: ResolvedSlidevOptions): Plugin {
  return {
    name: 'prezzi-language',
    async config() {
      const chosen = resolveLanguage(options.data.headmatter.language, await readLanguage())
      setLanguage(chosen)
      return { define: { __PREZZI_LANGUAGE__: JSON.stringify(chosen) } }
    },
  }
}

export default function prezziVitePlugins(options: ResolvedSlidevOptions): Plugin[] {
  return [
    holiRenderSourcePlugin(options.mode === 'dev'),
    prezziLanguage(options),
    deckImportsFromPackages(options),
    editablePropText(options),
    ...[visualEditSync(options)].flat(),
    ...[deckExport(options)].flat(),
    ...(options.mode === 'dev' ? [createImageUploadPlugin(options)] : []),
    ...createAudiencePlugin(options),
  ]
}

/** Why a request to one of the dev server's own endpoints is refused, or null:
 *  they act on this machine's files, so only a page served here may call them. */
function localRequestProblem(req: IncomingMessage): string | null {
  if (!['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')) return 'Local requests only'
  const origin = req.headers.origin
  if (origin) {
    try {
      const url = new URL(origin)
      const host = new URL(`http://${req.headers.host}`).host
      if (!['localhost', '127.0.0.1', '::1'].includes(url.hostname) || url.host !== host) return 'Same local origin required'
    } catch { return 'Invalid origin' }
  }
  return null
}

const EXPORTS: Record<string, { args: string[]; extension: string; type: string }> = {
  'html': { args: ['--format', 'html'], extension: 'html', type: 'text/html; charset=utf-8' },
  'pdf': { args: ['--format', 'pdf'], extension: 'pdf', type: 'application/pdf' },
  'pdf-clicks': { args: ['--format', 'pdf', '--with-clicks'], extension: 'pdf', type: 'application/pdf' },
  'pptx': { args: ['--format', 'pptx'], extension: 'pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
}

/**
 * GET /__prezzi_export?format=html|pdf|pdf-clicks|pptx exports the deck this server
 * serves with `prezzi export` and answers with the file as a download; the
 * nav bar's export menu calls it. Exports run one at a time, into a temporary
 * folder, so nothing is written beside the deck (a Holi vault would sync it).
 * The menu sends `x-prezzi-export: 1`: a header a page elsewhere cannot add
 * without a preflight, so an <img> or link on another site cannot start one.
 */
function deckExport(options: ResolvedSlidevOptions): Plugin | Plugin[] {
  if (options.mode !== 'dev') return []
  const prezzi = join(dirname(createRequire(coreAnchor).resolve('@prezzi/cli/package.json')), 'bin', 'prezzi.mjs')
  const deckDir = dirname(options.entry)
  const title = String(options.data.headmatter.title ?? '') || basename(deckDir).replace(/\.deck$/, '')
  const fileName = title.replace(/[\\/:*?"<>|\n\r]+/g, ' ').trim() || 'slides'
  let running = false
  return {
    name: 'prezzi-deck-export',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__prezzi_export', async (req, res) => {
        const fail = (code: number, message: string) => {
          res.statusCode = code
          res.setHeader('content-type', 'application/json; charset=utf-8')
          res.end(JSON.stringify({ error: message }))
        }
        const problem = localRequestProblem(req) ?? (req.headers['x-prezzi-export'] === '1' ? null : 'Export requests come from the deck\'s menu')
        if (problem) return fail(403, problem)
        const format = new URL(req.url ?? '', 'http://localhost').searchParams.get('format') ?? ''
        const kind = EXPORTS[format]
        if (req.method !== 'GET' || !kind) return fail(404, 'Unknown export')
        if (running) return fail(409, 'An export is already running')
        running = true
        let dir: string | undefined
        let child: ChildProcess | undefined
        let done = false
        // prezzi runs Slidev and a browser in its own process group; stop them all.
        const stop = () => {
          if (child?.pid && child.exitCode === null && child.signalCode === null) try { process.kill(-child.pid, 'SIGTERM') } catch {}
        }
        // The response closes once whether the export succeeds, fails or the page
        // goes away (a reload, a closed tab or Holi pane): stop it, free the lock.
        const cleanUp = () => {
          if (done) return
          done = true
          running = false
          stop()
          process.off('exit', stop)
          if (dir) void rm(dir, { recursive: true, force: true })
        }
        res.once('close', cleanUp)
        process.once('exit', stop)
        try {
          dir = await mkdtemp(join(tmpdir(), 'prezzi-export-'))
          if (done) return void rm(dir, { recursive: true, force: true })
          const file = join(dir, `${fileName}.${kind.extension}`)
          const log: string[] = []
          const code = await new Promise<number | string>((resolve, reject) => {
            child = spawn(process.execPath, [prezzi, 'export', deckDir, ...kind.args, '--output', file], {
              cwd: deckDir,
              detached: true,
              stdio: ['ignore', 'pipe', 'pipe'],
              env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
            })
            const record = (chunk: Buffer) => { log.push(...chunk.toString().split(/\r?\n/).filter(Boolean)); log.splice(0, log.length - 40) }
            child.stdout!.on('data', record)
            child.stderr!.on('data', record)
            child.once('error', reject)
            child.once('exit', (exitCode, signal) => resolve(exitCode ?? signal ?? 1))
          })
          if (done) return
          if (code !== 0) return fail(500, log.slice(-12).join('\n') || `Export failed (${code})`)
          res.setHeader('content-type', kind.type)
          res.setHeader('content-length', String((await stat(file)).size))
          res.setHeader('content-disposition', `attachment; filename="${basename(file).replace(/[^\x20-\x7E]|"/g, '_')}"; filename*=UTF-8''${encodeURIComponent(basename(file))}`)
          await pipeline(createReadStream(file), res)
        } catch (error) {
          if (!res.headersSent) fail(500, error instanceof Error ? error.message : 'Export failed')
          else res.destroy()
        }
      })
    },
  }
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
      // Tell Vite about every file a save wrote rather than wait for its file watcher: on
      // Linux the watcher can miss a second write that lands a few milliseconds after the
      // first (two quick saves), and the server then keeps showing the older text.
      const announce = (paths: string[]) => { for (const path of paths) server.watcher.emit('change', path) }
      const hot = server.environments?.client?.hot ?? server.ws
      hot.on('prezzi:release-updates', (data: { updates?: unknown }, client: { send: (payload: any) => void }) => {
        const updates = (Array.isArray(data?.updates) ? data.updates : []).filter((update: any) => update?.type === 'js-update'
          && typeof update.path === 'string' && typeof update.acceptedPath === 'string' && Number.isFinite(update.timestamp))
        if (updates.length) client.send({ type: 'update', updates })
      })
      server.middlewares.use('/__pi_visual_edit', async (req, res) => {
        res.setHeader('content-type', 'application/json; charset=utf-8')
        const fail = (code: number, message: string, reason?: string) => { res.statusCode = code; res.end(JSON.stringify({ error: message, ...(reason && { reason }) })) }
        const problem = localRequestProblem(req)
        if (problem) return fail(403, problem)
        if (req.method === 'GET' && req.url === '/state') {
          try { res.end(JSON.stringify({ revision: (await loadDeck(slidesPath, roots)).revision })) }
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
        // GET /prop-receipt?slideNumber=2&path=0,1&tag=flow&prop=steps&index=1&text=… checks that a
        // component's prop is literal text in slides.md, so the editor may let it be typed into.
        if (req.method === 'GET' && req.url?.startsWith('/prop-receipt?')) {
          try {
            const url = new URL(req.url, 'http://localhost')
            const rawPath = url.searchParams.get('path') ?? ''
            if (!/^(?:\d{1,3})(?:,\d{1,3}){0,19}$|^$/.test(rawPath)) return fail(400, 'Invalid source path')
            const index = url.searchParams.get('index')
            const target = { kind: 'prop' as const, path: rawPath === '' ? [] : rawPath.split(',').map(Number), tag: url.searchParams.get('tag') ?? '',
              prop: url.searchParams.get('prop') ?? '', ...(index !== null && { index: Number(index) }) }
            res.end(JSON.stringify(await inspectDeckProp(slidesPath, Number(url.searchParams.get('slideNumber')), target, url.searchParams.get('text') ?? '', roots)))
          } catch (error) {
            // A refusal says why, so the editor can tell the author; anything else is the server's own failure.
            res.statusCode = error instanceof VisualSyncError ? error.status : 500
            res.end(JSON.stringify({ error: error instanceof Error ? error.message : 'Prop receipt failed', ...(error instanceof VisualSyncError && error.reason && { reason: error.reason }) }))
          }
          return
        }
        // The nav's restart button: the dev server starts afresh (Slidev re-reads the
        // deck and its setup), and the page reloads once it is back.
        if (req.method === 'POST' && req.url === '/restart') {
          res.end('{}')
          setTimeout(() => void server.restart(), 50)
          return
        }
        if (req.method !== 'POST' || !['/sync', '/structure', '/move', '/slide'].includes(req.url ?? '')) return fail(404, 'Unknown visual-edit route')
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
          // POST /move { revision, from, to }: slide `from` becomes slide `to` (visual-slide-order.ts).
          const next = pending.then(() => req.url === '/structure'
            ? syncDeckStructureChange(slidesPath, body.revision, body.change, roots, announce)
            : req.url === '/move'
              ? syncDeckSlideMove(slidesPath, body.revision, body.from, body.to, roots, announce).then(revision => ({ revision }))
              : req.url === '/slide'
                ? syncDeckSlideInsert(slidesPath, body.revision, body.after, body.undo === true, roots, announce, body.append === true).then(revision => ({ revision }))
                : syncDeckVisualChanges(slidesPath, body.revision, body.changes, roots, announce).then(revision => ({ revision })))
          pending = next.then(() => {}, () => {})
          res.end(JSON.stringify(await next))
        } catch (error) {
          fail(error instanceof VisualSyncError ? error.status : 400, error instanceof Error ? error.message : 'Invalid sync request', error instanceof VisualSyncError ? error.reason : undefined)
        }
      })
    },
  }
}
