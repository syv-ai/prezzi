/**
 * Images added with the editor's + menu. POST /__prezzi_upload takes a PNG or JPEG
 * (checked by decoding it, not by its name or MIME type) and writes it to the deck's
 * public/uploads/<random>.<ext>; /uploads/<file> serves it at once, without waiting
 * for Vite to notice the new public file. DELETE /__prezzi_upload/<file> removes an
 * upload this server wrote whose element never reached the slide.
 *
 * "Billede fra prompt" lands the same way: POST /__prezzi_image { prompt } has the
 * machine's own image model (@prezzi/cli/lib/image-config.mjs, setup/image-generate.ts)
 * draw it, checks the answer as an upload is checked and saves it beside the uploads,
 * so the slide gets the same element either way. GET /__prezzi_image says whether a
 * model is set up (never its key). A request that goes away stops the generation and
 * leaves no file.
 */
import type { ResolvedSlidevOptions } from '@slidev/types'
import type { Plugin, ViteDevServer } from 'vite'
import { randomBytes } from 'node:crypto'
import jpeg from 'jpeg-js'
import { inflateSync } from 'node:zlib'
import fs from 'node:fs/promises'
import { constants as fsConstants } from 'node:fs'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readImageConfig } from '@prezzi/cli/lib/image-config.mjs'
import { generateImage, ImageGenerationError, type ImageConfig } from './image-generate.ts'

const maxImageSize = 10 * 1024 * 1024
const maxRequestSize = maxImageSize + 64 * 1024

const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])
const maxPngDecodedSize = 64 * 1024 * 1024
const crc32Table = Uint32Array.from({ length: 256 }, (_, index) => {
  let crc = index
  for (let bit = 0; bit < 8; bit++)
    crc = (crc & 1) ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1
  return crc >>> 0
})

function pngCrc32(data: Buffer): number {
  let crc = 0xFFFFFFFF
  for (const byte of data)
    crc = crc32Table[(crc ^ byte) & 0xFF] ^ (crc >>> 8)
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function validPng(data: Buffer): boolean {
  try {
    if (data.length < 57 || !data.subarray(0, 8).equals(pngSignature))
      return false
    let offset = 8
    let width = 0
    let height = 0
    let bitDepth = 0
    let colorType = 0
    let interlace = 0
    let paletteSize = 0
    let seenIdat = false
    const compressed: Buffer[] = []
    let ended = false
    while (offset + 12 <= data.length) {
      const length = data.readUInt32BE(offset)
      const end = offset + 12 + length
      if (end > data.length)
        return false
      const type = data.toString('ascii', offset + 4, offset + 8)
      const payload = data.subarray(offset + 8, offset + 8 + length)
      const chunkData = data.subarray(offset + 4, offset + 8 + length)
      if (pngCrc32(chunkData) !== data.readUInt32BE(offset + 8 + length))
        return false
      if (type === 'IHDR') {
        if (offset !== 8 || length !== 13)
          return false
        width = payload.readUInt32BE(0)
        height = payload.readUInt32BE(4)
        bitDepth = payload[8]
        colorType = payload[9]
        interlace = payload[12]
        if (!width || !height || width * height > 100_000_000 || payload[10] || payload[11] || interlace > 1)
          return false
      } else if (type === 'PLTE') {
        if (seenIdat || paletteSize || length < 3 || length > 768 || length % 3 !== 0 || colorType === 0 || colorType === 4)
          return false
        paletteSize = length / 3
      } else if (type === 'IDAT') {
        if (colorType === 3 && !paletteSize)
          return false
        seenIdat = true
        compressed.push(payload)
      } else if (type === 'IEND') {
        if (length || end !== data.length)
          return false
        ended = true
        break
      }
      offset = end
    }
    if (!ended || !width || !compressed.length || ![0, 2, 3, 4, 6].includes(colorType) || (colorType === 3 && (!paletteSize || paletteSize > 2 ** bitDepth)))
      return false
    const channels = ({ 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 } as Record<number, number>)[colorType]
    const bitsPerPixel = channels * bitDepth
    if (![1, 2, 4, 8, 16].includes(bitDepth) || (colorType === 2 && bitDepth < 8) || (colorType === 4 && bitDepth < 8) || (colorType === 6 && bitDepth < 8) || (colorType === 3 && bitDepth === 16))
      return false
    const passes: [number, number, number, number][] = interlace === 0
      ? [[0, 0, 1, 1]]
      : [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]]
    const passRows = passes.flatMap(([xStart, yStart, xStep, yStep]) => {
      const passWidth = width > xStart ? Math.ceil((width - xStart) / xStep) : 0
      const passHeight = height > yStart ? Math.ceil((height - yStart) / yStep) : 0
      return passWidth && passHeight
        ? [{ rowLength: Math.ceil(passWidth * bitsPerPixel / 8) + 1, rowCount: passHeight }]
        : []
    })
    const expectedLength = passRows.reduce((total, pass) => total + pass.rowLength * pass.rowCount, 0)
    if (expectedLength > maxPngDecodedSize)
      return false
    const decoded = inflateSync(Buffer.concat(compressed), { maxOutputLength: expectedLength })
    if (decoded.length !== expectedLength)
      return false
    let decodedOffset = 0
    for (const { rowLength, rowCount } of passRows) {
      for (let row = 0; row < rowCount; row++) {
        if (decoded[decodedOffset] > 4)
          return false
        decodedOffset += rowLength
      }
    }
    return true
  } catch {
    return false
  }
}

