import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapMove, snapResize } from './visual-snap.ts'

const box = { left: 100, top: 100, right: 300, bottom: 200 }

test('a box near the slide center snaps to it and shows the full-slide center lines', () => {
  // Box center is (200, 150); move it to about (642, 357).
  const { offset, guides } = snapMove(box, { x: 442, y: 207 }, [], 6)
  assert.deepEqual(offset, { x: 440, y: 210 })
  assert.deepEqual(guides, [
    { axis: 'x', at: 640, from: 0, to: 720 },
    { axis: 'y', at: 360, from: 0, to: 1280 },
  ])
})

test('nothing snaps outside the threshold', () => {
  assert.deepEqual(snapMove(box, { x: 20, y: 20 }, [], 6), { offset: { x: 20, y: 20 }, guides: [] })
})

test('a box snaps to the slide edges without drawing a line on them', () => {
  const { offset, guides } = snapMove(box, { x: -97, y: 0 }, [], 6)
  assert.equal(offset.x, -100)
  assert.deepEqual(guides, [])
})

test('edges and centers snap to another element, with the line spanning both', () => {
  const other = { left: 500, top: 400, right: 700, bottom: 500 }
  // Left edge at 497 → 500; top at 103 is not near any line.
  const { offset, guides } = snapMove(box, { x: 397, y: 3 }, [other], 6)
  assert.deepEqual(offset, { x: 400, y: 3 })
  // Same width, so left, center and right all line up.
  assert.deepEqual(guides.map(g => g.at), [500, 600, 700])
  assert.deepEqual(guides[0], { axis: 'x', at: 500, from: 103, to: 500 })
})

test('the nearest line wins on each axis', () => {
  const near = { left: 0, top: 0, right: 50, bottom: 50 }
  const nearer = { left: 0, top: 0, right: 52, bottom: 52 }
  // The left edge lands at 53: 52 is 1 away, 50 is 3 away.
  const { offset } = snapMove(box, { x: -47, y: 300 }, [near, nearer], 6)
  assert.equal(offset.x, -48)
})

test('a resized edge snaps to the slide center and to another element, guiding only that edge', () => {
  // Right edge at 637 → slide center 640.
  assert.deepEqual(snapResize({ left: 100, top: 100, right: 637, bottom: 200 }, 'right', [], 6), {
    diff: 3, guides: [{ axis: 'x', at: 640, from: 0, to: 720 }],
  })
  // Left edge at 503 → the other box's left edge; its center and right are not guided.
  const other = { left: 500, top: 400, right: 700, bottom: 500 }
  assert.deepEqual(snapResize({ left: 503, top: 100, right: 703, bottom: 200 }, 'left', [other], 6), {
    diff: -3, guides: [{ axis: 'x', at: 500, from: 100, to: 500 }],
  })
  assert.deepEqual(snapResize({ left: 100, top: 100, right: 400, bottom: 200 }, 'right', [], 6), { diff: 0, guides: [] })
})
