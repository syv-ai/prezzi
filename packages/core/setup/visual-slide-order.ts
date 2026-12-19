import { parseSync } from '@slidev/parser'
import { VisualSyncError } from './visual-slides.ts'

/**
 * Where a visible deck slide comes from in the entry file: its own slide there, or the
 * `src:` slide that imports it from another file (`imported`).
 */
export interface SlideOrigin { entryIndex: number; imported: boolean }

/**
 * Moves visible slide `from` so that it becomes slide `to`, as a cut and paste of the
 * entry file's bytes: the slide's separator, frontmatter, body and notes move whole,
 * with the file's own line breaks. A move only reorders pieces of the file, so moving
 * the slide back gives the file it came from, byte for byte.
 *
 * The file is read as units: a slide that shows in the deck, with the slides after it
 * that do not (hidden, or a `src:` that imports nothing). A unit moves whole, so a
 * hidden slide travels with the visible slide before it, and undo is the reverse move.
 * The first unit holds the deck's headmatter: it never moves and nothing goes before it.
 * Slides imported with `src:` move only with their `src:` slide, and that is not offered.
 *
 * `origins` maps each visible slide to the entry file (visual-deck.ts reads them from
 * Slidev's loader); without it the file is a deck of its own and its visible slides.
 */
export function moveSlideSource(source: string, from: number, to: number, origins = ownOrigins(source)): string {
  const count = origins.length
  if (![from, to].every(no => Number.isInteger(no) && no >= 1 && no <= count))
    throw new VisualSyncError('Slide no longer exists', 409)
  if (from === to) return source
  if (from === 1 || to === 1) throw new VisualSyncError('The first slide holds the headmatter and stays first', 400, 'move-first')
  const moving = origins[from - 1]
  if (moving.imported) throw new VisualSyncError('Slides imported with src: cannot be moved', 400, 'move-imported')
  const rest = origins.toSpliced(from - 1, 1)
  // The slide lands between these two; within one import there is no place for it.
  const before = rest[to - 2]
  const after = rest[to - 1]
  if (after && after.entryIndex === before.entryIndex)
    throw new VisualSyncError('Slides cannot be moved into the middle of an import', 400, 'move-imported')

  const lines = source.split('\n')
  const lineStarts = [0]
  for (const line of lines) lineStarts.push(lineStarts.at(-1)! + line.length + 1)
  const slides = parseSync(source, '').slides
  if (origins.some(origin => !slides[origin.entryIndex])) throw new VisualSyncError('Slide no longer exists', 409)
  // A unit starts at the line break before its slide's `---` separator (the frontmatter's
  // opening line, or the bare `---` Slidev's parser leaves out of both slides). Every unit
  // after the first then begins a line of its own wherever it lands, and the file's last
  // line, with or without a final line break, stays with its slide.
  const cut = (index: number) => {
    const { start } = slides[index]
    const separator = lines[start].trimEnd().startsWith('---') ? start : start - 1
    const lineBreak = lineStarts[separator] - 1
    return source[lineBreak - 1] === '\r' ? lineBreak - 1 : lineBreak
  }
  const heads = [...new Set([0, ...origins.map(origin => origin.entryIndex)])].sort((a, b) => a - b)
  const unitOf = (entryIndex: number) => heads.findLastIndex(head => head <= entryIndex)
  const starts = heads.map(head => head === 0 ? 0 : cut(head))
  const units = starts.map((start, i) => source.slice(start, starts[i + 1] ?? source.length))
  const movingUnit = unitOf(moving.entryIndex)
  if (movingUnit === 0) throw new VisualSyncError('The first slide holds the headmatter and stays first', 400, 'move-first')
  const [unit] = units.splice(movingUnit, 1)
  const beforeUnit = unitOf(before.entryIndex)
  units.splice(beforeUnit > movingUnit ? beforeUnit : beforeUnit + 1, 0, unit)
  return units.join('')
}

/** A single-file deck's visible slides: Slidev leaves `hide` and `disabled` slides out. */
function ownOrigins(source: string): SlideOrigin[] {
  return parseSync(source, '').slides
    .filter(slide => !slide.frontmatter.hide && !slide.frontmatter.disabled)
    .map(slide => ({ entryIndex: slide.index, imported: false }))
}