function validJpeg(data: Buffer): boolean {
  if (data.length < 20 || data[0] !== 0xFF || data[1] !== 0xD8 || data[data.length - 2] !== 0xFF || data[data.length - 1] !== 0xD9)
    return false
  try {
    // jpeg-js counts its working buffers too: a 16 MP image needs about 290 MB.
    const decoded = jpeg.decode(data, { useTArray: true, tolerantDecoding: false, maxResolutionInMP: 16, maxMemoryUsageInMB: 512 })
    return decoded.width > 0 && decoded.height > 0 && decoded.data.length === decoded.width * decoded.height * 4
  } catch {
    return false
  }
}

const imageTypes = [
  { ext: 'png', mime: 'image/png', matches: validPng },
  { ext: 'jpg', mime: 'image/jpeg', matches: validJpeg },
] as const

export function isTrustedSameOriginRequest(req: IncomingMessage): boolean {
  const site = req.headers['sec-fetch-site']
  if (site && site !== 'same-origin')
    return false
  const origin = req.headers.origin
  const host = req.headers.host
  if (!origin || !host)
    return false
  try {
    const parsed = new URL(origin)
    return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && parsed.host.toLowerCase() === host.toLowerCase()
  } catch {
    return false
  }
}

function json(res: ServerResponse, status: number, body: object) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  res.end(JSON.stringify(body))
}

function boundaryFrom(contentType: string | undefined) {
  if (!contentType || !/^multipart\/form-data(?:;|$)/i.test(contentType))
    return undefined
  const match = /(?:^|;)\s*boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType)
  return (match?.[1] || match?.[2])?.trim()
}

export function readImagePart(body: Buffer, boundary: string): Buffer | undefined {
  const marker = Buffer.from(`--${boundary}`)
  let cursor = body.indexOf(marker)
  if (cursor < 0)
    return undefined
  cursor += marker.length
  while (cursor < body.length) {
    if (body.subarray(cursor, cursor + 2).equals(Buffer.from('--')))
      break
    if (!body.subarray(cursor, cursor + 2).equals(Buffer.from('\r\n')))
      return undefined
    cursor += 2
    const headerEnd = body.indexOf(Buffer.from('\r\n\r\n'), cursor)
    if (headerEnd < 0)
      return undefined
    const headers = body.toString('latin1', cursor, headerEnd)
    const disposition = /^content-disposition:\s*form-data;[^\r\n]*\bname="image"(?:;|$)/im.test(headers)
    const dataStart = headerEnd + 4
    const next = body.indexOf(Buffer.from(`\r\n--${boundary}`), dataStart)
    if (next < 0)
      return undefined
    if (disposition)
      return body.subarray(dataStart, next)
    cursor = next + 2 + marker.length
  }
  return undefined
}

