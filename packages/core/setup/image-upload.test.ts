import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { EventEmitter } from 'node:events'
import { deflateSync } from 'node:zlib'
import jpegJs from 'jpeg-js'
import { createImageUploadPlugin, getImageType, isTrustedSameOriginRequest, readImagePart } from './image-upload.ts'

const boundary = 'upload-boundary'

function minimalJpeg() {
  return Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wAARCAACAAIDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDiaKKK+CP6QP/Z', 'base64')
}

function progressiveJpeg() {
  return Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAUDBAQEAwUEBAQFBQUGBwwIBwcHBw8LCwkMEQ8SEhEPERETFhwXExQaFRERGCEYGh0dHx8fExciJCIeJBweHx7/2wBDAQUFBQcGBw4ICA4eFBEUHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh4eHh7/wgARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAX/xAAVAQEBAAAAAAAAAAAAAAAAAAAFB//aAAwDAQACEAMQAAABiACkf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAQUCf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Bf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Bf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEABj8Cf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8hf//aAAwDAQACAAMAAAAQC//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQMBAT8Qf//EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQIBAT8Qf//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAT8Qf//Z', 'base64')
}

function oversizedJpeg() {
  const jpeg = minimalJpeg()
  const sof = Buffer.from([0xFF, 0xC0, 0, 11, 8, 0xFF, 0xFF, 0xFF, 0xFF, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0])
  return Buffer.concat([jpeg.subarray(0, 2), sof, Buffer.from([0xFF, 0xDA, 0, 2, 0, 0xFF, 0xD9])])
}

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

