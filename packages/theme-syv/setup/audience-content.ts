import { LIMITS } from '@syv/join/protocol'

/**
 * Reads an audience element's slot (its text in slides.md) into what phones
 * show: the question, its options and, for a quiz, which are correct. Images go
 * along as data URLs, shrunk until the whole screen fits the relay's cap.
 */

/** Room left for images in one screen, after the text, options and the message around them. */
export const IMAGE_BUDGET = LIMITS.hostScreen - 64 * 1024

/** Successively smaller encodings to try: longest side in px, JPEG quality. */
export const IMAGE_STEPS = [
  { size: 1280, quality: 0.8 },
  { size: 960, quality: 0.7 },
  { size: 720, quality: 0.6 },
  { size: 480, quality: 0.5 },
  { size: 320, quality: 0.5 },
] as const

export const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()

/**
 * The first step whose encoding fits `budget` (bytes of data URL), or no images
 * at all when even the smallest is too big. `encode` renders every image at a step.
 */
export async function fitImages(encode: (step: (typeof IMAGE_STEPS)[number]) => Promise<string[]>, budget = IMAGE_BUDGET): Promise<string[]> {
  for (const step of IMAGE_STEPS) {
    const images = await encode(step)
    if (images.reduce((total, url) => total + url.length, 0) <= budget) return images
  }
  return []
}

export interface ExtractedContent {
  content: { text: string; images: string[] }
  options?: string[]
  correct?: number[]
}

/** The question text: the slot's text without its option list. */
export function questionText(slot: HTMLElement): string {
  const copy = slot.cloneNode(true) as HTMLElement
  for (const list of copy.querySelectorAll('ul, ol')) list.remove()
  return collapse(copy.textContent ?? '')
}

function encodeImage(img: HTMLImageElement, step: (typeof IMAGE_STEPS)[number]): string | null {
  const width = img.naturalWidth, height = img.naturalHeight
  if (!width || !height) return null
  const scale = Math.min(1, step.size / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const context = canvas.getContext('2d')
  if (!context) return null
  context.fillStyle = '#fff' // JPEG has no transparency
  context.fillRect(0, 0, canvas.width, canvas.height)
  try {
    context.drawImage(img, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/jpeg', step.quality)
  } catch { return null } // a cross-origin image taints the canvas; phones go without it
}

export async function extractContent(slot: HTMLElement, withOptions: boolean): Promise<ExtractedContent> {
  const items = withOptions ? [...slot.querySelectorAll('li')] : []
  const imgs = [...slot.querySelectorAll('img')]
  await Promise.all(imgs.map(img => img.complete ? null : img.decode().catch(() => null)))
  const images = imgs.length ? await fitImages(async step => imgs.map(img => encodeImage(img, step)).filter(x => x !== null)) : []
  const correct = items.flatMap((li, index) => li.hasAttribute('data-correct') ? [index] : [])
  return {
    content: { text: withOptions ? questionText(slot) : collapse(slot.textContent ?? ''), images },
    ...(withOptions ? { options: items.map(li => collapse(li.textContent ?? '')) } : {}),
    ...(correct.length ? { correct } : {}),
  }
}
