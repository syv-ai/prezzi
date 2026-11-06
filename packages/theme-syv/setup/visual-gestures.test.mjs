import { test } from 'node:test'
import assert from 'node:assert/strict'
import { resizeCursor, rotationPinPoint, shownHandles, slideEdge, anchoredResizeDelta, anchoredResizeDimensions, centeredResizeCompensation, pressGesture, resizedDimensions, resizeAxis, resizeScale, rotateDelta, rotatedHandlePoint, rotationDegrees, slidePoint, visualTranslate } from './visual-gestures.ts'

test('visual translate parses CSSOM and whitespace-formatted inline source', () => {
  assert.deepEqual(visualTranslate('10px'), { x: 10, y: 0 })
  assert.deepEqual(visualTranslate('10px -3px'), { x: 10, y: -3 })
  assert.deepEqual(visualTranslate('color: red; translate: 10px 0px '), { x: 10, y: 0 })
  assert.deepEqual(visualTranslate('translate: -2.5px 4px ; color: blue'), { x: -2.5, y: 4 })
  assert.deepEqual(visualTranslate('none'), { x: 0, y: 0 })
})

test('resize scales uniformly from the opposite anchor with clamping', () => {
  assert.equal(resizeScale(1, { x: 10, y: 10 }, { x: 20, y: 20 }, { x: 0, y: 0 }), 2)
  assert.equal(resizeScale(1, { x: 10, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 0 }), 0.25)
  assert.equal(resizeScale(3.9, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 0 }), 4)
})

test('anchored scaling offsets the bounding box to keep the opposite point fixed for all handles', () => {
  const expected = {
    nw: { x: -50, y: -25 }, n: { x: 0, y: -25 }, ne: { x: 50, y: -25 },
    e: { x: 50, y: 0 }, se: { x: 50, y: 25 }, s: { x: 0, y: 25 },
    sw: { x: -50, y: 25 }, w: { x: -50, y: 0 },
  }
  for (const [handle, offset] of Object.entries(expected))
    assert.deepEqual(anchoredResizeDelta(100, 50, 2, handle), offset)
})

test('independent resize dimensions affect only the dragged local axes and preserve opposite edges', () => {
  const width = 100, height = 60
  for (const angle of [0, 45, 90]) {
    const cases = [
      ['e', 140, height, 'w'], ['w', 140, height, 'e'],
      ['n', width, 90, 's'], ['s', width, 90, 'n'],
      ['se', 140, 90, 'nw'],
    ]
    for (const [handle, nextWidth, nextHeight, opposite] of cases) {
      const center = { x: 13, y: -8 }
      const before = rotatedHandlePoint(center, width, height, angle, opposite)
      const delta = anchoredResizeDimensions(width, height, nextWidth, nextHeight, handle, angle)
      const after = rotatedHandlePoint({ x: center.x + delta.x, y: center.y + delta.y }, nextWidth, nextHeight, angle, opposite)
      assert.ok(Math.abs(before.x - after.x) < 0.02, `${angle}° ${handle} x anchor`)
      assert.ok(Math.abs(before.y - after.y) < 0.02, `${angle}° ${handle} y anchor`)
      if (handle === 'e' || handle === 'w') assert.equal(nextHeight, height)
      if (handle === 'n' || handle === 's') assert.equal(nextWidth, width)
    }
  }
})

