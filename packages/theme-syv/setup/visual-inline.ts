/**
 * Formatted text as the visual editor reads and writes it: text plus a short,
 * explicit list of inline formatting tags. One canonical string form ("markup") is
 * shared by the browser (built from the rendered element) and the dev server (built
 * from the element in slides.md); the server writes only markup it parsed here, so an
 * edit can never introduce other tags or attributes.
 *
 * Markup is HTML with text escaped (`&amp;` `&lt;` `&gt;`), line breaks as `\n`, and
 * only these tags, without attributes except a span's style:
 *   <strong> <em> <u> <s> <span style="font-size: …; color: …">
 * An element holding anything else (another tag, a class, a comment) is not formatted
 * text, and the editor leaves it locked rather than flatten it.
 *
 * Pure: no DOM and no Node APIs, so both sides and the tests import it.
 */

export const inlineMarks = ['strong', 'em', 'u', 's'] as const
export type Mark = typeof inlineMarks[number]
/** Every tag formatted text may hold. Keep this the one list. */
export const inlineFormatTags = [...inlineMarks, 'span'] as const
export type InlineTag = typeof inlineFormatTags[number]

export interface InlineStyle { fontSize?: string; color?: string }
export type InlineNode =
  | { type: 'text'; text: string }
  | { type: 'br' }
  | { type: 'tag'; tag: InlineTag; style?: InlineStyle; children: InlineNode[] }

export const isInlineTag = (tag: string): tag is InlineTag => (inlineFormatTags as readonly string[]).includes(tag)

const hex = (n: number) => n.toString(16).padStart(2, '0')

