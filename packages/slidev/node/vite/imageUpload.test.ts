import { describe, expect, it } from 'vitest'
import { getImageType, isTrustedSameOriginRequest, readImagePart } from './imageUpload'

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