function indexedPng(includePalette = true, paletteAfterIdat = false) {
  const chunk = (type: string, payload: Buffer) => {
    const result = Buffer.alloc(payload.length + 12)
    result.writeUInt32BE(payload.length, 0)
    result.write(type, 4)
    payload.copy(result, 8)
    result.writeUInt32BE(crc32(result.subarray(4, 8 + payload.length)), 8 + payload.length)
    return result
  }
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(1, 0)
  ihdr.writeUInt32BE(1, 4)
  ihdr[8] = 1
  ihdr[9] = 3
  const palette = chunk('PLTE', Buffer.from([255, 0, 0]))
  const idat = chunk('IDAT', deflateSync(Buffer.from([0, 0])))
  const iend = chunk('IEND', Buffer.alloc(0))
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr),
    ...(includePalette && !paletteAfterIdat ? [palette] : []),
    idat,
    ...(includePalette && paletteAfterIdat ? [palette] : []),
    iend,
  ])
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
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prezzi-upload-'))
    try {
      await fs.mkdir(path.join(root, 'public', 'uploads'), { recursive: true })
      const filename = `${'a'.repeat(32)}.jpg`
      const image = Buffer.from([0xFF, 0xD8, 0xFF, 0xD9])
      await fs.writeFile(path.join(root, 'public', 'uploads', filename), image)
      const middleware = uploadMiddleware(root, '/demo/')
      const response = await invoke(middleware.serve, `/demo/uploads/${filename}`)
      assert.equal(response.statusCode, 200)
      assert.equal(response.headers['Content-Type'], 'image/jpeg')
      assert.deepEqual(response.body, image)
      // A slide's <img src> arrives as an import of the image: answer with its URL as a module.
      const imported = await invoke(middleware.serve, `/demo/uploads/${filename}?import`)
      assert.equal(imported.headers['Content-Type'], 'text/javascript')
      assert.equal(imported.body?.toString(), `export default "/demo/uploads/${filename}"`)
      const head = await invoke(middleware.serve, `/demo/uploads/${filename}`, 'HEAD')
      assert.equal(head.statusCode, 200)
      assert.equal(head.body, undefined)
    }
    finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })

  it('does not serve non-generated or traversal paths', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prezzi-upload-'))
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

function uploadMiddleware(userRoot: string, base = '/') {
  const handlers: Array<{ path?: string, handler: (req: any, res: any, next: (error?: unknown) => void) => void }> = []
  const server = { config: { base }, middlewares: { use: (...args: any[]) => {
    handlers.push(args.length === 1
      ? { handler: args[0] }
      : { path: args[0], handler: args[1] })
  } } }
  const plugin = createImageUploadPlugin({ userRoot } as any)
  plugin.configureServer?.(server as any)
  const serve = handlers.find(entry => !entry.path)?.handler
  const upload = handlers.find(entry => entry.path === `${base.replace(/\/$/, '')}/__prezzi_upload`)?.handler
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

  it('decodes valid JPEGs and rejects truncated entropy or oversized dimensions', () => {
    assert.equal(getImageType(minimalJpeg())?.ext, 'jpg')
    assert.equal(getImageType(progressiveJpeg())?.ext, 'jpg')
    assert.equal(getImageType(Buffer.from([0xFF, 0xD8, 0xFF, 0xC0, 0, 11, 8, 0, 1, 0, 1, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0, 0xFF, 0xDA, 0, 2, 0xFF, 0xD9])), undefined)
    assert.equal(getImageType(oversizedJpeg()), undefined)
  })

  it('recognizes valid normal, Adam7, and indexed PNG data', () => {
    assert.equal(getImageType(minimalPng())?.ext, 'png')
    assert.equal(getImageType(adam7Png())?.ext, 'png')
    assert.equal(getImageType(indexedPng())?.ext, 'png')
    assert.equal(getImageType(indexedPng(false)), undefined)
    assert.equal(getImageType(indexedPng(true, true)), undefined)
  })

  it('rejects PNGs with corrupt IHDR or IDAT CRCs', () => {
    assert.equal(getImageType(corruptChunkCrc(minimalPng(), 'IHDR')), undefined)
    assert.equal(getImageType(corruptChunkCrc(minimalPng(), 'IDAT')), undefined)
  })

  it('rejects valid-CRC PNG dimensions whose decoded data exceeds 64 MiB', () => {
    assert.equal(getImageType(oversizedPng()), undefined)
  })

  it('stores valid JPEG and Adam7 uploads and rejects invalid images', async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prezzi-upload-'))
    const middleware = uploadMiddleware(root)
    const headers = {
      origin: 'http://slides.example:3030',
      host: 'slides.example:3030',
      'sec-fetch-site': 'same-origin',
      'content-type': `multipart/form-data; boundary=${boundary}`,
    }
    try {
      const jpegResponse = await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', minimalJpeg()) })
      assert.equal(jpegResponse.statusCode, 200)
      const { url: jpegUrl } = JSON.parse(jpegResponse.body!.toString()) as { url: string }
      assert.deepEqual(await fs.readFile(path.join(root, 'public', jpegUrl.slice(1))), minimalJpeg())
      for (const invalid of [Buffer.from([0xFF, 0xD8, 0xFF, 0xC0, 0, 11, 8, 0, 1, 0, 1, 3, 1, 0x11, 0, 2, 0x11, 0, 3, 0x11, 0, 0xFF, 0xDA, 0, 2, 0xFF, 0xD9]), oversizedJpeg()]) {
        const invalidResponse = await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', invalid) })
        assert.equal(invalidResponse.statusCode, 415)
      }
      const image = indexedPng()
      const response = await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', image) })
      assert.equal(response.statusCode, 200)
      const { url } = JSON.parse(response.body!.toString()) as { url: string }
      assert.match(url, /^\/uploads\/[a-f0-9]{32}\.png$/)
      assert.deepEqual(await fs.readFile(path.join(root, 'public', url.slice(1))), image)
      const adam7Response = await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', adam7Png()) })
      assert.equal(adam7Response.statusCode, 200)

      const rejected = await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', Buffer.from('not an image')) })
      assert.equal(rejected.statusCode, 415)
      for (const invalid of [
        corruptChunkCrc(minimalPng(), 'IHDR'),
        corruptChunkCrc(minimalPng(), 'IDAT'),
        indexedPng(false),
        indexedPng(true, true),
        oversizedPng(),
      ]) {
        const invalidResponse = await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', invalid) })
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

function pngChunk(type: string, payload: Buffer) {
  const result = Buffer.alloc(payload.length + 12)
  result.writeUInt32BE(payload.length, 0)
  result.write(type, 4)
  payload.copy(result, 8)
  result.writeUInt32BE(crc32(result.subarray(4, 8 + payload.length)), 8 + payload.length)
  return result
}

// A 1×1 PNG from its parts: the raw scanline (filter byte first), and an optional palette and padding.
function png({ bitDepth = 8, colorType = 6, row = Buffer.from([0, 255, 0, 0, 255]), palette, padding = 0 }: { bitDepth?: number, colorType?: number, row?: Buffer, palette?: Buffer, padding?: number }) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(1, 0)
  ihdr.writeUInt32BE(1, 4)
  ihdr[8] = bitDepth
  ihdr[9] = colorType
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    ...(palette ? [pngChunk('PLTE', palette)] : []),
    ...(padding ? [pngChunk('tEXt', Buffer.alloc(padding, 0x61))] : []),
    pngChunk('IDAT', deflateSync(row)),
    pngChunk('IEND', Buffer.alloc(0)),
  ])
}

function photo(width: number, height: number) {
  return Buffer.from(jpegJs.encode({ data: Buffer.alloc(width * height * 4, 90), width, height }, 10).data)
}

const sameOrigin = {
  origin: 'http://slides.example:3030',
  host: 'slides.example:3030',
  'sec-fetch-site': 'same-origin',
  'content-type': `multipart/form-data; boundary=${boundary}`,
}

async function withDeck(run: (root: string) => Promise<void>) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'prezzi-upload-'))
  try { await run(root) }
  finally { await fs.rm(root, { recursive: true, force: true }) }
}

