import { describe, expect, it } from 'vitest'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { createImageUploadPlugin, getImageType, isTrustedSameOriginRequest, readImagePart } from './imageUpload'

const boundary = 'upload-boundary'

function minimalPng() {
  return Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/nWQAAAAASUVORK5CYII=', 'base64')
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
      const response = await invoke(middleware, `/uploads/${filename}`)
      expect(response.statusCode).toBe(200)
      expect(response.headers['Content-Type']).toBe('image/jpeg')
      expect(response.body).toEqual(image)
      const head = await invoke(middleware, `/uploads/${filename}`, 'HEAD')
      expect(head.statusCode).toBe(200)
      expect(head.body).toBeUndefined()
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
        expect((await invoke(middleware, url)).nextCalled).toBe(true)
      }
    }
    finally {
      await fs.rm(root, { recursive: true, force: true })
    }
  })
})

function uploadMiddleware(userRoot: string) {
  let handler: ((req: any, res: any, next: (error?: unknown) => void) => void) | undefined
  const server = { middlewares: { use: (...args: any[]) => { handler = args.length === 1 ? args[0] : args[1] } } }
  const plugin = createImageUploadPlugin({ userRoot } as any)
  plugin.configureServer?.(server as any)
  if (!handler)
    throw new Error('Upload middleware was not registered')
  return handler
}

function invoke(handler: (req: any, res: any, next: (error?: unknown) => void) => void, url: string, method = 'GET') {
  return new Promise<{ statusCode: number, headers: Record<string, unknown>, body?: Buffer, nextCalled: boolean }>((resolve, reject) => {
    const result = { statusCode: 0, headers: {} as Record<string, unknown>, body: undefined as Buffer | undefined, nextCalled: false }
    const res = {
      setHeader: (name: string, value: unknown) => { result.headers[name] = value },
      end: (body?: Buffer) => { result.body = body; resolve(result) },
    }
    handler({ method, url }, res, (error) => {
      if (error)
        reject(error)
      else {
        result.nextCalled = true
        resolve(result)
      }
    })
  })
}

describe('image upload validation', () => {
  it('extracts only the image multipart field', () => {
    const png = minimalPng()
    expect(readImagePart(multipart('image', png), boundary)).toEqual(png)
    expect(readImagePart(multipart('other', png), boundary)).toBeUndefined()
  })

  it('recognizes raster data from bytes rather than the submitted MIME type or filename', () => {
    expect(getImageType(minimalPng())?.ext).toBe('png')
    expect(getImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeUndefined()
    expect(getImageType(Buffer.from('not an image'))).toBeUndefined()
    expect(getImageType(Buffer.from([0xFF, 0xD8, 0xFF, 0xD9]))).toBeUndefined()
  })

  it('accepts only requests whose Origin matches Host and whose fetch site is same-origin', () => {
    const request = (headers: Record<string, string>) => ({ headers }) as import('node:http').IncomingMessage
    expect(isTrustedSameOriginRequest(request({ origin: 'http://slides.example:3030', host: 'slides.example:3030', 'sec-fetch-site': 'same-origin' }))).toBe(true)
    expect(isTrustedSameOriginRequest(request({ origin: 'http://evil.example', host: 'slides.example' }))).toBe(false)
    expect(isTrustedSameOriginRequest(request({ origin: 'http://slides.example', host: 'slides.example', 'sec-fetch-site': 'cross-site' }))).toBe(false)
    expect(isTrustedSameOriginRequest(request({ host: 'localhost:3030' }))).toBe(false)
  })
})
