export interface Point { x: number, y: number }

export function resizeScale(startScale: number, start: Point, current: Point, center: Point, axis?: Point): number {
  const startX = start.x - center.x, startY = start.y - center.y
  const startDistance = Math.hypot(startX, startY)
  if (!startDistance)
    return startScale
  const ratio = axis
    ? ((current.x - center.x) * axis.x + (current.y - center.y) * axis.y) / (startX * axis.x + startY * axis.y)
    : Math.hypot(current.x - center.x, current.y - center.y) / startDistance
  return Math.min(4, Math.max(0.25, Math.round(startScale * ratio * 100) / 100))
}

export function resizeAxis(handle: string, angle: number): Point | undefined {
  const direction = handle === 'e' ? { x: 1, y: 0 }
    : handle === 'w' ? { x: -1, y: 0 }
      : handle === 'n' ? { x: 0, y: -1 }
        : handle === 's' ? { x: 0, y: 1 }
          : undefined
  if (!direction)
    return undefined
  const radians = angle * Math.PI / 180
  return {
    x: direction.x * Math.cos(radians) - direction.y * Math.sin(radians),
    y: direction.x * Math.sin(radians) + direction.y * Math.cos(radians),
  }
}

export function rotatedHandlePoint(center: Point, width: number, height: number, angle: number, handle: string): Point {
  const fractions: Record<string, [number, number]> = { nw: [0, 0], n: [0.5, 0], ne: [1, 0], e: [1, 0.5], se: [1, 1], s: [0.5, 1], sw: [0, 1], w: [0, 0.5] }
  const [x, y] = fractions[handle] ?? [1, 1]
  const radians = angle * Math.PI / 180
  const dx = (x - 0.5) * width, dy = (y - 0.5) * height
  return { x: center.x + dx * Math.cos(radians) - dy * Math.sin(radians), y: center.y + dx * Math.sin(radians) + dy * Math.cos(radians) }
}

export function anchoredResizeDelta(width: number, height: number, scaleRatio: number, handle: string, angle = 0): Point {
  const opposite: Record<string, [number, number]> = {
    nw: [1, 1], n: [0.5, 1], ne: [0, 1], e: [0, 0.5],
    se: [0, 0], s: [0.5, 0], sw: [1, 0], w: [1, 0.5],
  }
  const [x, y] = opposite[handle] ?? [0, 0]
  const radians = angle * Math.PI / 180
  const dx = Math.round((x - 0.5) * width * (1 - scaleRatio) * 100) / 100 || 0
  const dy = Math.round((y - 0.5) * height * (1 - scaleRatio) * 100) / 100 || 0
  return { x: dx * Math.cos(radians) - dy * Math.sin(radians), y: dx * Math.sin(radians) + dy * Math.cos(radians) }
}

export function rotationDegrees(center: Point, start: Point, current: Point, initial: number): number {
  if (start.x === current.x && start.y === current.y)
    return initial
  const angle = (point: Point) => Math.atan2(point.y - center.y, point.x - center.x) * 180 / Math.PI
  const radius = Math.hypot(start.x - center.x, start.y - center.y)
  let delta: number
  if (radius < 24) {
    delta = current.x - start.x + (current.y - start.y) / 2
  }
  else {
    delta = angle(current) - angle(start)
    if (delta > 180) delta -= 360
    if (delta < -180) delta += 360
  }
  const normalize = (value: number) => Math.round(((((value + 180) % 360 + 360) % 360) - 180) * 100) / 100
  let degrees = normalize(initial + delta)
  const nearest = Math.round(degrees / 45) * 45
  if (Math.abs(normalize(degrees - nearest)) <= 6)
    degrees = normalize(nearest)
  return degrees === -180 && initial + delta > 0 ? 180 : degrees
}