describe('upload limits', () => {
  it('takes an image of exactly 10 MiB and refuses one byte more', () => withDeck(async (root) => {
    const middleware = uploadMiddleware(root)
    const padding = 10 * 1024 * 1024 - png({ padding: 1 }).length + 1
    const atLimit = png({ padding })
    assert.equal(atLimit.length, 10 * 1024 * 1024)
    assert.equal((await invoke(middleware.upload, '/', 'POST', { headers: sameOrigin, body: multipart('image', atLimit) })).statusCode, 200)
    const over = png({ padding: padding + 1 })
    assert.equal((await invoke(middleware.upload, '/', 'POST', { headers: sameOrigin, body: multipart('image', over) })).statusCode, 413)
  }))

  it('decodes photo-sized JPEGs up to 16 MP and refuses larger ones', () => {
    assert.equal(getImageType(photo(4032, 3024))?.ext, 'jpg')
    assert.equal(getImageType(photo(4000, 4000))?.ext, 'jpg')
    assert.equal(getImageType(photo(4001, 4000)), undefined)
  })

  it('refuses a palette larger than the bit depth allows', () => {
    const row = Buffer.from([0, 0])
    assert.equal(getImageType(png({ bitDepth: 1, colorType: 3, row, palette: Buffer.from([255, 0, 0, 0, 255, 0]) }))?.ext, 'png')
    assert.equal(getImageType(png({ bitDepth: 1, colorType: 3, row, palette: Buffer.from([255, 0, 0, 0, 255, 0, 0, 0, 255]) })), undefined)
  })

  it('refuses a scanline with an unknown filter type', () => {
    assert.equal(getImageType(png({ row: Buffer.from([4, 255, 0, 0, 255]) }))?.ext, 'png')
    assert.equal(getImageType(png({ row: Buffer.from([5, 255, 0, 0, 255]) })), undefined)
  })

  it('refuses uploads and removals from another origin', () => withDeck(async (root) => {
    const middleware = uploadMiddleware(root)
    for (const headers of [
      { ...sameOrigin, origin: 'http://evil.example' },
      { ...sameOrigin, 'sec-fetch-site': 'cross-site' },
      { host: sameOrigin.host, 'content-type': sameOrigin['content-type'] },
    ]) {
      assert.equal((await invoke(middleware.upload, '/', 'POST', { headers, body: multipart('image', minimalPng()) })).statusCode, 403)
      assert.equal((await invoke(middleware.upload, `/${'a'.repeat(32)}.png`, 'DELETE', { headers })).statusCode, 403)
    }
    await assert.rejects(fs.readdir(path.join(root, 'public', 'uploads')))
  }))

  it('writes nothing through a symlinked uploads folder', () => withDeck(async (root) => {
    const outside = path.join(root, 'outside')
    await fs.mkdir(outside)
    await fs.mkdir(path.join(root, 'public'))
    await fs.symlink(outside, path.join(root, 'public', 'uploads'))
    const middleware = uploadMiddleware(root)
    assert.equal((await invoke(middleware.upload, '/', 'POST', { headers: sameOrigin, body: multipart('image', minimalPng()) })).statusCode, 500)
    assert.deepEqual(await fs.readdir(outside), [])
  }))

  it('does not follow a symlinked upload or serve files outside the uploads', () => withDeck(async (root) => {
    const uploads = path.join(root, 'public', 'uploads')
    await fs.mkdir(uploads, { recursive: true })
    await fs.writeFile(path.join(root, 'secret.jpg'), 'secret')
    await fs.writeFile(path.join(root, 'public', 'secret.jpg'), 'secret')
    await fs.writeFile(path.join(uploads, 'photo.jpg'), 'not generated')
    const linked = `${'b'.repeat(32)}.jpg`
    await fs.symlink(path.join(root, 'secret.jpg'), path.join(uploads, linked))
    const middleware = uploadMiddleware(root)
    for (const url of [`/uploads/${linked}`, '/uploads/../secret.jpg', '/uploads/../../secret.jpg', '/uploads/%2e%2e/secret.jpg', '/uploads/photo.jpg'])
      assert.equal((await invoke(middleware.serve, url)).nextCalled, true, url)
  }))

  it('removes only uploads this server wrote', () => withDeck(async (root) => {
    const middleware = uploadMiddleware(root)
    const uploaded = await invoke(middleware.upload, '/', 'POST', { headers: sameOrigin, body: multipart('image', minimalPng()) })
    const { url } = JSON.parse(uploaded.body!.toString()) as { url: string }
    const other = `${'c'.repeat(32)}.png`
    await fs.writeFile(path.join(root, 'public', 'uploads', other), minimalPng())
    assert.equal((await invoke(middleware.upload, `/${other}`, 'DELETE', { headers: sameOrigin })).statusCode, 404)
    assert.equal((await invoke(middleware.upload, url.slice('/uploads'.length), 'DELETE', { headers: sameOrigin })).statusCode, 200)
    assert.deepEqual(await fs.readdir(path.join(root, 'public', 'uploads')), [other])
  }))
})