export function getImageType(data: Buffer) {
  return imageTypes.find(candidate => candidate.matches(data))
}

function serveUploadedImage(userRoot: string, req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void, base = '') {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    next()
    return
  }

  const [pathname, query = ''] = (req.url || '').split('?')
  // Slidev compiles <img src="/uploads/…"> into an import of the image, which asks
  // for it with ?import and expects a module whose default export is its URL.
  const asModule = new URLSearchParams(query).has('import')
  const match = new RegExp(`^\\/uploads\\/([a-f0-9]{32})\\.(png|jpg)$`).exec(pathname.slice(base.length))
  if (!match) {
    next()
    return
  }

  const [, filename, ext] = match
  const mime = ext === 'png' ? 'image/png' : 'image/jpeg'
  const publicDir = path.resolve(userRoot, 'public')
  const uploadDir = path.resolve(publicDir, 'uploads')
  const filePath = path.join(uploadDir, `${filename}.${ext}`)

  void (async () => {
    let handle: Awaited<ReturnType<typeof fs.open>> | undefined
    try {
      const [publicInfo, uploadInfo] = await Promise.all([fs.lstat(publicDir), fs.lstat(uploadDir)])
      if (!publicInfo.isDirectory() || publicInfo.isSymbolicLink()
        || !uploadInfo.isDirectory() || uploadInfo.isSymbolicLink()) {
        next()
        return
      }

      handle = await fs.open(filePath, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW)
      const info = await handle.stat()
      if (!info.isFile()) {
        await handle.close()
        next()
        return
      }

      res.statusCode = 200
      if (asModule) {
        res.setHeader('Content-Type', 'text/javascript')
        res.end(`export default ${JSON.stringify(`${base}/uploads/${filename}.${ext}`)}`)
        return
      }
      res.setHeader('Content-Type', mime)
      res.setHeader('Content-Length', info.size)
      res.setHeader('X-Content-Type-Options', 'nosniff')
      if (req.method === 'HEAD') {
        res.end()
        return
      }
      res.end(await handle.readFile())
    }
    catch (error) {
      if (handle)
        await handle.close().catch(() => {})
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT' || code === 'ELOOP' || code === 'ENOTDIR') {
        next()
        return
      }
      next(error)
    }
    finally {
      if (handle)
        await handle.close().catch(() => {})
    }
  })()
}

/** Writes a checked image to public/uploads/<random>.<ext> and returns its file name. */
async function saveUpload(userRoot: string, image: Buffer, ext: string, written: Set<string>) {
  const filename = `${randomBytes(16).toString('hex')}.${ext}`
  const uploadDir = path.resolve(userRoot, 'public', 'uploads')
  const publicDir = path.resolve(userRoot, 'public')
  if (!uploadDir.startsWith(`${publicDir}${path.sep}`))
    throw new Error('Upload path is invalid')
  await fs.mkdir(uploadDir, { recursive: true })
  const [publicInfo, info] = await Promise.all([fs.lstat(publicDir), fs.lstat(uploadDir)])
  if (!publicInfo.isDirectory() || publicInfo.isSymbolicLink() || !info.isDirectory() || info.isSymbolicLink())
    throw new Error('Unsafe upload directory')
  await fs.writeFile(path.join(uploadDir, filename), image, { flag: 'wx' })
  written.add(filename)
  return filename
}

const maxPromptLength = 2000
const generationTimeout = 3 * 60 * 1000

export interface ImageGenerationDeps {
  readConfig?: () => Promise<ImageConfig | null>
  fetch?: typeof globalThis.fetch
  timeoutMs?: number
  orphanTimeoutMs?: number
}

