/**
 * The kinds of element the editor's + menu adds to a slide, one entry per kind.
 * Each is written to slides.md as plain HTML marked `data-visual-inserted="<kind>"`,
 * which is how the editor and the source writer recognise it afterwards, copies
 * included. The menu, the editor and the dev server all read this table, so a new
 * kind is a change here.
 */
import { audienceKinds, audienceMarkup } from './audience-markup.ts'
import { t } from '../i18n/index.ts'

export interface ElementInput { text?: string; url?: string; alt?: string }

interface ElementKind {
  /** The + menu's label: a getter, so it is read in the deck's language when shown. */
  label: string
  /** Initial size, in percent of the slide. */
  size: { width: number; height: number }
  /** File types the person picks first; the file is uploaded and passed as `url`. */
  accept?: string
  /**
   * Described in words instead: the person writes a prompt, the dev server's image
   * model draws it (POST /__prezzi_image, setup/image-upload.ts), and the result is
   * written as the `as` kind with its `url`, the same element a file would give.
   */
  prompt?: { as: 'image' }
  /** Edited as text in place, so it resizes by width only. */
  textBox: boolean
  /** What a new one starts with, before the person edits it (a getter where it holds text). */
  initial: ElementInput
  /** Why `input` can't build this kind, or '' when it can. */
  invalid: (input: ElementInput) => string
  /** The element's markup; `attributes` and `style` place and identify it. */
  markup: (input: ElementInput, attributes: string, style: string) => string
}

const escape = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

/** Where uploads land: public/uploads/<random>.<png|jpg>, served as /uploads/…. */
export const uploadedImageUrl = /^\/uploads\/[a-f0-9]{32}\.(?:png|jpg)$/

const imageElement = {
  size: { width: 28, height: 28 },
  textBox: false,
  initial: {},
  invalid: (input: ElementInput) => typeof input.url === 'string' && uploadedImageUrl.test(input.url) ? '' : 'Invalid uploaded image URL',
  markup: (input: ElementInput, attributes: string, style: string) => `<div class="slide-element-image" ${attributes} style="${style}"><img src="${input.url!}" alt="${escape(String(input.alt ?? '').slice(0, 500))}" draggable="false" style="width:100%;height:100%;object-fit:contain;pointer-events:none" /></div>`,
}

function audienceKind(kind: keyof typeof audienceKinds, size: ElementKind['size']): ElementKind {
  return {
    get label() { return audienceKinds[kind].label },
    size,
    textBox: false,
    initial: {},
    invalid: () => '',
    markup: (_input, attributes, style) => audienceMarkup(kind, attributes, style),
  }
}

export const elementKinds = {
  text: {
    get label() { return t.elements.text },
    size: { width: 30, height: 12 },
    textBox: true,
    get initial() { return { text: t.elements.textInitial } },
    invalid: input => typeof input.text === 'string' ? '' : 'Invalid textbox text',
    markup: (input, attributes, style) => `<p class="body-prose" ${attributes} style="${style};margin:0">${escape(input.text!)}</p>`,
  },
  image: { get label() { return t.elements.image }, accept: 'image/png,image/jpeg', ...imageElement },
  generated: { get label() { return t.elements.generated }, prompt: { as: 'image' }, ...imageElement },
  // Audience elements (setup/audience-markup.ts): a component whose question and options are its slot text.
  poll: audienceKind('poll', { width: 60, height: 50 }),
  cloud: audienceKind('cloud', { width: 60, height: 45 }),
  qa: audienceKind('qa', { width: 60, height: 55 }),
  quiz: audienceKind('quiz', { width: 60, height: 55 }),
  join: audienceKind('join', { width: 30, height: 45 }),
} satisfies Record<string, ElementKind>

export type ElementKindName = keyof typeof elementKinds

/**
 * Whether a text box still has the shape the + menu gives it: placed absolutely by
 * percentages and centred. Only then is its width the editor's to change.
 */
export function insertedTextBoxShape(style: string): boolean {
  return /(?:^|;)\s*position\s*:\s*absolute\s*(?:;|$)/i.test(style)
    && ['left', 'top', 'height'].every(name => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*\\d+(?:\\.\\d+)?%\\s*(?:;|$)`, 'i').test(style))
    && /(?:^|;)\s*transform\s*:\s*translate\(-50%\s*,\s*-50%\)\s*(?:;|$)/i.test(style)
}

/**
 * Whether the editor may change an element's width, as visual-sync.ts decides it: no width
 * is written, the editor wrote it (`data-visual-width`), or it is a + text box's first
 * percentage width (still the one recorded in `data-visual-width-source`, if any).
 */
export function editorOwnsWidth(width: string | undefined, widthMarker: boolean, insertedTextBox: boolean, sourceWidth?: string): boolean {
  // A recorded source width is a promise that the inserted textbox still has its
  // original shape. The server enforces that promise even after the editor added
  // its width marker, so don't offer a gesture it will refuse.
  if (sourceWidth !== undefined && !insertedTextBox) return false
  if (!width || widthMarker) return true
  return insertedTextBox && /^\d+(?:\.\d+)?%$/.test(width.trim()) && (sourceWidth === undefined || sourceWidth === width.trim())
}

/** The kind a `data-visual-inserted` value names; a prompt kind is written as another, so it never does. */
export function insertedKind(marker: string | null | undefined): ElementKindName | undefined {
  return marker && Object.hasOwn(elementKinds, marker) && !('prompt' in elementKinds[marker as ElementKindName]) ? marker as ElementKindName : undefined
}

export interface Placed { x: number; y: number; width: number; height: number }

/**
 * Where a new element of `width` × `height` goes (centre, in percent of the slide):
 * the first free slot below the title area, else the least-overlapped one.
 */
export function freePlacement(placed: Placed[], width: number, height: number): { x: number; y: number } {
  // Stay below the default title/subtitle area, then scan the main slide space
  // in a stable grid so repeated insertions occupy separate free regions.
  const candidates = [
    { x: 50, y: 68 }, { x: 80, y: 68 }, { x: 20, y: 68 },
    { x: 35, y: 88 }, { x: 65, y: 88 }, { x: 20, y: 88 }, { x: 80, y: 88 },
    { x: 35, y: 48 }, { x: 65, y: 48 }, { x: 20, y: 48 }, { x: 80, y: 48 },
    ...Array.from({ length: 9 }, (_, x) => (x + 1) * 10).flatMap(x =>
      Array.from({ length: 10 }, (_, y) => ({ x, y: 45 + y * 5 }))),
  ]
  const overlaps = (point: { x: number; y: number }) => placed.some(item =>
    Math.abs(item.x - point.x) * 2 < item.width + width
    && Math.abs(item.y - point.y) * 2 < item.height + height)
  const free = candidates.find(point => !overlaps(point))
  if (free) return free
  const score = (point: { x: number; y: number }) => placed.reduce((total, item) => {
    const dx = Math.max(0, (item.width + width) / 2 - Math.abs(item.x - point.x))
    const dy = Math.max(0, (item.height + height) / 2 - Math.abs(item.y - point.y))
    return total + dx * dy
  }, 0)
  return candidates.reduce((best, point) => score(point) < score(best) ? point : best)
}