test('centered percentage transforms preserve the opposite edge for east, west, and corners', () => {
  assert.deepEqual(centeredResizeCompensation(100, 60, 140, 60), { x: 20, y: 0 })
  const opposite = { e: 'w', w: 'e', ne: 'sw', sw: 'ne' }
  for (const angle of [0, 30, 90]) {
    for (const [handle, fixed] of Object.entries(opposite)) {
      const center = { x: 200, y: 150 }, width = 100, height = 60
      const nextWidth = 140, nextHeight = handle.length === 2 ? 90 : height
      // CSS transform: translate(-50%, -50%) is applied inside rotate/scale.
      const oldTranslation = rotateDelta({ x: -width / 2, y: -height / 2 }, angle)
      const newTranslation = rotateDelta({ x: -nextWidth / 2, y: -nextHeight / 2 }, angle)
      const anchorBefore = rotatedHandlePoint({ x: center.x + oldTranslation.x, y: center.y + oldTranslation.y }, width, height, angle, fixed)
      const anchorShift = anchoredResizeDimensions(width, height, nextWidth, nextHeight, handle, angle)
      const compensation = centeredResizeCompensation(width, height, nextWidth, nextHeight, angle)
      const centerAfter = {
        x: center.x + anchorShift.x + compensation.x + newTranslation.x,
        y: center.y + anchorShift.y + compensation.y + newTranslation.y,
      }
      const anchorAfter = rotatedHandlePoint(centerAfter, nextWidth, nextHeight, angle, fixed)
      assert.ok(Math.hypot(anchorAfter.x - anchorBefore.x, anchorAfter.y - anchorBefore.y) < 0.02, `${angle}° ${handle}`)
    }
  }
})

test('pointer resize moves only requested local edges for every handle, including rotation', () => {
  const opposite = { nw: 'se', n: 's', ne: 'sw', e: 'w', se: 'nw', s: 'n', sw: 'ne', w: 'e' }
  for (const angle of [0, 45, 90, -30]) {
    for (const handle of Object.keys(opposite)) {
      const center = { x: 100, y: 80 }, dimensions = { x: 1.2, y: 0.8 }
      const width = 120, height = 60
      const start = rotatedHandlePoint(center, width, height, angle, handle)
      const move = rotateDelta({ x: handle.includes('e') ? 24 : handle.includes('w') ? -24 : 0,
        y: handle.includes('s') ? 15 : handle.includes('n') ? -15 : 0 }, angle)
      const next = resizedDimensions(start, { x: start.x + move.x, y: start.y + move.y }, width, height, dimensions, handle, angle)
      assert.deepEqual(next, {
        x: handle.includes('e') || handle.includes('w') ? 1.44 : 1.2,
        y: handle.includes('n') || handle.includes('s') ? 1 : 0.8,
      }, `${angle}° ${handle} dimensions`)
      const nextWidth = width * next.x / dimensions.x, nextHeight = height * next.y / dimensions.y
      const delta = anchoredResizeDimensions(width, height, nextWidth, nextHeight, handle, angle)
      const before = rotatedHandlePoint(center, width, height, angle, opposite[handle])
      const after = rotatedHandlePoint({ x: center.x + delta.x, y: center.y + delta.y }, nextWidth, nextHeight, angle, opposite[handle])
      assert.ok(Math.abs(before.x - after.x) < 0.02 && Math.abs(before.y - after.y) < 0.02, `${angle}° ${handle} anchored`)
    }
  }
  assert.deepEqual(resizedDimensions({ x: 0, y: 0 }, { x: -500, y: 100 }, 100, 50, { x: 1, y: 1 }, 'e', 0), { x: 0.25, y: 1 })
})

test('fractional CSS box sizes keep anchored edges within a hundredth of a pixel', () => {
  const center = { x: 330, y: 370 }, width = 144.031, height = 154.688
  for (const angle of [0, 45, -30]) {
    for (const [handle, opposite] of Object.entries({ nw: 'se', n: 's', ne: 'sw', e: 'w', se: 'nw', s: 'n', sw: 'ne', w: 'e' })) {
      const nextWidth = handle.includes('e') || handle.includes('w') ? width * 1.37 : width
      const nextHeight = handle.includes('n') || handle.includes('s') ? height * 1.28 : height
      const offset = anchoredResizeDimensions(width, height, nextWidth, nextHeight, handle, angle)
      const before = rotatedHandlePoint(center, width, height, angle, opposite)
      const after = rotatedHandlePoint({ x: center.x + offset.x, y: center.y + offset.y }, nextWidth, nextHeight, angle, opposite)
      assert.ok(Math.hypot(before.x - after.x, before.y - after.y) < 0.01, `${angle}° ${handle}`)
    }
  }
})

