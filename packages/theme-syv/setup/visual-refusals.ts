/**
 * What the editor tells the author when slides.md could not be saved. The server's
 * messages (visual-sync.ts) are English and technical; the author sees plain Danish,
 * and the server's message goes to the console for bug reports.
 */
const authored: Record<string, string> = {
  'authored-width': 'bredden',
  'authored-scale': 'størrelsen',
  'authored-rotate': 'drejningen',
  'authored-translate': 'placeringen',
}

/** A refused save, carrying the server's reason when it gave one. */
export class SaveRefused extends Error {
  readonly reason?: string
  constructor(message: string, reason?: string) { super(message); this.reason = reason }
}

export function saveFailureMessage(message: string, reason?: string): string {
  const what = reason ? authored[reason] : undefined
  if (what) return `Kunne ikke gemme: ${what} er skrevet direkte i slides.md, så den kan ikke ændres her. Kassér fjerner alle ændringer, der ikke er gemt, så kopiér først dem, du vil beholde.`
  if (message === 'Cover text changed') return 'Den viste tekst og Markdown stemmer ikke længere overens. Intet blev overskrevet. Ændringerne er beholdt her; kopiér dem før genindlæsning.'
  return 'Kunne ikke gemme ændringen. Den er beholdt her; kopiér den før genindlæsning.'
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

const lockedWord: Record<keyof Authored, string> = { move: 'placeringen', scale: 'størrelsen', rotate: 'drejningen' }

/** The note shown when a gesture would change something slides.md holds by hand. */
export function lockedTransformMessage(kind: keyof Authored): string {
  return `Låst: ${lockedWord[kind]} er skrevet direkte i slides.md, så den kan ikke ændres her. Ret den i slides.md.`
}

/** A reason written for the author, in Danish, shown as it is. Every other error is technical. */
export class ForAuthor extends Error {}

/**
 * What the author is told when `action` (an infinitive: "kopiere", "slette elementet")
 * failed. Technical detail goes to the console, never on screen.
 */
export function failureMessage(action: string, error: unknown): string {
  const what = error instanceof SaveRefused && error.reason ? authored[error.reason] : undefined
  if (what) return `Kunne ikke ${action}: ${what} er skrevet direkte i slides.md. Ret den i slides.md.`
  if (error instanceof ForAuthor) return `Kunne ikke ${action}: ${error.message}`
  console.warn(`[visual editor] could not ${action}:`, error instanceof Error ? error.message : error)
  return `Kunne ikke ${action}. Prøv igen, eller genindlæs siden.`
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
