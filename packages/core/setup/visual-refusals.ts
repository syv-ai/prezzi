import { t } from '../i18n/index.ts'

/**
 * What the editor tells the author when slides.md could not be saved. The server's
 * messages (visual-sync.ts) are technical and stay English, since they are matched on
 * here; the author sees plain words in the deck's language, and the server's message
 * goes to the console for bug reports.
 */
const authored = (reason: string | undefined): string | undefined => {
  const { width, size, rotation, position } = t.editor.authored
  return ({ 'authored-width': width, 'authored-scale': size, 'authored-rotate': rotation, 'authored-translate': position } as Record<string, string>)[reason ?? '']
}

/** A refused save, carrying the server's reason when it gave one. */
export class SaveRefused extends Error {
  readonly reason?: string
  constructor(message: string, reason?: string) { super(message); this.reason = reason }
}

export function saveFailureMessage(message: string, reason?: string): string {
  const what = authored(reason)
  if (what) return t.editor.refusal.saveAuthored(what)
  if (message === 'Frontmatter text changed') return t.editor.refusal.frontmatterChanged
  return t.editor.refusal.save
}

/** The changes to an element that slides.md holds by hand, so the editor cannot save them. */
export interface Authored { move: boolean; scale: boolean; rotate: boolean }

const declares = (style: string, property: string) => new RegExp(`(?:^|;)\\s*${property}\\s*:`, 'i').test(style)

/**
 * Which of an element's place, size and turn were written by hand: its style declares
 * them, but without the marker the editor adds when it writes one itself. The server
 * refuses to change those (visual-sync.ts), so the editor never starts the gesture.
 */
export function authoredTransforms(style: string | null, markers: { offset: boolean; scale: boolean; rotate: boolean }): Authored {
  const css = style ?? ''
  return {
    move: declares(css, 'translate') && !markers.offset,
    scale: declares(css, 'scale') && !markers.scale,
    rotate: declares(css, 'rotate') && !markers.rotate,
  }
}

/** Current gesture ownership from a rendered element, refreshed after an HMR rebind. */
export function gestureOwnership(style: string | null, width: string, markers: { offset: boolean; scale: boolean; rotate: boolean }) {
  return { widthOriginal: width, authored: authoredTransforms(style, markers) }
}

/** The note shown when a gesture would change something slides.md holds by hand. */
export function lockedTransformMessage(kind: keyof Authored): string {
  const { position, size, rotation } = t.editor.authored
  return t.editor.locked.transform({ move: position, scale: size, rotate: rotation }[kind])
}

/** A reason written for the author, in the deck's language (from `t`), shown as it is. Every other error is technical. */
export class ForAuthor extends Error {}

/**
 * What the author is told when `action` (an infinitive from `t.editor.action`: "copy",
 * "delete the element") failed. Technical detail goes to the console, never on screen.
 */
export function failureMessage(action: string, error: unknown): string {
  const what = error instanceof SaveRefused ? authored(error.reason) : undefined
  if (what) return t.editor.refusal.actionAuthored(action, what)
  if (error instanceof ForAuthor) return t.editor.refusal.actionReason(action, error.message)
  console.warn(`[visual editor] could not ${action}:`, error instanceof Error ? error.message : error)
  return t.editor.refusal.action(action)
}

/**
 * The hand-written property a gesture would change, if any. Resizing and turning also shift
 * the element's place to hold an edge or the centre still, so a hand-written place locks
 * them too.
 */
export function lockedGesture(authored: Authored | undefined, mode: 'move' | 'resize' | 'resize-width' | 'rotate'): keyof Authored | undefined {
  if (!authored) return undefined
  if (mode === 'resize' && authored.scale) return 'scale'
  if (mode === 'rotate' && authored.rotate) return 'rotate'
  return authored.move ? 'move' : undefined
}