test('scaled viewport pointer coordinates keep the opposite local edge fixed', () => {
  // offsetWidth is already in slide units; the viewport is displayed at 50%.
  const bounds = { left: 20, top: 30, width: 640, height: 360 }
  const center = { x: 320, y: 180 }, width = 120, height = 60, angle = 45
  const start = rotatedHandlePoint(center, width, height, angle, 'e')
  const toClient = (point) => ({ x: bounds.left + point.x / 2, y: bounds.top + point.y / 2 })
  const screenStart = toClient(start)
  const screenCurrent = { x: screenStart.x + 12 * Math.cos(Math.PI / 4), y: screenStart.y + 12 * Math.sin(Math.PI / 4) }
  const dimensions = resizedDimensions(slidePoint(screenStart, bounds), slidePoint(screenCurrent, bounds), width, height, { x: 1, y: 1 }, 'e', angle)
  assert.deepEqual(dimensions, { x: 1.2, y: 1 })
  const offset = anchoredResizeDimensions(width, height, width * dimensions.x, height, 'e', angle)
  const fixedBefore = rotatedHandlePoint(center, width, height, angle, 'w')
  const fixedAfter = rotatedHandlePoint({ x: center.x + offset.x, y: center.y + offset.y }, width * dimensions.x, height, angle, 'w')
  assert.ok(Math.hypot(fixedBefore.x - fixedAfter.x, fixedBefore.y - fixedAfter.y) < 0.02)
})

test('rotated handle geometry stays on local corners and edge centers', () => {
  const center = { x: 100, y: 80 }, width = 80, height = 40
  const expected = {
    0: { nw: { x: 60, y: 60 }, se: { x: 140, y: 100 }, n: { x: 100, y: 60 }, e: { x: 140, y: 80 } },
    45: { nw: { x: 85.86, y: 37.57 }, se: { x: 114.14, y: 122.43 }, n: { x: 114.14, y: 65.86 }, e: { x: 128.28, y: 108.28 } },
    90: { nw: { x: 120, y: 40 }, se: { x: 80, y: 120 }, n: { x: 120, y: 80 }, e: { x: 100, y: 120 } },
  }
  for (const [angle, handles] of Object.entries(expected))
    for (const [handle, point] of Object.entries(handles)) {
      const actual = rotatedHandlePoint(center, width, height, Number(angle), handle)
      assert.ok(Math.abs(actual.x - point.x) < 0.01, `${angle}° ${handle} x`)
      assert.ok(Math.abs(actual.y - point.y) < 0.01, `${angle}° ${handle} y`)
    }
})

test('rotated anchored resize keeps the opposite corner and edge centers fixed', () => {
  for (const angle of [0, 45, 90]) {
    for (const handle of ['nw', 'n', 'e', 'se']) {
      const opposite = { nw: 'se', n: 's', e: 'w', se: 'nw' }[handle]
      const center = { x: 30, y: -12 }, width = 120, height = 70, ratio = 1.6
      const anchorBefore = rotatedHandlePoint(center, width, height, angle, opposite)
      const delta = anchoredResizeDelta(width, height, ratio, handle, angle)
      const anchorAfter = rotatedHandlePoint({ x: center.x + delta.x, y: center.y + delta.y }, width * ratio, height * ratio, angle, opposite)
      assert.ok(Math.abs(anchorBefore.x - anchorAfter.x) < 0.02, `${angle}° ${handle} x anchor`)
      assert.ok(Math.abs(anchorBefore.y - anchorAfter.y) < 0.02, `${angle}° ${handle} y anchor`)
      const axis = resizeAxis(handle, angle)
      if (handle === 'n' || handle === 'e') {
        const start = rotatedHandlePoint(center, width, height, angle, handle)
        const projected = { x: start.x + axis.x * 15, y: start.y + axis.y * 15 }
        const dimension = handle === 'e' ? width : height
        assert.equal(resizeScale(1, start, projected, anchorBefore, true, axis), Math.round((1 + 15 / dimension) * 100) / 100)
      }
    }
  }
})