function imageRoute(userRoot: string, deps: Parameters<typeof createImageUploadPlugin>[1]) {
  const handlers = new Map<string, (req: any, res: any, next?: any) => void>()
  const server = { config: { base: '/' }, middlewares: { use: (...args: any[]) => { if (args.length === 2) handlers.set(args[0], args[1]) } } }
  createImageUploadPlugin({ userRoot } as any, deps).configureServer?.(server as any)
  return { generate: handlers.get('/__prezzi_image')!, upload: handlers.get('/__prezzi_upload')! }
}

/** Like invoke, with a response that can close early (the page went away). */
function call(handler: (req: any, res: any) => void, method: string, headers: Record<string, string>, body?: unknown, url = '/', remoteAddress = '127.0.0.1') {
  const req = new EventEmitter() as any
  Object.assign(req, { method, url, headers, socket: { remoteAddress }, resume: () => {} })
  const res = new EventEmitter() as any
  const done = new Promise<{ status: number, body: any }>((resolve) => {
    Object.assign(res, {
      statusCode: 0,
      setHeader: () => {},
      end: (text?: string) => { res.writableFinished = true; resolve({ status: res.statusCode, body: text ? JSON.parse(text) : undefined }); res.emit('close') },
    })
  })
  handler(req, res)
  if (body !== undefined) queueMicrotask(() => { req.emit('data', Buffer.from(JSON.stringify(body))); req.emit('end') })
  return { done, close: () => res.emit('close') }
}