/** A colour in one spelling for both sides: `#rrggbb` for hex and opaque rgb() (browsers report rgb()), else as written. */
export function normalizeColor(value: string): string | null {
  const v = value.trim().toLowerCase().replace(/\s+/g, ' ')
  if (!v || v.length > 64 || /[;"'<>\\{}]|url\(|expression|!important/.test(v)) return null
  const short = v.match(/^#([\da-f])([\da-f])([\da-f])$/)
  if (short) return `#${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`
  if (/^#[\da-f]{6}$/.test(v)) return v
  const rgb = v.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*(1|1\.0+)\s*)?\)$/)
  if (rgb && [rgb[1], rgb[2], rgb[3]].every(n => Number(n) <= 255)) return `#${hex(Number(rgb[1]))}${hex(Number(rgb[2]))}${hex(Number(rgb[3]))}`
  if (/^var\(--[a-z0-9-]+\)$/.test(v) || /^[a-z]+$/.test(v) || /^rgba?\([\d.,\s%]+\)$/.test(v) || /^#[\da-f]{8}$/.test(v)) return v
  return null
}

/** A font size in one spelling: a number and a unit (`1.5em`, `32px`), or a keyword. */
export function normalizeFontSize(value: string): string | null {
  const v = value.trim().toLowerCase()
  const length = v.match(/^(\d*\.?\d+)(px|em|rem|%|pt)$/)
  if (length) {
    const n = Number(length[1])
    return n > 0 && n <= 1000 ? `${Number(n.toFixed(4))}${length[2]}` : null
  }
  if (/^var\(--[a-z0-9-]+\)$/.test(v) || ['smaller', 'larger', 'small', 'medium', 'large', 'x-small', 'x-large', 'xx-large'].includes(v)) return v
  return null
}

/** A span's style attribute, or null unless it holds only a valid font-size and/or colour. */
export function parseInlineStyle(css: string): InlineStyle | null {
  const style: InlineStyle = {}
  for (const declaration of css.split(';')) {
    if (!declaration.trim()) continue
    const colon = declaration.indexOf(':')
    if (colon < 0) return null
    const name = declaration.slice(0, colon).trim().toLowerCase()
    const raw = declaration.slice(colon + 1)
    if (name === 'font-size' && style.fontSize === undefined) {
      const value = normalizeFontSize(raw)
      if (!value) return null
      style.fontSize = value
    } else if (name === 'color' && style.color === undefined) {
      const value = normalizeColor(raw)
      if (!value) return null
      style.color = value
    } else return null
  }
  return style.fontSize || style.color ? style : null
}

export const styleText = (style: InlineStyle) =>
  [style.fontSize && `font-size: ${style.fontSize}`, style.color && `color: ${style.color}`].filter(Boolean).join('; ')

const sameStyle = (a?: InlineStyle, b?: InlineStyle) => (a?.fontSize ?? '') === (b?.fontSize ?? '') && (a?.color ?? '') === (b?.color ?? '')

/** Merges neighbouring text and identical tags and drops empty tags, so equal content has one form. */
export function normalizeInline(nodes: InlineNode[]): InlineNode[] {
  const out: InlineNode[] = []
  const push = (node: InlineNode) => {
    const last = out.at(-1)
    if (node.type === 'text') {
      if (!node.text) return
      if (last?.type === 'text') last.text += node.text
      else out.push({ type: 'text', text: node.text })
    } else if (node.type === 'br') out.push({ type: 'br' })
    else if (last?.type === 'tag' && last.tag === node.tag && sameStyle(last.style, node.style))
      last.children = normalizeInline([...last.children, ...node.children])
    else out.push(node)
  }
  for (const node of nodes) {
    if (node.type !== 'tag') { push(node); continue }
    const children = normalizeInline(node.children)
    // An empty tag, or a span with no style left, adds nothing: keep only its content.
    if (!children.length || (node.tag === 'span' && !node.style?.fontSize && !node.style?.color)) children.forEach(push)
    else push({ type: 'tag', tag: node.tag, ...(node.tag === 'span' ? { style: { ...node.style } } : {}), children })
  }
  return out
}

const escapeText = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

function write(nodes: InlineNode[], lineBreak: string): string {
  return nodes.map(node => node.type === 'text' ? escapeText(node.text)
    : node.type === 'br' ? lineBreak
      : `<${node.tag}${node.tag === 'span' ? ` style="${styleText(node.style!)}"` : ''}>${write(node.children, lineBreak)}</${node.tag}>`).join('')
}

/** The canonical markup of formatted text. */
export const serializeInline = (nodes: InlineNode[]) => write(normalizeInline(nodes), '\n')
/** The HTML written into slides.md: markup with the editor's saved line breaks. */
export const inlineSourceHtml = (nodes: InlineNode[]) => write(normalizeInline(nodes), '<br data-visual-line-break>')

/** Parses markup strictly (only the canonical grammar), or null. Never accepts other markup. */
export function parseInlineMarkup(markup: string): InlineNode[] | null {
  const root: InlineNode[] = []
  const stack: { tag: InlineTag; children: InlineNode[] }[] = []
  const into = () => stack.at(-1)?.children ?? root
  let i = 0
  let text = ''
  const flush = () => { if (text) into().push({ type: 'text', text }); text = '' }
  while (i < markup.length) {
    const char = markup[i]
    if (char === '\n') { flush(); into().push({ type: 'br' }); i++; continue }
    if (char === '&') {
      const entity = markup.slice(i).match(/^&(amp|lt|gt);/)
      if (!entity) return null
      text += ({ amp: '&', lt: '<', gt: '>' } as Record<string, string>)[entity[1]]
      i += entity[0].length
      continue
    }
    if (char === '>' || char === '\r') return null
    if (char !== '<') { text += char; i++; continue }
    flush()
    const close = markup.slice(i).match(/^<\/([a-z]+)>/)
    if (close) {
      if (stack.at(-1)?.tag !== close[1]) return null
      stack.pop()
      i += close[0].length
      continue
    }
    const open = markup.slice(i).match(/^<(strong|em|u|s)>|^<span style="([^"<>]*)">/)
    if (!open) return null
    const style = open[1] ? undefined : parseInlineStyle(open[2])
    if (!open[1] && !style) return null
    const node = { type: 'tag' as const, tag: (open[1] ?? 'span') as InlineTag, ...(style && { style }), children: [] as InlineNode[] }
    into().push(node)
    stack.push(node)
    i += open[0].length
  }
  flush()
  return stack.length ? null : root
}

/** The text of markup without its tags; markup that does not parse is returned as it is. */
export function inlinePlainText(markup: string): string {
  const nodes = parseInlineMarkup(markup)
  if (!nodes) return markup
  const text = (list: InlineNode[]): string => list.map(n => n.type === 'text' ? n.text : n.type === 'br' ? '\n' : text(n.children)).join('')
  return text(nodes)
}

// ---- Formatting a range: the markup as a row of characters, each with its formats ----

export interface Formats { strong?: true; em?: true; u?: true; s?: true; fontSize?: string; color?: string }
type Char = { char: string; formats: Formats }

function toChars(nodes: InlineNode[], formats: Formats = {}, out: Char[] = []): Char[] {
  for (const node of nodes) {
    // UTF-16 units, as DOM offsets count them.
    if (node.type === 'text') for (let i = 0; i < node.text.length; i++) out.push({ char: node.text[i], formats })
    else if (node.type === 'br') out.push({ char: '\n', formats })
    else {
      const next: Formats = { ...formats }
      if (node.tag === 'span') {
        if (node.style?.fontSize) next.fontSize = node.style.fontSize
        if (node.style?.color) next.color = node.style.color
      } else next[node.tag] = true
      toChars(node.children, next, out)
    }
  }
  return out
}

/** Rebuilds nodes from characters, nesting in one fixed order: strong, em, u, s, then a span. */
function fromChars(chars: Char[]): InlineNode[] {
  const nodes: InlineNode[] = []
  for (const { char, formats } of chars) {
    let node: InlineNode = char === '\n' ? { type: 'br' } : { type: 'text', text: char }
    if (formats.fontSize || formats.color)
      node = { type: 'tag', tag: 'span', style: { ...(formats.fontSize && { fontSize: formats.fontSize }), ...(formats.color && { color: formats.color }) }, children: [node] }
    for (const mark of [...inlineMarks].reverse()) if (formats[mark]) node = { type: 'tag', tag: mark, children: [node] }
    nodes.push(node)
  }
  return normalizeInline(nodes)
}

/** Characters of markup, counting a line break as one, as the editor counts caret offsets. */
export const inlineLength = (markup: string) => toChars(parseInlineMarkup(markup) ?? []).length

export type FormatChange = { mark: Mark } | { fontSize: string | null } | { color: string | null }

/**
 * The characters of a range that say what format it has: its letters and digits. A
 * selection often takes in the space or comma beside a word (Firefox's double-click
 * selects "fed," from "<strong>fed</strong>,"), and those must not make a bold word read
 * as not bold. A range of only spaces and punctuation decides by itself.
 */
function deciding(range: Char[]): Char[] {
  const words = range.filter(c => /[\p{L}\p{N}]/u.test(c.char))
  return words.length ? words : range
}

/**
 * Applies one format to characters [start, end) of markup. A mark is toggled: removed
 * when every character in the range has it, else added to all. A size or colour is set
 * (null removes it). Returns the new markup, or the same markup when nothing changes.
 */
export function applyInlineFormat(markup: string, start: number, end: number, change: FormatChange): string {
  const nodes = parseInlineMarkup(markup)
  if (!nodes) throw new Error('Not formatted text')
  const chars = toChars(nodes)
  const from = Math.max(0, Math.min(start, end)), to = Math.min(chars.length, Math.max(start, end))
  if (from >= to) return markup
  const range = chars.slice(from, to)
  let update: (formats: Formats) => Formats
  if ('mark' in change) {
    const on = !deciding(range).every(c => c.formats[change.mark])
    update = (formats) => { const next = { ...formats }; if (on) next[change.mark] = true; else delete next[change.mark]; return next }
  } else {
    const key = 'fontSize' in change ? 'fontSize' : 'color'
    const raw = 'fontSize' in change ? change.fontSize : change.color
    const value = raw === null ? null : key === 'fontSize' ? normalizeFontSize(raw) : normalizeColor(raw)
    if (raw !== null && !value) throw new Error(`Invalid ${key}`)
    update = (formats) => { const next = { ...formats }; if (value) next[key] = value; else delete next[key]; return next }
  }
  for (let i = from; i < to; i++) chars[i] = { char: chars[i].char, formats: update(chars[i].formats) }
  return serializeInline(fromChars(chars))
}

/** Removes characters [start, end) of markup, keeping every other character's formats. */
export function deleteInlineRange(markup: string, start: number, end: number): string {
  const nodes = parseInlineMarkup(markup)
  if (!nodes) throw new Error('Not formatted text')
  const chars = toChars(nodes)
  chars.splice(Math.max(0, start), Math.max(0, end - start))
  return serializeInline(fromChars(chars))
}

/** What the nav bar shows as active for characters [start, end): marks every one has, a shared size and colour. */
export function inlineFormatsAt(markup: string, start: number, end: number): Formats {
  const all = toChars(parseInlineMarkup(markup) ?? [])
  const from = Math.max(0, Math.min(start, end)), to = Math.min(all.length, Math.max(start, end))
  // A caret reports the character before it, as typing there would continue it.
  const range = from < to ? all.slice(from, to) : all.slice(Math.max(0, from - 1), Math.max(1, from)).filter(Boolean)
  const formats: Formats = {}
  if (!range.length) return formats
  const chars = deciding(range)
  for (const mark of inlineMarks) if (chars.every(c => c.formats[mark])) formats[mark] = true
  const size = chars[0].formats.fontSize
  if (size && chars.every(c => c.formats.fontSize === size)) formats.fontSize = size
  const color = chars[0].formats.color
  if (color && chars.every(c => c.formats.color === color)) formats.color = color
  return formats
}

/** The word around a caret at `offset` in markup, as [start, end), or null between words. */
export function inlineWordAt(markup: string, offset: number): [number, number] | null {
  const text = toChars(parseInlineMarkup(markup) ?? []).map(c => c.char)
  const word = (c?: string) => !!c && !/\s/.test(c)
  if (!word(text[offset]) && !word(text[offset - 1])) return null
  let start = offset, end = offset
  while (start > 0 && word(text[start - 1])) start--
  while (end < text.length && word(text[end])) end++
  return [start, end]
}

// ---- Text fields in frontmatter (a cover's title, chip and subtitle) ----
// A field holds plain text or markup. It reads as markup when it parses as markup, else as
// its plain text, so "R&D" and "a < b" stay what they were. It is stored as plain text
// whenever that reads back the same, so an unformatted field stays as its author wrote it.

/** A frontmatter text field as markup. */
export function fieldMarkup(value: unknown): string {
  const text = (value === undefined || value === null ? '' : String(value)).replace(/\r\n?/g, '\n')
  return serializeInline(parseInlineMarkup(text) ?? [{ type: 'text', text }])
}

/** What a frontmatter field stores for markup: its plain text when that reads back the same, else the markup. */
export function fieldValue(markup: string): string {
  const plain = inlinePlainText(markup)
  return fieldMarkup(plain) === markup ? plain : markup
}

/** The HTML a layout renders for a frontmatter field: escaped text and only the inline formatting tags. */
export const fieldHtml = (value: unknown): string => inlineSourceHtml(parseInlineMarkup(fieldMarkup(value)) ?? [])

/** A frontmatter field's text without its formatting, for length checks. */
export const fieldText = (value: unknown): string => inlinePlainText(fieldMarkup(value))
