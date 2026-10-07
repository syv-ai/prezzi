import { describe, expect, it } from 'vitest'
import { patchSlideElement, type SlideElementData } from './slideElements'

const elements: SlideElementData[] = [
  { id: 'text-1', type: 'text', x: 20, y: 30, width: 10, height: 5, text: 'before' },
  { id: 'image-1', type: 'image', x: 60, y: 70, width: 20, height: 20, url: '/uploads/photo.png', alt: 'Photo' },
]

describe('patchSlideElement', () => {
  it('updates only the matching element and preserves its other fields', () => {
    expect(patchSlideElement(elements, 'text-1', { text: 'after', x: 25 })).toEqual([
      { ...elements[0], text: 'after', x: 25 },
      elements[1],
    ])
  })

  it('leaves the collection unchanged when the id is unknown', () => {
    expect(patchSlideElement(elements, 'missing', { x: 0 })).toEqual(elements)
  })
})