const jsonOrigin = { ...sameOrigin, 'content-type': 'application/json' }
const configured = async () => ({ provider: 'openai', url: 'http://fake/v1', key: 'sk-secret', model: 'm' })
const answering = (data: Buffer) => (async () => Response.json({ data: [{ b64_json: data.toString('base64') }] })) as unknown as typeof fetch

describe('image from prompt', () => {
  it('says whether a model is set up, without its key or url', () => withDeck(async (root) => {
    const off = await call(imageRoute(root, { readConfig: async () => null }).generate, 'GET', { 'sec-fetch-site': 'same-origin' }).done
    assert.deepEqual(off, { status: 200, body: { configured: false } })
    const on = await call(imageRoute(root, { readConfig: configured }).generate, 'GET', {}).done
    assert.deepEqual(on.body, { configured: true, provider: 'openai', model: 'm' })
    const broken = await call(imageRoute(root, { readConfig: async () => ({ ...(await configured()), problem: 'Unknown image provider "x"' }) }).generate, 'GET', {}).done
    assert.deepEqual(broken.body, { configured: false, problem: 'Unknown image provider "x"' })
    assert.equal((await call(imageRoute(root, { readConfig: configured }).generate, 'GET', { 'sec-fetch-site': 'cross-site' }).done).status, 403)
  }))

  it('rejects non-loopback clients and caps concurrent provider jobs', () => withDeck(async (root) => {
    const remote = imageRoute(root, { readConfig: configured })
    assert.equal((await call(remote.generate, 'GET', {}, undefined, '/', '192.168.1.20').done).status, 403)
    let resolve!: (response: globalThis.Response) => void
    const slowFetch = (() => new Promise<globalThis.Response>(r => { resolve = r })) as unknown as typeof fetch
    const route = imageRoute(root, { readConfig: configured, fetch: slowFetch })
    const first = call(route.generate, 'POST', jsonOrigin, { prompt: 'first' })
    await new Promise(resolve => setTimeout(resolve, 5))
    const second = await call(route.generate, 'POST', jsonOrigin, { prompt: 'second' }).done
    assert.equal(second.status, 429)
    resolve(globalThis.Response.json({ data: [{ b64_json: minimalPng().toString('base64') }] }))
    assert.equal((await first.done).status, 200)
  }))

  it('expires unacknowledged files but preserves acknowledged or persisted insertions', () => withDeck(async (root) => {
    const route = imageRoute(root, { readConfig: configured, fetch: answering(minimalPng()), orphanTimeoutMs: 20 })
    const acknowledged = await call(route.generate, 'POST', jsonOrigin, { prompt: 'inserted' }).done
    const filename = acknowledged.body.url.slice('/uploads/'.length)
    const directory = path.join(root, 'public', 'uploads')
    const ackHeaders = { ...jsonOrigin, 'x-prezzi-image': `/${filename}` }
    assert.equal((await call(route.generate, 'POST', ackHeaders, undefined, '/ack').done).status, 200)
    const orphan = await call(route.generate, 'POST', jsonOrigin, { prompt: 'lost response' }).done
    const orphanPath = path.join(directory, orphan.body.url.slice('/uploads/'.length))
    const committed = await call(route.generate, 'POST', jsonOrigin, { prompt: 'response and ack lost' }).done
    const committedPath = path.join(directory, committed.body.url.slice('/uploads/'.length))
    await fs.writeFile(path.join(root, 'slides.md'), `<img src="${committed.body.url}">`)
    await new Promise(resolve => setTimeout(resolve, 35))
    assert.deepEqual((await fs.readdir(directory)).sort(), [filename, path.basename(committedPath)].sort())
    await assert.rejects(fs.stat(orphanPath))
    await fs.stat(committedPath)
  }))

  it('saves the generated image as an upload that the upload route can remove again', () => withDeck(async (root) => {
    const route = imageRoute(root, { readConfig: configured, fetch: answering(minimalPng()) })
    const result = await call(route.generate, 'POST', jsonOrigin, { prompt: '  a fox  ' }).done
    assert.equal(result.status, 200)
    assert.match(result.body.url, /^\/uploads\/[a-f0-9]{32}\.png$/)
    const file = path.join(root, 'public', 'uploads', result.body.url.slice('/uploads/'.length))
    assert.deepEqual(await fs.readFile(file), minimalPng())
    assert.equal((await invoke(route.upload, result.body.url.slice('/uploads'.length), 'DELETE', { headers: sameOrigin })).statusCode, 200)
    await assert.rejects(fs.stat(file))
  }))

  it('refuses other origins, non-JSON bodies and empty or long prompts', () => withDeck(async (root) => {
    const route = imageRoute(root, { readConfig: configured, fetch: answering(minimalPng()) })
    assert.equal((await call(route.generate, 'POST', { ...jsonOrigin, origin: 'http://evil.test' }, { prompt: 'x' }).done).status, 403)
    assert.equal((await call(route.generate, 'POST', { ...jsonOrigin, 'content-type': 'text/plain' }, { prompt: 'x' }).done).status, 415)
    for (const prompt of ['', '   ', 'x'.repeat(2001), 7])
      assert.deepEqual((await call(route.generate, 'POST', jsonOrigin, { prompt }).done).body.reason, 'prompt')
    await assert.rejects(fs.stat(path.join(root, 'public', 'uploads')))
  }))

  it('answers a missing model, a provider error or a non-image with a reason and writes nothing', () => withDeck(async (root) => {
    const none = await call(imageRoute(root, { readConfig: async () => null }).generate, 'POST', jsonOrigin, { prompt: 'x' }).done
    assert.deepEqual([none.status, none.body.reason], [503, 'not-configured'])
    const denied = await call(imageRoute(root, { readConfig: configured, fetch: (async () => Response.json({ error: 'bad key sk-secret' }, { status: 401 })) as any }).generate, 'POST', jsonOrigin, { prompt: 'x' }).done
    assert.deepEqual([denied.status, denied.body.reason], [502, 'credentials'])
    assert.equal(JSON.stringify(denied.body).includes('sk-secret'), false)
    const svg = await call(imageRoute(root, { readConfig: configured, fetch: answering(Buffer.from('<svg/>')) }).generate, 'POST', jsonOrigin, { prompt: 'x' }).done
    assert.deepEqual([svg.status, svg.body.reason], [502, 'failed'])
    await assert.rejects(fs.stat(path.join(root, 'public', 'uploads')))
  }))

  it('stops the provider and saves nothing when the page goes away', () => withDeck(async (root) => {
    let seen: AbortSignal | undefined
    let answer!: () => void
    const fetch = ((_url: string, init: RequestInit) => new Promise((resolve, reject) => {
      seen = init.signal!
      seen.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })))
      answer = () => resolve(globalThis.Response.json({ data: [{ b64_json: minimalPng().toString('base64') }] }))
    })) as unknown as typeof globalThis.fetch
    const pending = call(imageRoute(root, { readConfig: configured, fetch }).generate, 'POST', jsonOrigin, { prompt: 'x' })
    await new Promise(resolve => setTimeout(resolve, 20))
    pending.close()
    assert.equal(seen?.aborted, true)
    answer()
    await new Promise(resolve => setTimeout(resolve, 20))
    await assert.rejects(fs.stat(path.join(root, 'public', 'uploads')))
  }))

  it('gives up after the timeout', () => withDeck(async (root) => {
    const fetch = ((_url: string, init: RequestInit) => new Promise((_resolve, reject) => {
      // A real HTTP request keeps Node alive; AbortSignal.timeout alone does not.
      const pendingRequest = setTimeout(() => reject(new Error('Generation timeout did not abort')), 1000)
      init.signal!.addEventListener('abort', () => {
        clearTimeout(pendingRequest)
        reject(init.signal!.reason)
      }, { once: true })
    })) as unknown as typeof globalThis.fetch
    const result = await call(imageRoute(root, { readConfig: configured, fetch, timeoutMs: 20 }).generate, 'POST', jsonOrigin, { prompt: 'x' }).done
    assert.deepEqual([result.status, result.body.reason], [502, 'timeout'])
  }))
})
