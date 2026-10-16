import { test } from 'node:test'
import assert from 'node:assert/strict'
import { anchoredResizeDelta, resizeAxis, resizeScale, rotationDegrees } from './slideElementGeometry.ts'

test('uniform scaling clamps to the theme gesture range', () => {
  assert.equal(resizeScale(1, { x: 10, y: 10 }, { x: 20, y: 20 }, { x: 0, y: 0 }), 2)
  assert.equal(resizeScale(1, { x: 10, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }), 0.25)
  assert.equal(resizeScale(3.9, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 0 }), 4)
})

test('edge scaling follows the handle axis instead of pointer distance', () => {
  const center = { x: 0, y: 0 }
  const eastAxis = resizeAxis('e', 0)
  assert.equal(resizeScale(1, { x: 100, y: 0 }, { x: 100, y: 40 }, center, eastAxis), 1)

  const rotatedAxis = resizeAxis('e', 90)
  assert.ok(rotatedAxis)
  assert.equal(resizeScale(1, { x: 0, y: 100 }, { x: 40, y: 100 }, center, rotatedAxis), 1)
  assert.equal(resizeScale(1, { x: 0, y: 100 }, { x: 0, y: 150 }, center, rotatedAxis), 1.5)
})

test('scale offsets preserve the opposite anchor and rotate the offset', () => {
  assert.deepEqual(anchoredResizeDelta(100, 50, 2, 'nw'), { x: -50, y: -25 })
  const delta = anchoredResizeDelta(100, 50, 2, 'nw', 90)
  assert.ok(Math.abs(delta.x - 25) < 0.01)
  assert.ok(Math.abs(delta.y + 50) < 0.01)
})

test('rotation matches the theme snap increments and shortest angular path', () => {
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: 40 }, 0), 90)
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 40 * Math.cos(43 * Math.PI / 180), y: 40 * Math.sin(43 * Math.PI / 180) }, 0), 45)
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: -40 }, 170), 80)
})
