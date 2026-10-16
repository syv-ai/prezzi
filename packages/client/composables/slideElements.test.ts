import { describe, expect, it } from 'vitest'
import { nextSlideElementPlacement, patchSlideElement, type SlideElementData } from './slideElements'

const elements: SlideElementData[] = [
  { id: 'text-1', type: 'text', x: 20, y: 30, width: 10, height: 5, text: 'before' },
  { id: 'image-1', type: 'image', x: 60, y: 70, width: 20, height: 20, url: '/uploads/photo.png', alt: 'Photo' },
]

describe('nextSlideElementPlacement', () => {
  it('starts below the title area and avoids existing elements', () => {
    const placement = nextSlideElementPlacement([
      { id: 'title-nearby', type: 'text', x: 50, y: 25, width: 70, height: 20 },
    ], 30, 12)

    expect(placement.y).toBeGreaterThan(35)
  })

  it('places repeated elements in separate free regions', () => {
    const inserted: SlideElementData[] = []
    for (let index = 0; index < 4; index++) {
      const point = nextSlideElementPlacement(inserted, 30, 12)
      inserted.push({ id: String(index), type: 'text', ...point, width: 30, height: 12 })
    }

    expect(new Set(inserted.map(item => `${item.x},${item.y}`)).size).toBe(inserted.length)
    for (let i = 0; i < inserted.length; i++) {
      for (let j = i + 1; j < inserted.length; j++) {
        const horizontalOverlap = Math.abs(inserted[i].x - inserted[j].x) * 2 < 60
        const verticalOverlap = Math.abs(inserted[i].y - inserted[j].y) * 2 < 24
        expect(horizontalOverlap && verticalOverlap).toBe(false)
      }
    }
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
