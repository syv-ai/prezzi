export type Point = { x: number; y: number }

/** Read a CSSOM translate value or a translate declaration from an inline style. */
export function visualTranslate(value: string): Point {
  const match = value.match(/(?:^|;)\s*translate\s*:\s*(-?\d+(?:\.\d+)?)px(?:\s+(-?\d+(?:\.\d+)?)px)?\s*(?:;|$)/)
    ?? value.match(/^\s*(-?\d+(?:\.\d+)?)px(?:\s+(-?\d+(?:\.\d+)?)px)?\s*$/)
  return { x: Number(match?.[1] ?? 0), y: Number(match?.[2] ?? 0) }
}

export function resizeScale(startScale: number, start: Point, current: Point, center: Point, uniform = true, axis?: 'x' | 'y' | Point) {
  const startDistance = Math.hypot(start.x - center.x, start.y - center.y)
  const currentDistance = Math.hypot(current.x - center.x, current.y - center.y)
  if (!startDistance) return startScale
  const ratio = typeof axis === 'object'
    ? ((current.x - center.x) * axis.x + (current.y - center.y) * axis.y) / ((start.x - center.x) * axis.x + (start.y - center.y) * axis.y)
    : axis === 'x' ? (current.x - center.x) / (start.x - center.x) : axis === 'y' ? (current.y - center.y) / (start.y - center.y) : uniform ? currentDistance / startDistance : (current.x - center.x) / (start.x - center.x)
  return Math.min(4, Math.max(0.25, Math.round(startScale * ratio * 100) / 100))
}

const handleFractions: Record<string, [number, number]> = {
  nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5],
  se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5],
}

export function rotatedHandlePoint(center: Point, width: number, height: number, angle: number, handle: string): Point {
  const [x, y] = handleFractions[handle] ?? [1, 1]
  return rotateDelta({ x: (x - 0.5) * width, y: (y - 0.5) * height }, angle, center)
}

export function rotateDelta(delta: Point, angle: number, origin: Point = { x: 0, y: 0 }): Point {
  const radians = angle * Math.PI / 180
  const cos = Math.cos(radians), sin = Math.sin(radians)
  return { x: origin.x + delta.x * cos - delta.y * sin, y: origin.y + delta.x * sin + delta.y * cos }
}

/** A centered CSS percentage translation shifts as the scaled box changes size. */
export function centeredResizeCompensation(width: number, height: number, nextWidth: number, nextHeight: number, angle = 0): Point {
  return rotateDelta({ x: (nextWidth - width) / 2, y: (nextHeight - height) / 2 }, angle)
}

export function anchoredResizeDelta(width: number, height: number, scaleRatio: number, handle: string, angle = 0): Point {
  return anchoredResizeDimensions(width, height, width * scaleRatio, height * scaleRatio, handle, angle)
}

export function resizedWidth(start: Point, current: Point, width: number, handle: string, angle: number): number {
  const radians = angle * Math.PI / 180
  const dx = current.x - start.x, dy = current.y - start.y
  const localX = dx * Math.cos(radians) + dy * Math.sin(radians)
  const direction = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0
  return Math.max(24, Math.round((width + localX * direction) * 100) / 100)
}

/** Offset the element center while resizing local dimensions, keeping the opposite edge(s) fixed. */
export function anchoredResizeDimensions(width: number, height: number, nextWidth: number, nextHeight: number, handle: string, angle = 0): Point {
  const opposite: Record<string, [number, number]> = {
    nw: [1, 1], n: [0.5, 1], ne: [0, 1], e: [0, 0.5],
    se: [0, 0], s: [0.5, 0], sw: [1, 0], w: [1, 0.5],
  }
  const [x, y] = opposite[handle] ?? [0, 0]
  const local = {
    x: Math.round((x - 0.5) * (width - nextWidth) * 100) / 100 || 0,
    y: Math.round((y - 0.5) * (height - nextHeight) * 100) / 100 || 0,
  }
  return rotateDelta(local, angle)
}

export function resizedDimensions(start: Point, current: Point, width: number, height: number, dimensions: Point, handle: string, angle: number): Point {
  const radians = angle * Math.PI / 180
  const dx = current.x - start.x, dy = current.y - start.y
  const localX = dx * Math.cos(radians) + dy * Math.sin(radians)
  const localY = -dx * Math.sin(radians) + dy * Math.cos(radians)
  const clamp = (value: number) => Math.round(Math.min(4, Math.max(0.25, value)) * 100) / 100
  return {
    x: handle.includes('e') || handle.includes('w')
      ? clamp(dimensions.x * (1 + (handle.includes('e') ? localX : -localX) / width)) : dimensions.x,
    y: handle.includes('n') || handle.includes('s')
      ? clamp(dimensions.y * (1 + (handle.includes('s') ? localY : -localY) / height)) : dimensions.y,
  }
}

export function resizeAxis(handle: string, angle: number): Point | undefined {
  if (handle === 'e' || handle === 'w') return rotateDelta({ x: handle === 'e' ? 1 : -1, y: 0 }, angle)
  if (handle === 'n' || handle === 's') return rotateDelta({ x: 0, y: handle === 'n' ? -1 : 1 }, angle)
  return undefined
}

const ROTATION_SNAP_THRESHOLD = 6