test('rotation takes the shortest angular path and normalizes persisted angles', () => {
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: 40 }, 0), 90)
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: -40 }, 170), 80)
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: -40, y: 0 }, 170), -10)
  assert.equal(rotationDegrees({ x: 0, y: 0 }, { x: 40, y: 0 }, { x: 0, y: 40 }, 170), -100)
})

test('rotation snaps to 45-degree increments, with signed equivalents above 180', () => {
  const center = { x: 0, y: 0 }, start = { x: 40, y: 0 }
  const resultAt = (degrees, initial = 0) => {
    const radians = degrees * Math.PI / 180
    return rotationDegrees(center, start, { x: 40 * Math.cos(radians), y: 40 * Math.sin(radians) }, initial)
  }
  assert.equal(resultAt(2), 0)
  assert.equal(resultAt(43), 45)
  assert.equal(resultAt(88), 90)
  assert.equal(resultAt(133), 135)
  assert.equal(resultAt(178), 180)
  assert.equal(resultAt(-133), -135)
  assert.equal(resultAt(-88), -90)
  assert.equal(resultAt(-43), -45)
  assert.equal(resultAt(22), 22)
  assert.equal(resultAt(-22), -22)
  assert.equal(resultAt(358), 0)
  assert.equal(resultAt(225), -135) // The shortest path is -135°, equivalent to 225°.
  assert.equal(resultAt(270), -90)
  assert.equal(resultAt(315), -45)
  assert.equal(resultAt(135, 180), -45) // 315° accumulated clockwise normalizes to -45°.
})

test('rotation responds to center drags and leaves a click unchanged', () => {
  const center = { x: 50, y: 50 }
  assert.equal(rotationDegrees(center, center, { x: 150, y: 50 }, 87.3), -172.7)
  assert.equal(rotationDegrees(center, center, center, 87.3), 87.3)
  assert.equal(rotationDegrees(center, { x: 60, y: 50 }, { x: 90, y: 50 }, 0), 30)
})

test('rotation stays continuous when a drag crosses the center threshold', () => {
  const center = { x: 0, y: 0 }
  const aroundBoundary = rotationDegrees(center, { x: 25, y: 0 }, { x: 23, y: 1 }, 0)
  const beyondBoundary = rotationDegrees(center, { x: 25, y: 0 }, { x: 25, y: 1 }, 0)
  assert.ok(Math.abs(aroundBoundary - beyondBoundary) < 3)
  assert.equal(rotationDegrees(center, { x: 10, y: 0 }, { x: 10, y: 20 }, 0), 10)
})

test('rotation keeps angle-based behavior for drags around the perimeter', () => {
  assert.equal(rotationDegrees({ x: 50, y: 50 }, { x: 90, y: 50 }, { x: 50, y: 90 }, 10), 100)
})

test('client coordinates map to the 1280 by 720 Slidev canvas', () => {
  assert.deepEqual(slidePoint({ x: 150, y: 100 }, { left: 50, top: 10, width: 500, height: 360 }), { x: 256, y: 180 })
})

test('text width resize projects pointer movement onto rotated local horizontal axis', async () => {
  const { resizedWidth } = await import('./visual-gestures.ts')
  for (const angle of [0, 45, 90, -30]) {
    const width = 180
    const radians = angle * Math.PI / 180
    const delta = { x: 24 * Math.cos(radians), y: 24 * Math.sin(radians) }
    assert.equal(resizedWidth({ x: 0, y: 0 }, delta, width, 'e', angle), 204)
    assert.equal(resizedWidth({ x: 0, y: 0 }, delta, width, 'w', angle), 156)
  }
})

