/**
 * What every visual-edit module on the server shares: the error it refuses an
 * edit with, and how a visible slide number, its layout and where its content
 * starts are found in a parsed slides file. It imports none of them, so none of them
 * import each other.
 */

export class VisualSyncError extends Error {
  readonly status: number
  /** Why the request was refused, for the editor to explain: see PropRefusal. */
  readonly reason?: string
  constructor(message: string, status = 400, reason?: string) { super(message); this.status = status; this.reason = reason }
}

/** The slide the editor shows as `slideNumber`. Slidev leaves `hide` and
 *  `disabled` slides out of the deck, so the number counts visible slides only. */
export function visibleSlide<T extends { frontmatter: Record<string, any> }>(slides: T[], slideNumber: number): T | undefined {
  return slides.filter(slide => !slide.frontmatter.hide && !slide.frontmatter.disabled)[slideNumber - 1]
}
/** Finds the parsed slide in one file for a visible deck slide number. The
 *  default suits a single-file deck; visual-deck.ts supplies one that follows
 *  `src:` imports into other files. */
export type SlideResolver = <T extends { frontmatter: Record<string, any> }>(slides: T[], slideNumber: number) => T | undefined

/**
 * Frontmatter text a layout shows and lets the editor change: the layout marks the element with
 * `data-frontmatter="<field>"` and the edit is saved to that field of the slide's frontmatter.
 * A field is a plain key; Slidev's own keys and the editor's `visual*` bookkeeping are refused.
 */
const RESERVED_FIELDS = new Set(['layout', 'src', 'hide', 'disabled', 'class', 'transition', 'clicks', 'clicksStart', 'routeAlias', 'zoom', 'preload', 'level', 'dragPos', 'theme', 'addons', 'defaults', 'themeConfig', 'importantKey'])
export function isFrontmatterField(field: unknown): field is string {
  return typeof field === 'string' && /^[a-z][a-zA-Z0-9_]{0,39}$/.test(field) && !RESERVED_FIELDS.has(field) && !/^visual[A-Z]/.test(field)
}

/** As Slidev's layout wrapper decides: the first slide without a layout is a cover. */
export function slideLayout(slide: any, parsed: { slides: any[] }): string {
  return slide.frontmatter.layout ?? parsed.slides[0]?.frontmatter.defaults?.layout ?? (slide === parsed.slides[0] ? 'cover' : 'default')
}

/**
 * Why visible slide `from` cannot become slide `to` (both in range), or undefined when it
 * can. The overview checks this before offering a drop (slide-reorder.ts) and the server
 * before writing (visual-slide-order.ts), so they agree. `file` is the file a slide is
 * written in; `imported` means not the deck's entry file (a `src:` import).
 * - The first slide holds the deck's headmatter: it stays first.
 * - An imported slide moves only with its `src:` slide, which is not offered.
 * - Between two slides of one imported file there is no place in the entry file.
 */
export type SlideMoveRefusal = 'move-first' | 'move-imported'
type MovedSlide = { file: string; imported: boolean }
/** Why slide `no` cannot move anywhere, or undefined when it can be dragged. */
export function slideStays(slides: MovedSlide[], no: number): SlideMoveRefusal | undefined {
  if (no === 1) return 'move-first'
  if (slides[no - 1].imported) return 'move-imported'
}
export function slideMoveRefusal(slides: MovedSlide[], from: number, to: number): SlideMoveRefusal | undefined {
  const stays = slideStays(slides, from)
  if (stays) return stays
  if (to === 1) return 'move-first'
  const rest = slides.toSpliced(from - 1, 1)
  const [before, after] = [rest[to - 2], rest[to - 1]]
  if (after?.imported && before.imported && after.file === before.file) return 'move-imported'
}

/** The number slide `no` has after slide `from` became slide `to`. */
export function slideAfterMove(no: number, from: number, to: number): number {
  if (no === from) return to
  if (from < no && no <= to) return no - 1
  if (to <= no && no < from) return no + 1
  return no
}

/**
 * What a drawings state (Slidev's, by slide number) must change after slide `from` became
 * slide `to`, so each slide keeps its drawing. A number whose new slide has no drawing gets
 * `''`, which clears the canvas shown there and, with `drawings.persist`, its file.
 */
export function drawingsAfterMove(drawings: Record<number, string | undefined>, from: number, to: number): Record<number, string> {
  const patch: Record<number, string> = {}
  for (let no = Math.min(from, to); no <= Math.max(from, to); no++) {
    const drawing = drawings[slideAfterMove(no, to, from)] ?? ''
    if (drawing !== (drawings[no] ?? '')) patch[no] = drawing
  }
  return patch
}

/** The number Alt/Option+arrow `key` gives slide `no` in the overview's grid, or undefined at the deck's edge. */
export function slideKeyMove(no: number, key: 'left' | 'right' | 'up' | 'down', grid: { rowCount: number; total: number }): number | undefined {
  const step = { left: -1, right: 1, up: -grid.rowCount, down: grid.rowCount }[key]
  const to = Math.min(Math.max(no + step, 1), grid.total)
  return to === no ? undefined : to
}

/**
 * Where a parsed slide's `content` starts in its `raw` text. The parser records the line the
 * body starts on (`contentStart`, a line of the file like `start`); `content` is that body
 * after any ```yaml block, trimmed. Searching `raw` for the content instead can match inside
 * the frontmatter (`title: Agenda` above a body of `Agenda`). An empty slide whose frontmatter
 * ends its text has no body line: its offset is `raw.length + 1`, past its last line.
 */
export function contentOffset(slide: any): number {
  const lines: string[] = slide.raw.split('\n'), bodyLine = slide.contentStart - slide.start
  if (!Number.isInteger(bodyLine) || bodyLine < 0 || bodyLine > lines.length)
    throw new VisualSyncError('Slide source location is ambiguous', 409)
  const bodyStart = lines.slice(0, bodyLine).reduce((offset, line) => offset + line.length + 1, 0)
  let body: string = slide.raw.slice(bodyStart)
  if (slide.frontmatterStyle === 'yaml') body = body.replace(/^\s*```ya?ml[\s\S]*?```/, '')
  const offset = slide.content ? slide.raw.length - body.trimStart().length : bodyStart
  if (!slide.raw.startsWith(slide.content, offset)) throw new VisualSyncError('Slide content not found', 409)
  return offset
}
