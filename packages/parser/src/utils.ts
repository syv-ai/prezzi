import { isNumber, range, uniq } from '@antfu/utils'

export * from './timesplit'

const RE_ASPECT_RATIO_SEPARATOR = /[:/x|]/

/**
 * 1,3-5,8 => [1, 3, 4, 5, 8]
 */
export function parseRangeString(total: number, rangeStr?: string) {
  if (!rangeStr || rangeStr === 'all' || rangeStr === '*')
    return range(1, total + 1)

  if (rangeStr === 'none')
    return []

  const indexes: number[] = []
  for (const part of rangeStr.split(/[,;]/g)) {
    if (!part.includes('-')) {
      indexes.push(+part)
    }
    else {
      const [start, end] = part.split('-', 2)
      indexes.push(
        ...range(+start, !end ? (total + 1) : (+end + 1)),
      )
    }
  }

  return uniq(indexes).filter(i => i <= total).sort((a, b) => a - b)
}

/**
 * Accepts `16/9` `1:1` `3x4`
 */
export function parseAspectRatio(str: string | number) {
  if (isNumber(str))
    return str
  if (!Number.isNaN(+str))
    return +str
  const [wStr = '', hStr = ''] = str.split(RE_ASPECT_RATIO_SEPARATOR)
  const w = Number.parseFloat(wStr.trim())
  const h = Number.parseFloat(hStr.trim())

  if (Number.isNaN(w) || Number.isNaN(h) || h === 0)
    throw new Error(`Invalid aspect ratio "${str}"`)

  return w / h
}

/**
 * A frontmatter title without the inline formatting tags the Syv visual editor writes
 * (`<strong>`, `<em>`, `<u>`, `<s>`, `<span style>`), so the overview, the table of contents
 * and exports show its text. A title without those tags is returned as written.
 */
export function plainTitle(title: string): string {
  const tags = /<\/?(?:strong|em|u|s)>|<span style="[^"<>]*">|<\/span>/g
  if (title.search(tags) < 0)
    return title
  return title.replace(tags, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\s*\n\s*/g, ' ')
}
