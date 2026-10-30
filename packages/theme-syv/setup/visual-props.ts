import { NodeTypes } from '@vue/compiler-dom'
import { camelProp } from './visual-prop-marker.ts'
import { VisualSyncError } from './visual-slides.ts'

/**
 * Text a component renders from a prop, saved back to that prop on the
 * component's tag in slides.md. The component marks the element that shows it
 * (`<span data-visual-prop="label">{{ label }}</span>`, or `steps.1` for an item
 * of an array prop). Only literal text is editable: a static attribute
 * (`label="…"`), or a bound string literal or array of string literals
 * (`:steps="['Indberet', 'Luk']"`). Anything computed stays locked.
 */
export type PropTarget = { kind: 'prop'; path: number[]; tag: string; prop: string; index?: number }

type Literal = { start: number; end: number; value: string; quote: string }

/** The string literals of `'a'` or `['a', "b", `c`]`, with offsets into `code`; null for anything else. */
export function stringLiterals(code: string): { array: boolean; items: Literal[] } | null {
  let i = 0
  const space = () => { while (i < code.length && /\s/.test(code[i])) i++ }
  const literal = (): Literal | null => {
    const quote = code[i]
    if (quote !== '\'' && quote !== '"' && quote !== '`') return null
    const start = i++
    let value = ''
    while (i < code.length && code[i] !== quote) {
      const char = code[i++]
      if (char === '\n' && quote !== '`') return null
      if (quote === '`' && char === '$' && code[i] === '{') return null
      if (char !== '\\') { value += char; continue }
      const next = code[i++]
      if (next === undefined) return null
      const hex = (length: number) => {
        const digits = code.slice(i, i + length)
        if (!new RegExp(`^[\\da-f]{${length}}$`, 'i').test(digits)) return null
        i += length
        return String.fromCodePoint(parseInt(digits, 16))
      }
      if (next === 'x' || next === 'u') {
        let decoded: string | null
        if (next === 'u' && code[i] === '{') {
          const close = code.indexOf('}', i)
          const digits = code.slice(i + 1, close)
          decoded = close > i && /^[\da-f]{1,6}$/i.test(digits) ? String.fromCodePoint(parseInt(digits, 16)) : null
          if (decoded !== null) i = close + 1
        }
        else decoded = hex(next === 'x' ? 2 : 4)
        if (decoded === null) return null
        value += decoded
      }
      else if (next === '\n') continue
      else value += ({ n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' } as Record<string, string>)[next] ?? next
    }
    if (code[i] !== quote) return null
    i++
    return { start, end: i, value, quote }
  }
  space()
  if (code[i] !== '[') {
    const single = literal()
    space()
    return single && i === code.length ? { array: false, items: [single] } : null
  }
  i++
  const items: Literal[] = []
  for (;;) {
    space()
    if (code[i] === ']') break
    const item = literal()
    if (!item) return null
    items.push(item)
    space()
    if (code[i] === ',') { i++; continue }
    if (code[i] !== ']') return null
  }
  i++
  space()
  return i === code.length ? { array: true, items } : null
}

/** `<flow-chart>` and `<FlowChart>` are the same component; the client sends its name in lower case. */
export const componentTag = (tag: string) => tag.toLowerCase().replace(/-/g, '')

const escapeAttribute = (text: string, quote: string) => text.replace(/&/g, '&amp;')
  .replace(quote === '\'' ? /'/g : /"/g, quote === '\'' ? '&#39;' : '&quot;')
// A literal inside an attribute must not end the attribute or hold an entity Vue
// would decode, so those characters are written as JavaScript escapes.
const escapeLiteral = (text: string, quote: string) => text.replace(/[\\'"`&\n\r]|\$\{/g, char =>
  char === '\n' ? '\\n' : char === '\r' ? '\\r' : char === '${' ? '\\${'
    : char === '&' ? '\\x26' : char === quote || char === '\\' ? `\\${char}` : char === '"' ? '\\x22' : char === '\'' ? '\\x27' : char)

export type PropValue = { value: string; start: number; end: number; text: string }

/** Where the prop's text is in the slide's source, and the source that replaces it with `text`. */
export function propSource(node: any, prop: string, index: number | undefined, text?: string): PropValue {
  const name = camelProp(prop)
  const props = node.props.filter((item: any) => item.type === NodeTypes.ATTRIBUTE
    ? camelProp(item.name) === name
    : item.name === 'bind' && item.arg?.isStatic && camelProp(item.arg.content) === name)
  if (props.length !== 1) throw new VisualSyncError(`The component has no literal "${prop}" prop in slides.md`, 409, 'not-text')
  const found = props[0]
  if (found.type === NodeTypes.ATTRIBUTE) {
    if (index !== undefined || !found.value) throw new VisualSyncError(`"${prop}" is not a list in slides.md`, 409, 'not-text')
    const quote = found.value.loc.source[0] === '\'' || found.value.loc.source[0] === '"' ? found.value.loc.source[0] : '"'
    return { value: found.value.content, start: found.value.loc.start.offset, end: found.value.loc.end.offset,
      text: text === undefined ? '' : `${quote}${escapeAttribute(text, quote)}${quote}` }
  }
  const expression = found.exp
  // Entities in an expression move its offsets, so such a prop is not written back.
  if (!expression || expression.loc.source !== expression.content || !['\'', '"'].includes(found.loc.source[expression.loc.start.offset - found.loc.start.offset - 1]))
    throw new VisualSyncError(`"${prop}" is not literal text in slides.md`, 409, 'not-text')
  const literals = stringLiterals(expression.content)
  const item = literals && literals.array === (index !== undefined) ? literals.items[index ?? 0] : undefined
  if (!item) throw new VisualSyncError(`"${prop}" is not literal text in slides.md`, 409, 'not-text')
  return { value: item.value, start: expression.loc.start.offset + item.start, end: expression.loc.start.offset + item.end,
    text: text === undefined ? '' : `${item.quote}${escapeLiteral(text, item.quote)}${item.quote}` }
}

/**
 * The component tag a prop target names, checked against the text the editor
 * showed. The rendered path can drift from the source (a component inside
 * another's slot), so a tag at that path that does not match is looked for
 * again by its text, and must then be the only one.
 */
export function findPropNode(root: any, target: PropTarget, textBefore: string): { node: any; path: number[] } {
  const sameTag = (node: any) => componentTag(node.tag) === componentTag(target.tag)
  const matches = (node: any) => {
    if (!sameTag(node)) return false
    try { return propSource(node, target.prop, target.index).value === textBefore }
    catch { return false }
  }
  let node: any = root
  for (const index of target.path) node = node?.children?.filter((child: any) => child.type === NodeTypes.ELEMENT)[index]
  if (node && node !== root && matches(node)) return { node, path: target.path }
  // Only the component the editor points at can say its prop is not literal text; another
  // with the same tag (one bound to a variable, say) says nothing about this one.
  let notText: VisualSyncError | undefined
  if (node && node !== root && sameTag(node)) {
    try { propSource(node, target.prop, target.index) }
    catch (error) { if (error instanceof VisualSyncError && error.reason === 'not-text') notText = error }
  }
  const found: { node: any; path: number[] }[] = []
  const visit = (parent: any, parentPath: number[]) => parent.children.filter((child: any) => child.type === NodeTypes.ELEMENT)
    .forEach((child: any, index: number) => {
      const childPath = [...parentPath, index]
      if (matches(child)) found.push({ node: child, path: childPath })
      visit(child, childPath)
    })
  visit(root, [])
  if (found.length > 1) throw new VisualSyncError('The prop text is ambiguous in slides.md', 409, 'ambiguous')
  if (!found.length) throw notText ?? new VisualSyncError('The prop text no longer matches slides.md', 409, 'changed')
  return found[0]
}