test('a press in text being edited selects text; every other press moves, and no key rotates', () => {
  const press = (over = {}) => pressGesture({ wasSelected: false, inEditedText: false, ...over })
  assert.equal(press({ wasSelected: true, inEditedText: true }), 'text')
  // Grab-and-move: an element not yet selected moves in the same gesture.
  assert.equal(press(), 'move')
  // Selected but not yet being typed into: the second click starts typing, a drag moves it.
  assert.equal(press({ wasSelected: true }), 'move')
})

test('a handle\'s cursor turns with the element, to the nearest of the four resize cursors', () => {
  assert.equal(resizeCursor('e', 0), 'ew-resize')
  assert.equal(resizeCursor('n', 0), 'ns-resize')
  assert.equal(resizeCursor('ne', 0), 'nesw-resize')
  assert.equal(resizeCursor('se', 0), 'nwse-resize')
  assert.equal(resizeCursor('e', 90), 'ns-resize')
  assert.equal(resizeCursor('e', 45), 'nwse-resize')
  assert.equal(resizeCursor('n', -45), 'nwse-resize')
  assert.equal(resizeCursor('e', 30), 'nwse-resize')
  assert.equal(resizeCursor('e', 10), 'ew-resize')
})

test('small elements show only their corner dots; text boxes always show their side dots', () => {
  assert.deepEqual(shownHandles(false, 200, 100), ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'])
  assert.deepEqual(shownHandles(false, 30, 100), ['nw', 'ne', 'e', 'se', 'sw', 'w'])
  assert.deepEqual(shownHandles(false, 200, 30), ['nw', 'n', 'ne', 'se', 's', 'sw'])
  assert.deepEqual(shownHandles(true, 30, 20), ['e', 'w'])
})

test('a dragged side lines up with the slide edge it faces after a right-angle turn, and not at other angles', () => {
  assert.equal(slideEdge('e', 0), 'right')
  assert.equal(slideEdge('n', 0), 'top')
  assert.equal(slideEdge('e', 90), 'bottom')
  assert.equal(slideEdge('e', 180), 'left')
  assert.equal(slideEdge('e', -90), 'top')
  assert.equal(slideEdge('s', 270), 'right')
  assert.equal(slideEdge('e', 30), undefined)
})

test('the rotation pin sits just above the top edge, and turns with the element', () => {
  assert.deepEqual(rotationPinPoint({ x: 100, y: 100 }, 80, 40, 0), { x: 100, y: 100 - 20 - 28 })
  const turned = rotationPinPoint({ x: 100, y: 100 }, 80, 40, 90)
  assert.ok(Math.abs(turned.x - (100 + 48)) < 1e-9 && Math.abs(turned.y - 100) < 1e-9)
})

test('the rotation pin stays on screen: inside the top edge when there is no room above, else clamped', () => {
  const screen = { left: 0, top: 0, right: 1280, bottom: 720 }
  assert.deepEqual(rotationPinPoint({ x: 640, y: 400 }, 200, 100, 0, screen), { x: 640, y: 400 - 50 - 28 })
  // A full-slide image: the pin goes 28px inside its top edge.
  assert.deepEqual(rotationPinPoint({ x: 640, y: 360 }, 1280, 720, 0, screen), { x: 640, y: 28 })
  // Turned so its top edge faces off the right side of the screen.
  const turned = rotationPinPoint({ x: 1150, y: 360 }, 300, 200, 90, screen)
  assert.ok(Math.abs(turned.x - (1150 + 100 - 28)) < 1e-9 && Math.abs(turned.y - 360) < 1e-9)
  // Too small to hold it inside, in a corner: clamped onto the screen.
  const corner = rotationPinPoint({ x: 4, y: 4 }, 10, 10, 0, screen)
  assert.ok(corner.x >= 12 && corner.y >= 12)
})
