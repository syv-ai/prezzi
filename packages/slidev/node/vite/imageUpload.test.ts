import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { deflateSync } from 'node:zlib'
import { createImageUploadPlugin, getImageType, isTrustedSameOriginRequest, readImagePart } from './imageUpload.ts'

const boundary = 'upload-boundary'

function minimalPng() {
  return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64')
}

function crc32(data: Buffer) {
  let crc = 0xFFFFFFFF
  for (const byte of data) {
    crc ^= byte
    for (let bit = 0; bit < 8; bit++)
      crc = (crc & 1) ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1
  }
  return (crc ^ 0xFFFFFFFF) >>> 0
}

function oversizedPng() {
  const png = minimalPng()
  const ihdr = Buffer.from(png.subarray(8, 33))
  ihdr.writeUInt32BE(4096, 8)
  ihdr.writeUInt32BE(4096, 12)
  ihdr.writeUInt32BE(crc32(ihdr.subarray(4, 21)), 21)
  const pixels = deflateSync(Buffer.alloc((4096 * 4 + 1) * 4096))
  const idat = Buffer.alloc(12 + pixels.length)
  idat.writeUInt32BE(pixels.length, 0)
  idat.write('IDAT', 4)
  pixels.copy(idat, 8)
  idat.writeUInt32BE(crc32(idat.subarray(4, 8 + pixels.length)), 8 + pixels.length)
  return Buffer.concat([png.subarray(0, 8), ihdr, idat, png.subarray(-12)])
}

function corruptChunkCrc(png: Buffer, type: string) {
  const copy = Buffer.from(png)
  let offset = 8
  while (offset + 12 <= copy.length) {
    const length = copy.readUInt32BE(offset)
    if (copy.toString('ascii', offset + 4, offset + 8) === type) {
      copy[offset + 8 + length] ^= 0x01
      return copy
    }
    offset += length + 12
  }
  throw new Error(`Missing ${type} chunk`)
}

function adam7Png() {
  return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAQAAAAECAYAAAHe9q7oAAAAFElEQVR4nGP4z8DwnwFOEGDgFAAATjEf4b/pjowAAAAASUVORK5CYII=', 'base64')
}

function multipart(name: string, data: Buffer) {
  return Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${name}"; filename="photo.png"\r\nContent-Type: image/png\r\n\r\n`),
    data,
    Buffer.from(`\r\n--${boundary}--\r\n`),
  ])
}

describe('uploaded image serving', () => {
  it('serves newly written JPEG uploads immediately with the right MIME type', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'slidev-upload-'))
    try {
      await fs.mkdir(path.join(root, 'public', 'uploads'), { recursive: true })
      const filename = `${'a'.repeat(32)}.jpg`
      const image = Buffer.from([0xFF, 0xD8, 0xFF, 0xD9])
      await fs.writeFile(path.join(root, 'public', 'uploads', filename), image)
      const middleware = uploadMiddleware(root)
      const response = await invoke(middleware.serve, `/uploads/${filename}`)
      assert.equal(response.statusCode, 200)
      assert.equal(response.headers['Content-Type'], 'image/jpeg')
      assert.deepEqual(response.body, image)
      const head = await invoke(middleware.serve, `/uploads/${filename}`, 'HEAD')
      assert.equal(head.statusCode, 200)
      assert.equal(head.body, undefined)
    }
    finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })

  it('does not serve non-generated or traversal paths', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'slidev-upload-'))
    try {
      await fs.mkdir(path.join(root, 'public', 'uploads'), { recursive: true })
      const middleware = uploadMiddleware(root)
      for (const url of ['/uploads/../../secret.jpg', '/uploads/photo.jpg', '/uploads/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa.svg']) {
        assert.equal((await invoke(middleware.serve, url)).nextCalled, true)
      }
    }
    finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})

function uploadMiddleware(userRoot: string) {
  const handlers: Array<{ path?: string, handler: (req: any, res: any, next: (error?: unknown) => void) => void }> = []
  const server = { middlewares: { use: (...args: any[]) => {
    handlers.push(args.length === 1
      ? { handler: args[0] }
      : { path: args[0], handler: args[1] })
  } } }
  const plugin = createImageUploadPlugin({ userRoot } as any)
  plugin.configureServer?.(server as any)
  const serve = handlers.find(entry => !entry.path)?.handler
  const upload = handlers.find(entry => entry.path === '/__slidev/upload-image')?.handler
  if (!serve || !upload)
    throw new Error('Upload middleware was not registered')
  return { serve, upload }
}

type Response = { statusCode: number, headers: Record<string, unknown>, body?: Buffer, nextCalled: boolean }
type InvokeOptions = { headers?: Record<string, string>, body?: Buffer }