/** POST /__prezzi_image { prompt }: the image model's answer, saved as an upload. */
function generateImageRoute(userRoot: string, written: Set<string>, pending: Map<string, ReturnType<typeof setTimeout>>, active: { count: number }, deps: ImageGenerationDeps) {
  const readConfig = deps.readConfig ?? (() => readImageConfig() as Promise<ImageConfig | null>)
  return (req: IncomingMessage, res: ServerResponse) => {
    const address = req.socket?.remoteAddress ?? ''
    const loopback = address === '::1' || address === '127.0.0.1' || address.startsWith('::ffff:127.')
    if (!loopback) { json(res, 403, { error: 'Image generation is available from this machine only' }); return }
    // A same-origin GET carries no Origin header; Sec-Fetch-Site still names another site.
    const site = req.headers['sec-fetch-site']
    if (req.method === 'GET' ? !!site && site !== 'same-origin' : !isTrustedSameOriginRequest(req)) {
      json(res, 403, { error: 'Cross-origin request is not allowed' })
      return
    }
    if (req.method === 'GET' && (req.url ?? '/') === '/') {
      readConfig().then((config) => {
        json(res, 200, config && !config.problem
          ? { configured: true, provider: config.provider, model: config.model }
          : { configured: false, ...(config?.problem ? { problem: config.problem } : {}) })
      }, () => json(res, 200, { configured: false }))
      return
    }
    if (req.method === 'POST' && (req.url ?? '/') === '/ack') {
      const filename = /^\/([a-f0-9]{32}\.(?:png|jpg))$/.exec(String(req.headers['x-prezzi-image'] ?? ''))?.[1]
      if (!filename || !written.has(filename)) { json(res, 404, { error: 'Unknown generated image' }); return }
      const timer = pending.get(filename)
      if (timer) clearTimeout(timer)
      pending.delete(filename)
      json(res, 200, {})
      return
    }
    if (req.method !== 'POST' || (req.url ?? '/') !== '/') {
      json(res, 405, { error: 'Method not allowed' })
      return
    }
    // JSON only: a page elsewhere can't send it without a preflight.
    if (!/^application\/json(?:;|$)/i.test(req.headers['content-type'] ?? '')) {
      json(res, 415, { error: 'Expected application/json' })
      return
    }
    if (active.count >= 1) { json(res, 429, { reason: 'unavailable', detail: 'An image is already being generated' }); return }
    active.count++
    let activeSlot = true
    const releaseSlot = () => { if (activeSlot) { activeSlot = false; active.count-- } }
    // The page went away (cancel, reload, closed tab): stop the model, save nothing.
    const gone = new AbortController()
    res.once?.('close', () => { if (!res.writableFinished) gone.abort() })
    const fail = (status: number, reason: string, detail = '') => {
      releaseSlot()
      json(res, status, { error: detail || reason, reason, ...(detail ? { detail } : {}) })
    }
    collectBody(req, 64 * 1024).then(async (body) => {
      let prompt: unknown
      try { prompt = JSON.parse(body.toString('utf8'))?.prompt } catch {}
      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > maxPromptLength)
        return fail(400, 'prompt', `A prompt of 1 to ${maxPromptLength} characters is required`)
      const config = await readConfig().catch(() => null)
      const signal = AbortSignal.any([gone.signal, AbortSignal.timeout(deps.timeoutMs ?? generationTimeout)])
      const result = await generateImage(prompt.trim(), config, { fetch: deps.fetch, signal })
      if (gone.signal.aborted) return
      const type = result.data.length <= maxImageSize ? getImageType(result.data) : undefined
      if (!type)
        return fail(502, 'failed', result.data.length > maxImageSize ? 'The image is larger than 10 MB' : 'The model did not answer with a PNG or JPEG image')
      const filename = await saveUpload(userRoot, result.data, type.ext, written)
      if (gone.signal.aborted) {
        written.delete(filename)
        await fs.unlink(path.join(userRoot, 'public', 'uploads', filename)).catch(() => {})
        return
      }
      pending.set(filename, setTimeout(() => {
        pending.delete(filename)
        // The slide write may have succeeded even when both its HTTP response and
        // the client's acknowledgement were lost. Only collect the file when the
        // deck confirms it is not referenced; unreadable slide state is inconclusive.
        void fs.readFile(path.join(userRoot, 'slides.md'), 'utf8').then((slides) => {
          if (slides.includes(`/uploads/${filename}`)) return
          if (!written.delete(filename)) return
          return fs.unlink(path.join(userRoot, 'public', 'uploads', filename)).catch(() => {})
        }).catch(() => {})
      }, deps.orphanTimeoutMs ?? 5 * 60 * 1000).unref())
      releaseSlot()
      json(res, 200, { url: `/uploads/${filename}` })
    }).catch((error: unknown) => {
      if (gone.signal.aborted) return
      if (error instanceof ImageGenerationError)
        return fail(error.reason === 'not-configured' || error.reason === 'config' ? 503 : 502, error.reason, error.detail)
      if ((error as Error)?.message === 'Request too large')
        return fail(413, 'prompt', 'The request is too large')
      fail(500, 'failed', 'Could not save the image')
    }).finally(releaseSlot)
  }
}

