import { NodeTypes } from '@vue/compiler-dom'
import { type InlineNode, isInlineTag, parseInlineStyle, serializeInline } from './visual-inline.ts'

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

/** The canonical markup of an element's content in slides.md, or null when it is not formatted text. */
export function sourceInlineMarkup(node: any): string | null {
  const nodes = sourceInline(node.children ?? [])
  return nodes ? serializeInline(nodes) : null
}