function normalizeDegrees(angle: number): number {
  const normalized = Math.round(((((angle + 180) % 360 + 360) % 360) - 180) * 100) / 100
  // Keep positive 180 as positive for compatibility; it is equivalent to -180.
  return normalized === -180 && angle > 0 ? 180 : normalized
}

export function rotationDegrees(center: Point, start: Point, current: Point, initial: number) {
  if (start.x === current.x && start.y === current.y) return initial
  const angle = (point: Point) => Math.atan2(point.y - center.y, point.x - center.x) * 180 / Math.PI
  const startRadius = Math.hypot(start.x - center.x, start.y - center.y)
  let delta = 0
  // Choose the interaction once from the grab point. Switching modes as the
  // pointer crosses the center would make the element jump mid-drag.
  if (startRadius < 24) {
    // atan2 is unstable at the center; use a continuous drag projection so
    // horizontal and vertical center-started gestures both rotate.
    const dx = current.x - start.x
    const dy = current.y - start.y
    delta = dx + dy / 2
  } else {
    delta = angle(current) - angle(start)
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
  }
  const degrees = normalizeDegrees(initial + delta)
  const nearestSnap = Math.round(degrees / 45) * 45
  const snapDistance = Math.abs(normalizeDegrees(degrees - nearestSnap))
  return snapDistance <= ROTATION_SNAP_THRESHOLD ? normalizeDegrees(nearestSnap) : degrees
}

export function slidePoint(client: Point, bounds: { left: number; top: number; width: number; height: number }): Point {
  return { x: (client.x - bounds.left) * 1280 / bounds.width, y: (client.y - bounds.top) * 720 / bounds.height }
}

/**
 * What a primary press on an element starts. Text being edited is a text field:
 * a press places the caret and a drag selects, so it moves only by its border.
 * Any other element moves with the press, selected or not. Only the rotation pin rotates.
 */
export function pressGesture(press: { wasSelected: boolean; inEditedText: boolean }): 'text' | 'move' {
  if (press.wasSelected && press.inEditedText) return 'text'
  return 'move'
}

const handleDirection: Record<string, number> = { n: 0, ne: 45, e: 90, se: 135, s: 180, sw: 225, w: 270, nw: 315 }
const resizeCursors = ['ns-resize', 'nesw-resize', 'ew-resize', 'nwse-resize']

/** The resize cursor for a handle on an element turned by `angle` degrees, to the nearest 45°. */
export function resizeCursor(handle: string, angle: number): string {
  const direction = (((handleDirection[handle] ?? 135) + angle) % 180 + 180) % 180
  return resizeCursors[Math.round(direction / 45) % 4]
}

/** Below this rendered size, a side's middle dot would crowd its corners. */
const MIDDLE_DOT_MIN = 48

/** The resize dots to show: text boxes resize their width only; small sides drop their middle dot. */
export function shownHandles(textBox: boolean, width: number, height: number): string[] {
  if (textBox) return ['e', 'w']
  const wide = width >= MIDDLE_DOT_MIN, tall = height >= MIDDLE_DOT_MIN
  return ['nw', ...(wide ? ['n'] : []), 'ne', ...(tall ? ['e'] : []), 'se', ...(wide ? ['s'] : []), 'sw', ...(tall ? ['w'] : [])]
}

const sideNormal: Record<'n' | 'e' | 's' | 'w', Point> = { n: { x: 0, y: -1 }, e: { x: 1, y: 0 }, s: { x: 0, y: 1 }, w: { x: -1, y: 0 } }

/**
 * The slide edge an element's side faces once turned by `angle` degrees, or undefined
 * when the turn is not a right angle and the side runs along no slide line.
 */
export function slideEdge(side: 'n' | 'e' | 's' | 'w', angle: number): 'left' | 'right' | 'top' | 'bottom' | undefined {
  const turns = angle / 90
  if (Math.abs(turns - Math.round(turns)) > 0.01) return undefined
  const facing = rotateDelta(sideNormal[side], Math.round(turns) * 90)
  const x = Math.round(facing.x), y = Math.round(facing.y)
  return x === 1 ? 'right' : x === -1 ? 'left' : y === 1 ? 'bottom' : 'top'
}

/** Where the rotation pin sits: `offset` pixels above the element's top edge, turned with it. */
export interface Bounds { left: number; top: number; right: number; bottom: number }

/**
 * Where the rotation pin sits: `offset` px above the element's top edge, turning with it.
 * Given the screen's bounds it stays reachable: with no room above it goes `offset` px
 * inside the top edge, and if that is off screen too (a small element in a corner) it is
 * moved onto the screen.
 */
export function rotationPinPoint(center: Point, width: number, height: number, angle: number, bounds?: Bounds, offset = 28): Point {
  const outside = rotateDelta({ x: 0, y: -(height / 2 + offset) }, angle, center)
  if (!bounds) return outside
  const margin = 12
  const fits = (point: Point) => point.x >= bounds.left + margin && point.x <= bounds.right - margin
    && point.y >= bounds.top + margin && point.y <= bounds.bottom - margin
  if (fits(outside)) return outside
  const inside = rotateDelta({ x: 0, y: -Math.max(0, height / 2 - offset) }, angle, center)
  if (fits(inside)) return inside
  return {
    x: Math.min(Math.max(inside.x, bounds.left + margin), bounds.right - margin),
    y: Math.min(Math.max(inside.y, bounds.top + margin), bounds.bottom - margin),
  }
}
