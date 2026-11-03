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
