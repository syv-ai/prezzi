/**
 * Rules for running a talk from presenter view. Pure, so they can be tested without a browser.
 */

/**
 * The deck's end slide: the first slide with `layout: end`, or the last slide if none has it.
 * `layouts[i]` is slide i+1's layout. There phones are thanked and the room closes later.
 */
export function isEndSlide(no: number, layouts: readonly (string | undefined)[]): boolean {
  if (!layouts.length) return false
  const marked = layouts.indexOf('end')
  return no === (marked === -1 ? layouts.length : marked + 1)
}
