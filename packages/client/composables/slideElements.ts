export interface SlideElementData {
  id: string
  type: 'text' | 'image'
  x: number
  y: number
  width: number
  height: number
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
  const candidates = [
    { x: 25, y: 25 }, { x: 70, y: 25 }, { x: 25, y: 70 }, { x: 70, y: 70 },
    { x: 50, y: 50 }, { x: 50, y: 20 }, { x: 20, y: 50 }, { x: 80, y: 50 },
  ]
  const overlaps = (point: { x: number, y: number }) => elements.some(item =>
    Math.abs(item.x - point.x) * 2 < item.width + width
    && Math.abs(item.y - point.y) * 2 < item.height + height,
  )
  return candidates.find(point => !overlaps(point)) ?? { x: 50, y: 50 }
}
