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
