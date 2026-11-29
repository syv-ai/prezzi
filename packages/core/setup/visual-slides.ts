/**
 * What every visual-edit module on the server shares: the error it refuses an
 * edit with, and how a visible slide number and its layout are found in a
 * parsed slides file. It imports none of them, so none of them import each other.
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
