import { type InlineNode, isInlineTag, isListHost, normalizeColor, normalizeFontSize, parseInlineMarkup, parseListMarkup, serializeInline, serializeList } from './visual-inline'

/**
 * Formatted text in the browser: reads a rendered element as markup (visual-inline.ts)
 * and renders markup back into it. The dev server reads the same element in slides.md
 * as markup too, and the editor allows typing only when the two agree.
 */

// A zero-width character gives a trailing blank line a real caret box in Chromium.
// It is editor-only and must never enter the saved source or draft text.
export const caretPlaceholder = '​'

/** Attributes Vue or the editor put on rendered inline tags that slides.md does not hold. */
const renderedOnly = (name: string) => name.startsWith('data-v-') || name === 'contenteditable'

/** A rendered element's content as formatted text, or null when it holds other markup. */
export function domInline(node: Node): InlineNode[] | null {
  const nodes: InlineNode[] = []
  for (const child of node.childNodes) {
    if (child.nodeType === Node.TEXT_NODE) {
      nodes.push({ type: 'text', text: (child.textContent ?? '').replaceAll(caretPlaceholder, '') })
      continue
    }
    if (!(child instanceof HTMLElement)) return null
    const tag = child.tagName.toLowerCase()
    const attributes = [...child.attributes].filter(attribute => !renderedOnly(attribute.name))
    if (tag === 'span' && attributes.length === 1 && attributes[0].name === 'data-visual-space'
      && child.textContent === '\u00a0' && child.childNodes.length === 1
      && child.firstChild?.nodeType === Node.TEXT_NODE) {
      nodes.push({ type: 'text', text: ' ' })
      continue
    }
    if (tag === 'br') {
      if (attributes.length !== 1 || attributes[0].name !== 'data-visual-line-break') return null
      nodes.push({ type: 'br' })
      continue
    }
    if (!isInlineTag(tag)) return null
    let style
    if (tag === 'span') {
      // Read through CSSOM, which reports what the slide's style attribute set.
      if (attributes.length !== 1 || attributes[0].name !== 'style') return null
      const fontSize = child.style.fontSize ? normalizeFontSize(child.style.fontSize) : undefined
      const color = child.style.color ? normalizeColor(child.style.color) : undefined
      if (fontSize === null || color === null || child.style.length !== Number(!!fontSize) + Number(!!color) || (!fontSize && !color)) return null
      style = { ...(fontSize && { fontSize }), ...(color && { color }) }
    } else if (attributes.length) return null
    const inner = domInline(child)
    if (!inner) return null
    nodes.push({ type: 'tag', tag, ...(style && { style }), children: inner })
  }
  return nodes
}

const blank = (child: Node) => child.nodeType === Node.TEXT_NODE && !(child.textContent ?? '').replaceAll(caretPlaceholder, '').trim()
const bare = (child: Node, tag: string): child is HTMLElement => child instanceof HTMLElement && child.tagName.toLowerCase() === tag
  && [...child.attributes].every(attribute => renderedOnly(attribute.name))

/** A rendered list host's items: one bare `<ul>` of bare `<li>` without line breaks. Else null. */
export function domList(node: Node): InlineNode[][] | null {
  if (!(node instanceof HTMLElement) || !isListHost(node.tagName)) return null
  const content = [...node.childNodes].filter(child => !blank(child))
  if (content.length !== 1 || !bare(content[0], 'ul')) return null
  const items: InlineNode[][] = []
  for (const child of content[0].childNodes) {
    if (blank(child)) continue
    if (!bare(child, 'li') || child.querySelector('br')) return null
    const item = domInline(child)
    if (!item) return null
    items.push(item)
  }
  return items.length ? items : null
}

export const domMarkup = (node: Node): string | null => {
  const items = domList(node)
  if (items) return serializeList(items)
  const nodes = domInline(node)
  return nodes ? serializeInline(nodes) : null
}

/** An item boundary in a rendered list counts as one character, as a line break does. */
const itemBoundary = (node: Node) => node instanceof HTMLElement && node.tagName === 'LI' && node.previousElementSibling?.tagName === 'LI'

