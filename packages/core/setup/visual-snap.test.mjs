import { test } from 'node:test'
import assert from 'node:assert/strict'
import { holdsKey, snapMove, snapResize, snapScale, snaps } from './visual-snap.ts'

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

test('a top or bottom edge being scaled snaps vertically, guiding only that edge', () => {
  // Bottom edge at 357 → slide center 360.
  assert.deepEqual(snapResize({ left: 100, top: 100, right: 300, bottom: 357 }, 'bottom', [], 6), {
    diff: 3, guides: [{ axis: 'y', at: 360, from: 0, to: 1280 }],
  })
  const other = { left: 500, top: 400, right: 700, bottom: 500 }
  assert.deepEqual(snapResize({ left: 100, top: 404, right: 300, bottom: 600 }, 'top', [other], 6), {
    diff: -4, guides: [{ axis: 'y', at: 400, from: 100, to: 700 }],
  })
})

test('the one key is Cmd on a Mac and Ctrl elsewhere; holding it turns snapping off', () => {
  const keys = (over = {}) => ({ ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...over })
  assert.equal(holdsKey(keys({ metaKey: true }), true), true)
  // On a Mac, Ctrl is a right click, never the key.
  assert.equal(holdsKey(keys({ ctrlKey: true }), true), false)
  assert.equal(holdsKey(keys({ ctrlKey: true }), false), true)
  assert.equal(holdsKey(keys({ metaKey: true }), false), false)
  assert.equal(snaps(keys(), true), true)
  assert.equal(snaps(keys({ metaKey: true }), true), false)
  assert.equal(snaps(keys({ ctrlKey: true }), false), false)
  // Alt and Shift do nothing to snapping.
  assert.equal(snaps(keys({ altKey: true, shiftKey: true }), true), true)
})

test('a rotated resize applies its border snap even though the border draws no guide', () => {
  // At 90°, the horizontal resize handle maps to the right slide edge.
  const box = { left: 1100, top: 200, right: 1276, bottom: 400 }
  const correction = snapResize(box, 'right', [], 6)
  assert.equal(correction.diff, 4)
  assert.deepEqual(correction.guides, [])

  const result = snapScale(box, [{ axis: 'x', edge: 'right' }], { x: 1, y: 1 }, [], 6)
  assert.equal(result.snapped, true)
  assert.deepEqual(result.guides, [])
  assert.equal(result.dimensions.x, Math.round(180 / 176 * 1_000_000) / 1_000_000)
})

test('an upright corner resize applies both slide-border corrections without guides', () => {
  const box = { left: 100, top: 100, right: 1276, bottom: 716 }
  const result = snapScale(box, [
    { axis: 'x', edge: 'right' },
    { axis: 'y', edge: 'bottom' },
  ], { x: 1, y: 1 }, [], 6)
  assert.equal(result.snapped, true)
  assert.deepEqual(result.guides, [])
  assert.deepEqual(result.dimensions, {
    x: Math.round(1180 / 1176 * 1_000_000) / 1_000_000,
    y: Math.round(620 / 616 * 1_000_000) / 1_000_000,
  })
})

test('a snapped scale keeps enough precision for wide images to land on their line', () => {
  // A 1000px image at x = 7, scaled 0.63, ends at 637: three pixels short of the centre.
  const result = snapScale({ left: 7, top: 0, right: 637, bottom: 100 }, [{ axis: 'x', edge: 'right' }], { x: 0.63, y: 0.63 }, [], 6)
  assert.equal(result.dimensions.x, 0.633)
  assert.deepEqual(result.guides.map(g => g.at), [640])
})

test('a scale on an image wider than 1000px lands within half a pixel of the target', () => {
  const image = { left: 7, top: 0, right: 1207, bottom: 500 }
  const target = { left: 1210, top: 0, right: 1300, bottom: 500 }
  const result = snapScale(image, [{ axis: 'x', edge: 'right' }], { x: 1, y: 1 }, [target], 6)
  const scaledRight = image.left + (image.right - image.left) * result.dimensions.x
  assert.equal(result.dimensions.x, 1.0025)
  assert.ok(Math.abs(scaledRight - target.left) <= 0.5)
})

test('a snapped size is saved with sufficient precision, so it stays on the line it snapped to', async () => {
  const { applyVisualChanges } = await import('./visual-sync.ts')
  const source = `---\ntheme: syv\n---\n\n---\n\n<p>Hej</p>\n`
  const saved = applyVisualChanges(source, [{ slideNumber: 2, target: { kind: 'html', path: [0], tag: 'p' }, textBefore: 'Hej', textAfter: 'Hej', delta: { x: 0, y: 0 }, dimensions: { before: { x: 1, y: 1 }, after: { x: 1.4865, y: 1 } } }])
  assert.match(saved, /scale: 1\.4865 1/)
})
