import { describe, expect, it } from 'vitest'
import { nextSlideElementPlacement, patchSlideElement, type SlideElementData } from './slideElements'

const elements: SlideElementData[] = [
  { id: 'text-1', type: 'text', x: 20, y: 30, width: 10, height: 5, text: 'before' },
  { id: 'image-1', type: 'image', x: 60, y: 70, width: 20, height: 20, url: '/uploads/photo.png', alt: 'Photo' },
]

describe('nextSlideElementPlacement', () => {
  it('chooses a position that does not overlap existing elements', () => {
    const placement = nextSlideElementPlacement([
      { id: 'one', type: 'text', x: 25, y: 25, width: 30, height: 12 },
      { id: 'two', type: 'image', x: 70, y: 25, width: 28, height: 28 },
      { id: 'three', type: 'text', x: 25, y: 70, width: 30, height: 12 },
    ], 28, 28)

    expect(placement).toEqual({ x: 70, y: 70 })
  })
})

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
