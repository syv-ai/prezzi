import { describe, expect, it } from 'vitest'
import { getImageType, readImagePart } from './imageUpload'

const boundary = 'upload-boundary'

function minimalPng() {
  const data = Buffer.alloc(45)
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(data)
  data.writeUInt32BE(13, 8)
  data.write('IHDR', 12)
  data.writeUInt32BE(1, 16)
  data.writeUInt32BE(1, 20)
  data.write('IEND', 37)
  return data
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
  })
})
