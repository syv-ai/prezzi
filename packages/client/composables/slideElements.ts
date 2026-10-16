export interface SlideElementData {
  id: string
  type: 'text' | 'image'
  x: number
  y: number
  width: number
  height: number
  /** Independent axis scales; legacy `scale` remains the uniform fallback. */
  dimensions?: { x: number, y: number }
  scale?: number
  rotation?: number
  offset?: { x: number, y: number }
  text?: string
  url?: string
  alt?: string
}

export function patchSlideElement<T extends SlideElementData>(elements: T[], id: string, patch: Partial<T>): T[] {
  return elements.map(element => element.id === id ? { ...element, ...patch } : element)
}

export function nextSlideElementPlacement(
  elements: SlideElementData[],
  width: number,
  height: number,
): { x: number, y: number } {
  // Stay below the default title/subtitle area, then scan the main slide space
  // in a stable grid so repeated insertions occupy separate free regions.
  const candidates = [
    { x: 50, y: 68 }, { x: 20, y: 68 }, { x: 80, y: 68 },
    { x: 35, y: 88 }, { x: 65, y: 88 }, { x: 20, y: 88 }, { x: 80, y: 88 },
    { x: 35, y: 48 }, { x: 65, y: 48 }, { x: 20, y: 48 }, { x: 80, y: 48 },
    ...Array.from({ length: 9 }, (_, x) => (x + 1) * 10).flatMap(x =>
      Array.from({ length: 10 }, (_, y) => ({ x, y: 45 + y * 5 }))),
  ]
  const overlaps = (point: { x: number, y: number }) => elements.some(item =>
    Math.abs(item.x - point.x) * 2 < item.width + width
    && Math.abs(item.y - point.y) * 2 < item.height + height,
  )
  const free = candidates.find(point => !overlaps(point))
  if (free)
    return free

  // If every preferred slot is occupied, choose the least-overlapped slot.
  return candidates.reduce((best, point) => {
    const score = (candidate: typeof point) => elements.reduce((total, item) => {
      const dx = Math.max(0, (item.width + width) / 2 - Math.abs(item.x - candidate.x))
      const dy = Math.max(0, (item.height + height) / 2 - Math.abs(item.y - candidate.y))
      return total + dx * dy
    }, 0)
    return score(point) < score(best) ? point : best
  })
}
