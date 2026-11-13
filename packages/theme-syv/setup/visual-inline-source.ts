import { NodeTypes } from '@vue/compiler-dom'
import { type InlineNode, isInlineTag, isListHost, parseInlineStyle, serializeInline, serializeList } from './visual-inline.ts'

/**
 * An element's children in slides.md (Vue's template AST) as formatted text, or null
 * when they hold anything but text, the editor's saved line breaks and the inline
 * formatting tags of visual-inline.ts with no other attributes.
 */
export function sourceInline(children: any[]): InlineNode[] | null {
  const nodes: InlineNode[] = []
  for (const child of children) {
    if (child.type === NodeTypes.TEXT) { nodes.push({ type: 'text', text: child.content }); continue }
    if (child.type !== NodeTypes.ELEMENT) return null
    const tag = String(child.tag).toLowerCase()
    const props: any[] = child.props
    // The compiler drops whitespace-only text nodes at inline-tag boundaries.
    // The editor marks only its own encoded spaces so authored NBSP remains distinct.
    if (tag === 'span' && props.length === 1 && props[0].type === NodeTypes.ATTRIBUTE
      && props[0].name === 'data-visual-space' && child.children.length === 1
      && child.children[0].type === NodeTypes.TEXT && child.children[0].content === '\u00a0') {
      nodes.push({ type: 'text', text: ' ' })
      continue
    }
    if (tag === 'br') {
      if (props.length !== 1 || props[0].type !== NodeTypes.ATTRIBUTE || props[0].name !== 'data-visual-line-break' || child.children.length) return null
      nodes.push({ type: 'br' })
      continue
    }
    if (!isInlineTag(tag) || props.some(prop => prop.type !== NodeTypes.ATTRIBUTE)) return null
    let style
    if (tag === 'span') {
      if (props.length !== 1 || props[0].name !== 'style') return null
      style = parseInlineStyle(String(props[0].value?.content ?? ''))
      if (!style) return null
    } else if (props.length) return null
    const inner = sourceInline(child.children)
    if (!inner) return null
    nodes.push({ type: 'tag', tag, ...(style && { style }), children: inner })
  }
  return nodes
}

const blank = (child: any) => child.type === NodeTypes.TEXT && !child.content.trim()
const bare = (child: any, tag: string) => child.type === NodeTypes.ELEMENT && String(child.tag).toLowerCase() === tag && !child.props.length

/**
 * A list host's children in slides.md as list items: one bare `<ul>` of bare `<li>`, each
 * formatted text without line breaks, with nothing but spaces around them. Else null.
 */
export function sourceList(node: any): InlineNode[][] | null {
  if (!isListHost(String(node.tag ?? ''))) return null
  const content = (node.children ?? []).filter((child: any) => !blank(child))
  if (content.length !== 1 || !bare(content[0], 'ul')) return null
  const items: InlineNode[][] = []
  for (const child of content[0].children) {
    if (blank(child)) continue
    if (!bare(child, 'li')) return null
    const item = sourceInline(child.children)
    if (!item || item.some(function hasBreak(n: InlineNode): boolean { return n.type === 'br' || (n.type === 'tag' && n.children.some(hasBreak)) })) return null
    items.push(item)
  }
  return items.length ? items : null
}

/** The canonical markup of an element's content in slides.md, or null when it is not formatted text. */
export function sourceInlineMarkup(node: any): string | null {
  const items = sourceList(node)
  if (items) return serializeList(items)
  const nodes = sourceInline(node.children ?? [])
  return nodes ? serializeInline(nodes) : null
}
