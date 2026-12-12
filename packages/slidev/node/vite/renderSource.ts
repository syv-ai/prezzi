import type { SlidevData } from '@slidev/types'
import type { ServerResponse } from 'node:http'
import type { ViteDevServer } from 'vite'
import { createHash } from 'node:crypto'

export const renderSourceId = '/@slidev/render-source'
const marker = /<div data-prezzi-render-source-snapshot="([A-Za-z0-9_-]+)"><\/div>/

function entryFingerprint(raw: string) {
  return createHash('sha256').update(raw, 'utf8').digest('hex')
}

export function stampSlideSource(content: string, stamp: { epoch: number, fingerprint: string }, layout: unknown) {
  const encoded = Buffer.from(JSON.stringify({ stamp, layout })).toString('base64url')
  return `${content}\n\n<div data-prezzi-render-source-snapshot="${encoded}"></div>\n`
}

export function extractRenderSource(code: string) {
  const match = code.match(marker)
  if (!match) throw new Error('Missing compiled entry snapshot')
  return {
    code: code.replace(marker, ''),
    ...JSON.parse(Buffer.from(match[1], 'base64url').toString('utf8')),
  } as { code: string, stamp: { epoch: number, fingerprint: string }, layout: string | null }
}

export function createRenderSource(data: SlidevData, enabled: boolean) {
  let epoch = 1
  let raw = data.entry.raw
  let pending = { epoch, fingerprint: entryFingerprint(raw) }
  let failed = false
  const clients = new Set<ServerResponse>()
  const snapshot = () => ({
    stamp: pending,
    slides: enabled
      ? data.slides.map(slide => ({
          ...slide,
          frontmatter: structuredClone(slide.frontmatter),
          source: { ...slide.source },
        }))
      : data.slides,
    headmatter: enabled ? structuredClone(data.headmatter) : data.headmatter,
  })
  let compiled = snapshot()
  const send = (client: ServerResponse, kind: string) => {
    client.write(`data: ${JSON.stringify({ kind, stamp: pending })}\n\n`)
  }
  return {
    get enabled() { return enabled },
    capture() { return compiled },
    isCurrent(entryRaw: string) { return !enabled || entryRaw === raw },
    configureServer(server: ViteDevServer) {
      if (!enabled) return
      server.middlewares.use((req, res, next) => {
        if (req.url !== '/__prezzi_render_source_events') return next()
        if (req.method !== 'GET') {
          res.statusCode = 405
          return res.end()
        }
        res.setHeader('content-type', 'text/event-stream')
        res.setHeader('cache-control', 'no-store')
        res.setHeader('connection', 'keep-alive')
        res.flushHeaders()
        clients.add(res)
        send(res, 'pending')
        if (failed) send(res, 'failed')
        res.once('close', () => clients.delete(res))
      })
    },
    invalidate(nextRaw: string) {
      if (!enabled || nextRaw === raw)
        return null
      raw = nextRaw
      failed = false
      pending = { epoch: ++epoch, fingerprint: entryFingerprint(raw) }
      for (const client of clients) send(client, 'pending')
      return pending
    },
    fail(stamp: { epoch: number }) {
      if (stamp.epoch !== pending.epoch) return
      failed = true
      for (const client of clients) send(client, 'failed')
    },
    commit() {
      if (data.entry.raw === raw)
        compiled = snapshot()
    },
    dispose() {
      for (const client of clients) client.end()
      clients.clear()
    },
  }
}