/** Replaces the element's content with markup; returns false if the markup does not parse. */
export function renderMarkup(node: HTMLElement, markup: string): boolean {
  const items = parseListMarkup(markup)
  const nodes = items ? [] : parseInlineMarkup(markup)
  if (!nodes) return false
  const build = (list: InlineNode[], parent: Node) => {
    for (const item of list) {
      if (item.type === 'text') parent.appendChild(document.createTextNode(item.text))
      else if (item.type === 'br') {
        const br = document.createElement('br')
        br.setAttribute('data-visual-line-break', '')
        parent.appendChild(br)
      } else {
        const element = document.createElement(item.tag)
        if (item.style?.fontSize) element.style.fontSize = item.style.fontSize
        if (item.style?.color) element.style.color = item.style.color
        build(item.children, element)
        parent.appendChild(element)
      }
    }
  }
  const fragment = document.createDocumentFragment()
  if (items) {
    const list = document.createElement('ul')
    for (const item of items) {
      const li = document.createElement('li')
      build(item, li)
      // An empty item needs a character to hold the caret.
      if (!item.length) li.appendChild(document.createTextNode(caretPlaceholder))
      list.appendChild(li)
    }
    fragment.appendChild(list)
    node.replaceChildren(fragment)
    return true
  }
  build(nodes, fragment)
  node.replaceChildren(fragment)
  // A trailing line break needs a character after it to hold the caret.
  let last: Node | null = node.lastChild
  while (last instanceof HTMLElement && last.tagName !== 'BR') last = last.lastChild
  if (last instanceof HTMLElement) last.after(document.createTextNode(caretPlaceholder))
  return true
}

/** Characters before (container, offset) inside node, counting a saved line break as one. */
export function logicalOffset(node: HTMLElement, container: Node, offset: number): number {
  const range = document.createRange()
  range.selectNodeContents(node)
  range.setEnd(container, offset)
  return logicalLength(range.cloneContents())
}

export function logicalLength(node: Node): number {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? '').replaceAll(caretPlaceholder, '').length
  if (node instanceof HTMLElement && node.hasAttribute('data-visual-line-break')) return 1
  return [...node.childNodes].reduce((length, child) => length + logicalLength(child), itemBoundary(node) ? 1 : 0)
}

/** The DOM position `offset` characters into node. */
export function positionAt(node: HTMLElement, offset: number): { node: Node; offset: number } | null {
  let remaining = offset
  const locate = (parent: Node): { node: Node; offset: number } | null => {
    for (const child of parent.childNodes) {
      if (child.nodeType === Node.TEXT_NODE) {
        const length = (child.textContent ?? '').replaceAll(caretPlaceholder, '').length
        if (remaining <= length) return { node: child, offset: remaining }
        remaining -= length
      } else if (child instanceof HTMLElement && child.hasAttribute('data-visual-line-break')) {
        if (remaining === 0) return { node: parent, offset: [...parent.childNodes].indexOf(child) }
        remaining--
      } else {
        // The end of the item before was found already when nothing remained.
        if (itemBoundary(child)) remaining--
        const found = locate(child)
        if (found) return found
      }
    }
    return remaining === 0 ? { node: parent, offset: parent.childNodes.length } : null
  }
  return locate(node)
}

/** Selects characters [start, end) of node. */
export function selectOffsets(node: HTMLElement, start: number, end: number) {
  const from = positionAt(node, start), to = positionAt(node, end)
  if (!from || !to) return
  const range = document.createRange()
  range.setStart(from.node, from.offset)
  range.setEnd(to.node, to.offset)
  const selection = window.getSelection()
  selection?.removeAllRanges()
  selection?.addRange(range)
}

/** Why formatted text is locked: the element holds markup the editor would not save unchanged. */
export const formattingLockedMessage = 'Låst: teksten indeholder opmærkning, editoren ikke kan gemme uændret. Ret den i slides.md.'