function invoke(handler: (req: any, res: any, next: (error?: unknown) => void) => void, url: string, method = 'GET', options: InvokeOptions = {}) {
  return new Promise<Response>((resolve, reject) => {
    const result: Response = { statusCode: 0, headers: {}, body: undefined, nextCalled: false }
    const req = new EventEmitter() as EventEmitter & { method: string, url: string, headers: Record<string, string>, resume: () => void }
    Object.assign(req, { method, url, headers: options.headers ?? {}, resume: () => {} })
    const res = {
      set statusCode(value: number) { result.statusCode = value },
      get statusCode() { return result.statusCode },
      setHeader: (name: string, value: unknown) => { result.headers[name] = value },
      end: (body?: Buffer | string) => {
        result.body = body === undefined ? undefined : Buffer.isBuffer(body) ? body : Buffer.from(body)
        resolve(result)
      },
    }
    handler(req, res, (error) => {
      if (error)
        reject(error)
      else {
        result.nextCalled = true
        resolve(result)
      }
    })
    if (options.body) {
      queueMicrotask(() => {
        req.emit('data', options.body!)
        req.emit('end')
      })
    }
  })
}

describe('image upload validation', () => {
  it('extracts only the image multipart field', () => {
    const png = minimalPng()
    assert.deepEqual(readImagePart(multipart('image', png), boundary), png)
    assert.equal(readImagePart(multipart('other', png), boundary), undefined)
  })

  it('recognizes valid normal and Adam7 PNG data', () => {
    assert.equal(getImageType(minimalPng())?.ext, 'png')
    assert.equal(getImageType(adam7Png())?.ext, 'png')
  })

  it('rejects PNGs with corrupt IHDR or IDAT CRCs', () => {
    assert.equal(getImageType(corruptChunkCrc(minimalPng(), 'IHDR')), undefined)
    assert.equal(getImageType(corruptChunkCrc(minimalPng(), 'IDAT')), undefined)
  })

  it('rejects valid-CRC PNG dimensions whose decoded data exceeds 64 MiB', () => {
    assert.equal(getImageType(oversizedPng()), undefined)
  })

  it('stores valid Adam7 uploads and rejects invalid image uploads', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'slidev-upload-'))
    const middleware = uploadMiddleware(root)
    const headers = {
      origin: 'http://slides.example:3030',
      host: 'slides.example:3030',
      'sec-fetch-site': 'same-origin',
      'content-type': `multipart/form-data; boundary=${boundary}`,
    }
    try {
      const image = adam7Png()
      const response = await invoke(middleware.upload, '/__slidev/upload-image', 'POST', { headers, body: multipart('image', image) })
      assert.equal(response.statusCode, 200)
      const { url } = JSON.parse(response.body!.toString()) as { url: string }
      assert.match(url, /^\/uploads\/[a-f0-9]{32}\.png$/)
      assert.deepEqual(await fs.readFile(path.join(root, 'public', url.slice(1))), image)

      const rejected = await invoke(middleware.upload, '/__slidev/upload-image', 'POST', { headers, body: multipart('image', Buffer.from('not an image')) })
      assert.equal(rejected.statusCode, 415)
      for (const invalid of [
        corruptChunkCrc(minimalPng(), 'IHDR'),
        corruptChunkCrc(minimalPng(), 'IDAT'),
        oversizedPng(),
      ]) {
        const invalidResponse = await invoke(middleware.upload, '/__slidev/upload-image', 'POST', { headers, body: multipart('image', invalid) })
        assert.equal(invalidResponse.statusCode, 415)
      }
    }
    finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })

  it('recognizes raster data from bytes rather than the submitted MIME type or filename', () => {
    assert.equal(getImageType(minimalPng())?.ext, 'png')
    assert.equal(getImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')), undefined)
    assert.equal(getImageType(Buffer.from('not an image')), undefined)
    assert.equal(getImageType(Buffer.from([0xFF, 0xD8, 0xFF, 0xD9])), undefined)
  })

  it('accepts only requests whose Origin matches Host and whose fetch site is same-origin', () => {
    const request = (headers: Record<string, string>) => ({ headers }) as import('node:http').IncomingMessage
    assert.equal(isTrustedSameOriginRequest(request({ origin: 'http://slides.example:3030', host: 'slides.example:3030', 'sec-fetch-site': 'same-origin' })), true)
    assert.equal(isTrustedSameOriginRequest(request({ origin: 'http://evil.example', host: 'slides.example' })), false)
    assert.equal(isTrustedSameOriginRequest(request({ origin: 'http://slides.example', host: 'slides.example', 'sec-fetch-site': 'cross-site' })), false)
    assert.equal(isTrustedSameOriginRequest(request({ host: 'localhost:3030' })), false)
  })
})
