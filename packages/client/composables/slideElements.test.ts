import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { nextSlideElementPlacement, type SlideElementData } from './slideElements.ts'

describe('nextSlideElementPlacement', () => {
  it('starts below the title area and avoids existing elements', () => {
    const placement = nextSlideElementPlacement([
      { id: 'title-nearby', type: 'text', x: 50, y: 25, width: 70, height: 20 },
    ], 30, 12)

    assert.ok(placement.y > 35)
  })

  it('places repeated elements in separate free regions', () => {
    const inserted: SlideElementData[] = []
    for (let index = 0; index < 4; index++) {
      const point = nextSlideElementPlacement(inserted, 30, 12)
      inserted.push({ id: String(index), type: 'text', ...point, width: 30, height: 12 })
    }

    assert.equal(new Set(inserted.map(item => `${item.x},${item.y}`)).size, inserted.length)
    for (let i = 0; i < inserted.length; i++) {
      for (let j = i + 1; j < inserted.length; j++) {
        const horizontalOverlap = Math.abs(inserted[i].x - inserted[j].x) * 2 < 60
        const verticalOverlap = Math.abs(inserted[i].y - inserted[j].y) * 2 < 24
        assert.equal(horizontalOverlap && verticalOverlap, false)
      }
    }
  })
})