export function createImageUploadPlugin({ userRoot }: ResolvedSlidevOptions, deps: ImageGenerationDeps = {}): Plugin {
  // Files this server wrote, the only ones DELETE may remove.
  const written = new Set<string>()
  const pending = new Map<string, ReturnType<typeof setTimeout>>()
  const active = { count: 0 }
  return {
    name: 'prezzi-image-upload',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      const base = server.config.base.replace(/\/$/, '')
      server.middlewares.use((req, res, next) => serveUploadedImage(userRoot, req, res, next, base))
      server.middlewares.use(`${base}/__prezzi_image`, generateImageRoute(userRoot, written, pending, active, deps))
      server.middlewares.use(`${base}/__prezzi_upload`, (req, res) => {
        if (!isTrustedSameOriginRequest(req)) {
          json(res, 403, { error: 'Cross-origin upload is not allowed' })
          return
        }
        if (req.method === 'DELETE') {
          const filename = /^\/([a-f0-9]{32}\.(?:png|jpg))$/.exec(req.url ?? '')?.[1]
          if (!filename || !written.has(filename)) {
            json(res, 404, { error: 'Not an upload from this session' })
            return
          }
          fs.unlink(path.join(path.resolve(userRoot, 'public', 'uploads'), filename)).then(() => {
            const timer = pending.get(filename)
            if (timer) clearTimeout(timer)
            pending.delete(filename)
            written.delete(filename)
            json(res, 200, {})
          }, () => json(res, 500, { error: 'Could not remove image' }))
          return
        }
        if (req.method !== 'POST' || (req.url ?? '/') !== '/') {
          json(res, 405, { error: 'Method not allowed' })
          return
        }
        const boundary = boundaryFrom(req.headers['content-type'])
        if (!boundary || boundary.length > 200 || /[\r\n]/.test(boundary)) {
          json(res, 400, { error: 'Expected multipart/form-data with an image field' })
          return
        }
        collectBody(req, maxRequestSize).then((body) => {
          const image = readImagePart(body, boundary)
          if (!image?.length) {
            json(res, 400, { error: 'Missing image field' })
            return
          }
          if (image.length > maxImageSize) {
            json(res, 413, { error: 'Image is too large' })
            return
          }
          const type = getImageType(image)
          if (!type) {
            json(res, 415, { error: 'Unsupported or invalid image type' })
            return
          }
          return saveUpload(userRoot, image, type.ext, written).then((filename) => {
            json(res, 200, { url: `/uploads/${filename}` })
          })
        }).catch((error: unknown) => {
          if ((error as Error).message === 'Request too large') {
            json(res, 413, { error: 'Request is too large' })
            return
          }
          json(res, 500, { error: 'Could not save image' })
        })
      })
    },
  }
}

function collectBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer | string) => {
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > limit) {
        reject(new Error('Request too large'))
        req.resume()
      }
      else {
        chunks.push(buffer)
      }
    })
    req.on('end', () => resolve(Buffer.concat(chunks)))
    req.on('error', reject)
  })
}
