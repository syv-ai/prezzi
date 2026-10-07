import type { ResolvedSlidevOptions } from '@slidev/types'
import type { Plugin, ViteDevServer } from 'vite'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs/promises'
import path from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'

const maxImageSize = 10 * 1024 * 1024
const maxRequestSize = maxImageSize + 64 * 1024

const imageTypes = [
  { ext: 'png', mime: 'image/png', matches: (data: Buffer) => data.length >= 45 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) && data.readUInt32BE(8) === 13 && data.toString('ascii', 12, 16) === 'IHDR' && data.readUInt32BE(16) > 0 && data.readUInt32BE(20) > 0 && data.includes(Buffer.from('IEND')) },
  { ext: 'jpg', mime: 'image/jpeg', matches: (data: Buffer) => data.length >= 4 && data[0] === 0xFF && data[1] === 0xD8 && data[2] === 0xFF && data[data.length - 2] === 0xFF && data[data.length - 1] === 0xD9 },
  { ext: 'gif', mime: 'image/gif', matches: (data: Buffer) => data.length >= 14 && ['GIF87a', 'GIF89a'].includes(data.toString('ascii', 0, 6)) && data[data.length - 1] === 0x3B },
  { ext: 'webp', mime: 'image/webp', matches: (data: Buffer) => data.length >= 20 && data.toString('ascii', 0, 4) === 'RIFF' && data.readUInt32LE(4) + 8 === data.length && data.toString('ascii', 8, 12) === 'WEBP' },
] as const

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

export function createImageUploadPlugin({ userRoot }: ResolvedSlidevOptions): Plugin {
  return {
    name: 'slidev:image-upload',
    apply: 'serve',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/__slidev/upload-image', (req, res) => {
        if (req.method !== 'POST') {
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
          const filename = `${randomBytes(16).toString('hex')}.${type.ext}`
          const uploadDir = path.resolve(userRoot, 'public', 'uploads')
          const publicDir = path.resolve(userRoot, 'public')
          if (!uploadDir.startsWith(`${publicDir}${path.sep}`)) {
            json(res, 500, { error: 'Upload path is invalid' })
            return
          }
          return fs.mkdir(uploadDir, { recursive: true }).then(async () => {
            const [publicInfo, info] = await Promise.all([fs.lstat(publicDir), fs.lstat(uploadDir)])
            if (!publicInfo.isDirectory() || publicInfo.isSymbolicLink() || !info.isDirectory() || info.isSymbolicLink())
              throw new Error('Unsafe upload directory')
            await fs.writeFile(path.join(uploadDir, filename), image, { flag: 'wx' })
          }).then(() => {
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
