import { createHash, randomUUID } from 'node:crypto'
import { parse as parseTemplate, NodeTypes } from '@vue/compiler-dom'
import { parseSync } from '@slidev/parser'
import { createMarkdownExit } from 'markdown-exit'
import { type SlideResolver, VisualSyncError, contentOffset, slideLayout, visibleSlide } from './visual-slides.ts'
import { type ElementInput, type ElementKindName, elementKinds, insertedKind } from './visual-elements.ts'
import { freshAudienceId } from './audience-markup.ts'
import { sourceInlineMarkup } from './visual-inline-source.ts'

export type ElementPath = number[]
export type MarkdownSpan = { start: number; end: number }
/** `markup` is the element's content as formatted text (visual-inline.ts), or null when it holds other markup. */
export type StructureReceipt = { kind: 'html'; slideNumber: number; path: ElementPath; tag: string; hash: string; className: string; text: string; markup?: string | null }
  | { kind: 'markdown'; slideNumber: number; path: []; tag: string; hash: string; className: ''; text: string; line: number; span: MarkdownSpan }
export type DeletionReceipt = { token: string; slideNumber: number; markup: string; before: string; after: string }
export type DeleteChange = { action: 'delete'; slideNumber: number; path: ElementPath; tag: string; hash: string }
/** A new element of a kind from visual-elements.ts, centred at x/y (percent of the slide). */
export type AuthorChange = { action: 'author'; slideNumber: number; identity?: string; element: ElementKindName; x: number; y: number; width: number; height: number; shell?: 'wrapper' | null; frame?: { left: number; top: number; width: number; height: number } } & ElementInput
export type StructureChange =
  | AuthorChange
  | { action: 'insert'; slideNumber: number; source: StructureReceipt; parentPath: ElementPath; index: number; identity?: string }
  | { action: 'remove'; slideNumber: number; identity: string; path: ElementPath; tag: string; hash: string }
  | DeleteChange
  | { action: 'restore'; slideNumber: number; token: string }

function deletionRange(slide: any, node: any) {
  const start = node.loc.start.offset, end = node.loc.end.offset
  if (attr(node, 'data-visual-id') !== undefined && attr(node, 'data-visual-gap-before') !== undefined) {
    const before = Number(attr(node, 'data-visual-gap-before'))
    const after = Number(attr(node, 'data-visual-gap-after') ?? 0)
    if (![before, after].every(n => Number.isInteger(n) && n >= 0 && n <= 2)
      || slide.content.slice(start - before, start) !== '\n'.repeat(before)
      || slide.content.slice(end, end + after) !== '\n'.repeat(after))
      throw new VisualSyncError('Element separators changed', 409)
    return { start: start - before, end: end + after }
  }
  const lineStart = slide.content.lastIndexOf('\n', start - 1) + 1
  const lineEnd = slide.content.indexOf('\n', end)
  const trailing = lineEnd < 0 ? slide.content.length : lineEnd
  if (/^[ \t]*$/.test(slide.content.slice(lineStart, start))
    && /^[ \t]*$/.test(slide.content.slice(end, trailing)))
    return { start: lineStart, end: lineEnd < 0 ? trailing : trailing + 1 }
  return { start, end }
}

export function inspectDeletionSource(source: string, change: DeleteChange, resolve: SlideResolver = visibleSlide): Omit<DeletionReceipt, 'token'> {
  if (!validPath(change.path) || !change.path.length || !tagValid(change.tag)) throw new VisualSyncError('Invalid deletion path')
  const { slide, root } = slideInfo(source, change.slideNumber, resolve)
  const node = element(root, change.path), raw = markup(slide, node), tag = node.tag.toLowerCase()
  const textChild = (child: any) => child.type === NodeTypes.TEXT || child.type === NodeTypes.ELEMENT
    && child.tag === 'br' && child.props.some((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-line-break')
  const leaf = tag === 'img' ? node.children.length === 0 : node.children.every(textChild)
  const imageChildren = node.children.filter((child: any) => child.type === NodeTypes.ELEMENT)
  const insertedImage = tag === 'div' && insertedKind(attr(node, 'data-visual-inserted')) === 'image'
    && attr(node, 'data-visual-id') !== undefined && imageChildren.length === 1
    && imageChildren[0].tag === 'img' && imageChildren[0].children.length === 0
    && node.children.every((child: any) => child === imageChildren[0] || child.type === NodeTypes.TEXT && !child.content.trim())
  if ((!leaf && !insertedImage) || !['img', 'div', 'p', 'span', 'strong', 'em', 'b', 'i', 'small', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)
    || tag === 'div' && !insertedImage && !node.children.some((child: any) => child.type === NodeTypes.TEXT && child.content.trim())
    || node.props.some((prop: any) => prop.name === 'contenteditable'))
    throw new VisualSyncError('Only source-backed leaf text and image elements can be deleted')
  if (tag !== change.tag || hash(raw) !== change.hash) throw new VisualSyncError('Deletion target changed', 409)
  const range = deletionRange(slide, node)
  return { slideNumber: change.slideNumber, markup: slide.content.slice(range.start, range.end),
    before: slide.content.slice(Math.max(0, range.start - 48), range.start),
    after: slide.content.slice(range.end, range.end + 48) }
}

const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const validPath = (path: ElementPath) => Array.isArray(path) && path.length <= 20 && path.every(n => Number.isInteger(n) && n >= 0 && n <= 100)
const tagValid = (tag: string) => /^[a-z][a-z0-9-]*$/.test(tag)
type Patch = { start: number; end: number; text: string }

function patch(source: string, patches: Patch[]): string {
  patches.sort((a, b) => b.start - a.start)
  let end = source.length + 1
  for (const p of patches) {
    if (p.start < 0 || p.end < p.start || p.end > end) throw new VisualSyncError('Overlapping or invalid source edits')
    source = source.slice(0, p.start) + p.text + source.slice(p.end)
    end = p.start
  }
  return source
}
function element(root: any, path: ElementPath) {
  let children = root.children
  let node: any
  for (const i of path) {
    node = children.filter((n: any) => n.type === NodeTypes.ELEMENT)[i]
    if (!node) throw new VisualSyncError('Element path no longer exists', 409)
    children = node.children
  }
  return node
}
function attr(node: any, name: string): string | undefined {
  return node.props.find((p: any) => p.type === NodeTypes.ATTRIBUTE && p.name === name)?.value?.content
}
function sourceLineStart(source: string, line: number): number {
  const lines = source.split('\n')
  if (!Number.isInteger(line) || line < 0 || line >= lines.length)
    throw new VisualSyncError('Slide source location is ambiguous', 409)
  let offset = 0
  for (let i = 0; i < line; i++) offset += lines[i].length + 1
  return offset
}
const sourceContentStart = (source: string, slide: any) => sourceLineStart(source, slide.start) + contentOffset(slide)
/** A slide to add to, possibly empty. One whose frontmatter ends its text has no body line to
 *  write on, so a blank one is opened after the frontmatter first. */
function writableSlide(source: string, slideNumber: number, resolve: SlideResolver) {
  const info = slideInfo(source, slideNumber, resolve, true)
  if (info.slide.contentStart < info.slide.end) return { source, ...info }
  const end = sourceLineStart(source, info.slide.start) + info.slide.raw.length
  const opened = patch(source, [{ start: end, end, text: '\n' }])
  return { source: opened, ...slideInfo(opened, slideNumber, resolve, true) }
}
function markup(slide: any, node: any): string {
  const start = slide.content.indexOf(slide.content.slice(node.loc.start.offset, node.loc.end.offset))
  if (start < 0) throw new VisualSyncError('Source element is ambiguous', 409)
  return slide.content.slice(node.loc.start.offset, node.loc.end.offset)
}
function slideInfo(source: string, slideNumber: number, resolve: SlideResolver = visibleSlide, allowEmpty = false) {
  if (!Number.isInteger(slideNumber) || slideNumber < 1) throw new VisualSyncError('Invalid slide number')
  const parsed = parseSync(source, 'slides.md'), slide = resolve(parsed.slides, slideNumber)
  if (!slide) throw new VisualSyncError('Slide no longer exists', 409)
  if (slideLayout(slide, parsed) !== 'default' || !allowEmpty && !slide.content) throw new VisualSyncError('Structure edits are supported only on default-layout content slides')
  return { parsed, slide, root: parseTemplate(slide.content, { comments: true }) }
}

export type RenderedHint = { tag?: string; className?: string; text?: string; identity?: string; occurrence?: number; candidateCount?: number }
const collapse = (text: string) => text.replace(/\s+/g, ' ').trim()
// Spaces are collapsed once, over the whole text: a space at the edge of a nested tag
// (`<span>Hello </span><strong>…`) is a space between words, as the browser renders it.
const joinedText = (current: any): string => (current.children ?? []).map((child: any) =>
  child.type === NodeTypes.TEXT ? child.content : child.type === NodeTypes.ELEMENT ? joinedText(child) : '').join('')
const plainText = (current: any): string => collapse(joinedText(current))
/**
 * A Markdown block's `text` is what the browser shows, without Markdown's inline syntax;
 * `inline` is each formatting element inside it (`**bold**` renders as `strong`), which a
 * click can select. `formatted` text is not copied: a plain HTML copy would drop the
 * formatting. A `loose` list item renders its text in a `p` inside the `li`.
 */
type MarkdownBlock = { start: number; end: number; tag: string; text: string; raw: string; inline: { tag: string; text: string }[]
  formatted: boolean; nested?: boolean; loose?: boolean }
const inlineMarkdown = createMarkdownExit({ html: true })
/** The text Markdown's inline syntax renders, and the text of each element it renders. */
function renderInline(source: string) {
  let text = ''
  const open: { tag: string; text: string }[] = [], inline: { tag: string; text: string }[] = []
  const append = (value: string) => { text += value; for (const element of open) element.text += value }
  for (const token of inlineMarkdown.parseInline(source, {})[0]?.children ?? []) {
    if (token.nesting === 1 && token.tag) open.push({ tag: token.tag, text: '' })
    else if (token.nesting === -1 && token.tag) { const element = open.pop(); if (element) inline.push({ tag: element.tag, text: collapse(element.text) }) }
    else if (token.type === 'code_inline') { append(token.content); inline.push({ tag: 'code', text: collapse(token.content) }) }
    else if (token.type === 'softbreak' || token.type === 'hardbreak') append(' ')
    else if (token.type === 'text' || token.type === 'text_special') append(token.content)
  }
  return { text: collapse(text), inline }
}
const markdownStarter = /^\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|>|\|)/
const tableDelimiter = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/
/**
 * The text-bearing elements a slide's Markdown renders, each with its source span, so the
 * editor can say that text is Markdown. Headings and paragraphs stand alone; text in a list
 * item, quote or table cell is `nested` in the list, quote or table Markdown renders around
 * it, so it is neither copied nor counted as a top-level element.
 */
function markdownBlocks(slide: any) {
  const lines = slide.content.split('\n'), blocks: MarkdownBlock[] = []
  const add = (start: number, raw: string, tag: string, source: string, nested = false) => {
    const { text, inline } = renderInline(source)
    if (text) blocks.push({ start, end: start + raw.length, tag, text, raw, inline, formatted: inline.length > 0, ...(nested && { nested }) })
  }
  // The items of the list being read, and where the last one ended. Items separated by a
  // blank line make the whole list loose.
  let list: MarkdownBlock[] = [], listEnd = -1, loose = false
  // Vue source spans distinguish authored HTML from Markdown lines inside a
  // multiline HTML container. Those lines are not top-level Markdown blocks.
  const htmlRanges = parseTemplate(slide.content, { comments: true }).children
    .filter((node: any) => node.type === NodeTypes.ELEMENT)
    .map((node: any) => ({ start: node.loc.start.offset, end: node.loc.end.offset }))
  // Lines that carry on the text before them: not blank, HTML, fenced code or a new block.
  const continues = (line: string | undefined) => line !== undefined && !!line.trim() && !/^\s*</.test(line)
    && !markdownStarter.test(line) && !/^\s*(```|~~~)/.test(line)
  let offset = 0, fence = false
  for (let i = 0; i < lines.length;) {
    const line = lines[i]
    const intersectsHTML = htmlRanges.some(({ start, end }: { start: number; end: number }) => start < offset + line.length && end > offset)
    if (intersectsHTML) { offset += line.length + 1; i++; continue }
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; offset += line.length + 1; i++; continue }
    if (fence || !line.trim() || /^\s*</.test(line) || /^\s*---+\s*$/.test(line)) { offset += line.length + 1; i++; continue }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (heading) {
      add(offset, line, `h${heading[1].length}`, heading[2])
      offset += line.length + 1; i++; continue
    }
    const item = line.match(/^\s*(?:[-*+]|\d+\.)\s+/)
    if (item) {
      const sameList = listEnd >= 0 && lines.slice(listEnd, i).every(other => !other.trim())
      if (!sameList) { list = []; loose = false }
      if (sameList && i > listEnd) loose = true
      const start = offset + item[0].length, parts = [line.slice(item[0].length)]
      offset += line.length + 1; i++
      while (continues(lines[i])) { parts.push(lines[i]); offset += lines[i].length + 1; i++ }
      const raw = parts.join('\n'), count = blocks.length
      add(start, raw, 'li', raw, true)
      list.push(...blocks.slice(count))
      if (loose) for (const other of list) other.loose = true
      listEnd = i
      continue
    }
    if (/^\s*>/.test(line)) {
      // Each run of quoted text between quoted blank lines renders as one paragraph.
      let start = 0, parts: string[] = []
      const flush = () => { if (parts.length) add(start, slide.content.slice(start, offset - 1), 'p', parts.join(' '), true); parts = [] }
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        const marker = lines[i].match(/^\s*>\s?/)![0], text = lines[i].slice(marker.length)
        if (!text.trim()) flush()
        else { if (!parts.length) start = offset + marker.length; parts.push(text) }
        offset += lines[i].length + 1; i++
      }
      flush()
      continue
    }
    if (/^\s*\|/.test(line)) {
      // A row above the delimiter row is the header; each cell is one element.
      for (let row = 0; i < lines.length && /^\s*\|/.test(lines[i]); row++) {
        const cells = lines[i], header = row === 0 && tableDelimiter.test(lines[i + 1] ?? '')
        if (!tableDelimiter.test(cells)) {
          const pipes = [...cells.matchAll(/(?<!\\)\|/g)].map(match => match.index!)
          for (let p = 0; p < pipes.length; p++) {
            const cell = cells.slice(pipes[p] + 1, pipes[p + 1] ?? cells.length)
            add(offset + pipes[p] + 1 + (cell.length - cell.trimStart().length), cell.trim(), header ? 'th' : 'td', cell, true)
          }
        }
        offset += cells.length + 1; i++
      }
      continue
    }
    const start = offset, parts = [line]; offset += line.length + 1; i++
    while (continues(lines[i])) { parts.push(lines[i]); offset += lines[i].length + 1; i++ }
    const raw = parts.join('\n')
    add(start, raw, 'p', raw)
  }
  return blocks
}
function markdownReceipt(source: string, slideNumber: number, span?: MarkdownSpan, resolve: SlideResolver = visibleSlide): StructureReceipt {
  const { slide } = slideInfo(source, slideNumber, resolve)
  const candidates = markdownBlocks(slide).filter(block => !span || block.start === span.start && block.end === span.end)
  if (candidates.length !== 1) throw new VisualSyncError(candidates.length ? 'Markdown source is ambiguous' : 'Markdown source no longer exists', 409)
  const block = candidates[0]
  if (block.nested || block.formatted) throw new VisualSyncError('Only unformatted Markdown headings and paragraphs can be copied')
  return markdownBlockReceipt(slide, slideNumber, block)
}
const markdownBlockReceipt = (slide: any, slideNumber: number, block: MarkdownBlock) => ({ kind: 'markdown' as const, slideNumber, path: [] as [], tag: block.tag,
  hash: hash(block.raw), className: '' as const, text: block.text, line: slide.start + slide.content.slice(0, block.start).split('\n').length + 1, span: { start: block.start, end: block.end } })
/**
 * The Markdown blocks that render an element with the hinted tag and text, in source order:
 * the block's own element (a loose list item's `p` too), or formatting inside it, once per
 * matching element.
 */
function markdownMatches(slide: any, hint: RenderedHint): MarkdownBlock[] {
  if (hint.text === undefined) return []
  const text = collapse(hint.text), tag = hint.tag?.toLowerCase()
  return markdownBlocks(slide).flatMap(block => [
    ...block.text === text && (!tag || tag === block.tag || block.loose && tag === 'p') ? [block] : [],
    ...block.inline.filter(element => element.text === text && (!tag || tag === element.tag)).map(() => block),
  ])
}

/** Returns a verified clipboard receipt. Hints recover unique raw HTML nodes after DOM/source path drift. */
export function inspectStructureSource(source: string, slideNumber: number, path: ElementPath, hint?: RenderedHint, resolve: SlideResolver = visibleSlide) {
  if (!validPath(path)) throw new VisualSyncError('Invalid source path')
  const { slide, root } = slideInfo(source, slideNumber, resolve)
  if (!path.length && hint?.text !== undefined) {
    const candidates = markdownMatches(slide, hint)
    if (candidates.length !== 1) throw new VisualSyncError(candidates.length ? 'Markdown source is ambiguous' : 'Rendered source no longer matches', 409)
    return markdownBlockReceipt(slide, slideNumber, candidates[0])
  }
  let node: any
  try { node = element(root, path) } catch { /* Resolve below by rendered hints. */ }
  const matches = (candidate: any) => (!hint?.tag || candidate.tag.toLowerCase() === hint.tag.toLowerCase())
    && (hint?.className === undefined || (attr(candidate, 'class') ?? '') === hint.className)
    && (hint?.text === undefined || plainText(candidate) === collapse(hint.text))
  if (hint?.identity) {
    const identities: { node: any; path: number[] }[] = []
    const visitIdentity = (parent: any, parentPath: number[]) => parent.children.filter((child: any) => child.type === NodeTypes.ELEMENT).forEach((child: any, index: number) => {
      const childPath = [...parentPath, index]
      if (attr(child, 'data-visual-id') === hint.identity) identities.push({ node: child, path: childPath })
      visitIdentity(child, childPath)
    })
    visitIdentity(root, [])
    if (identities.length !== 1 || !matches(identities[0].node)) throw new VisualSyncError('Rendered source no longer matches', 409)
    node = identities[0].node; path = identities[0].path
  }
  if (node && hint && (!matches(node) || hint.occurrence !== undefined)) node = undefined
  if (hint && !node) {
    const found: { node: any; path: number[] }[] = []
    const visit = (parent: any, parentPath: number[]) => {
      parent.children.filter((child: any) => child.type === NodeTypes.ELEMENT).forEach((child: any, index: number) => {
        const childPath = [...parentPath, index]
        if (matches(child)) found.push({ node: child, path: childPath })
        visit(child, childPath)
      })
    }
    visit(root, [])
    if (!found.length && hint.text !== undefined) {
      const markdown = markdownMatches(slide, hint)
      if (markdown.length === 1) return markdownBlockReceipt(slide, slideNumber, markdown[0])
      // Repeated Markdown text is told apart by its rendered occurrence, below.
      if (markdown.length > 1 && hint.occurrence === undefined) throw new VisualSyncError('Markdown source is ambiguous', 409)
    }
    if (hint.occurrence !== undefined && hint.candidateCount !== undefined) {
      const markdown = hint.className?.trim() ? [] : markdownMatches(slide, hint)
      const candidates = [
        ...found.map(candidate => ({ ...candidate, order: candidate.node.loc.start.offset, kind: 'html' as const })),
        ...markdown.map(block => ({ block, order: block.start, kind: 'markdown' as const })),
      ].sort((a, b) => a.order - b.order)
      if (candidates.length !== hint.candidateCount || hint.occurrence < 0 || hint.occurrence >= candidates.length)
        throw new VisualSyncError('Rendered source candidate count changed', 409)
      const selected = candidates[hint.occurrence]
      if (selected.kind === 'markdown') return markdownBlockReceipt(slide, slideNumber, selected.block)
      node = selected.node; path = selected.path
    } else {
      if (found.length !== 1) throw new VisualSyncError(found.length ? 'Rendered source match is ambiguous' : 'Rendered source no longer matches', 409)
      node = found[0].node; path = found[0].path
    }
  }
  if (!node) throw new VisualSyncError('Element path no longer exists', 409)
  return { kind: 'html' as const, slideNumber, path, tag: node.tag.toLowerCase(), hash: hash(markup(slide, node)),
    className: attr(node, 'class') ?? '', text: plainText(node), markup: sourceInlineMarkup(node) }
}

/**
 * Applies a structure change. Clones, removals, deletions and restores copy only
 * markup read from the source (a restore, the markup this server saved when it
 * deleted). New elements are built from visual-elements.ts with the client's text,
 * alt and URL escaped or checked there; client markup is never accepted.
 */
export function applyStructureChange(source: string, change: StructureChange, resolve: SlideResolver = visibleSlide, trusted?: DeletionReceipt): string {
  if (!change || !['insert', 'remove', 'delete', 'restore', 'author'].includes(change.action)) throw new VisualSyncError('Invalid structure action')
  if (change.action === 'restore') {
    if (!trusted || trusted.token !== change.token || trusted.slideNumber !== change.slideNumber)
      throw new VisualSyncError('Invalid deletion receipt', 409)
    const { source: writable, slide } = writableSlide(source, change.slideNumber, resolve)
    source = writable
    const contentStart = sourceContentStart(source, slide)
    const candidates: number[] = []
    for (let at = 0; at <= slide.content.length; at++)
      if (slide.content.slice(0, at).endsWith(trusted.before) && slide.content.startsWith(trusted.after, at)) candidates.push(at)
    if (candidates.length !== 1) throw new VisualSyncError('Deletion restore target changed or is ambiguous', 409)
    const insertion = candidates[0]
    return patch(source, [{ start: contentStart + insertion, end: contentStart + insertion, text: trusted.markup }])
  }
  if (change.action === 'author') {
    const kind = insertedKind(change.element) && elementKinds[change.element]
    if (!kind) throw new VisualSyncError('Unknown element kind')
    if (![change.x, change.y, change.width, change.height].every(Number.isFinite)
      || change.x < 0 || change.x > 100 || change.y < 0 || change.y > 100
      || change.width <= 0 || change.width > 100 || change.height <= 0 || change.height > 100)
      throw new VisualSyncError('Invalid element placement')
    const invalid = kind.invalid(change)
    if (invalid) throw new VisualSyncError(invalid)
    const { source: writable, slide, root } = writableSlide(source, change.slideNumber, resolve)
    source = writable
    // `shell: 'wrapper'`: the editor saw the slide's only top-level element as a positioned
    // container and placed the element relative to its box (`frame`). The slide must still
    // have exactly one top-level element; otherwise it changed since, so retry.
    const elements = root.children.filter((node: any) => node.type === NodeTypes.ELEMENT)
    if (change.shell === 'wrapper' && elements.length !== 1) throw new VisualSyncError('Slide shell changed; retry insertion', 409)
    const shell = change.shell === 'wrapper' ? elements[0] : undefined
    const identity = change.identity ?? randomUUID()
    if (typeof identity !== 'string' || !/^[a-f0-9-]{36}$/i.test(identity)) throw new VisualSyncError('Invalid element identity')
    let { x, y, width, height } = change
    if (shell) {
      const frame = change.frame
      if (!frame || ![frame.left, frame.top, frame.width, frame.height].every(Number.isFinite)
        || frame.width <= 0 || frame.height <= 0) throw new VisualSyncError('Frame shell geometry is unavailable', 409)
      x = (x - frame.left) / frame.width * 100
      y = (y - frame.top) / frame.height * 100
      width = width / frame.width * 100
      height = height / frame.height * 100
    }
    const round = (value: number) => Math.round(value * 100) / 100
    ;[x, y, width, height] = [x, y, width, height].map(round)
    const style = `position:absolute;left:${x}%;top:${y}%;width:${width}%;height:${height}%;transform:translate(-50%,-50%)`
    for (const candidate of parseSync(source, 'slides.md').slides) {
      const root = parseTemplate(candidate.content, { comments: true })
      const visit = (node: any): boolean => (node.type === NodeTypes.ELEMENT && attr(node, 'data-visual-id') === identity)
        || (node.children ?? []).some(visit)
      if (visit(root)) throw new VisualSyncError('Duplicate element identity', 409)
    }
    const contentStart = sourceContentStart(source, slide)
    let localInsertAt = slide.content.length
    let prefix = slide.content.trim() ? '\n\n' : ''
    if (shell) {
      const closingStart = shell.loc.end.offset - shell.tag.length - 3
      if (closingStart < shell.loc.start.offset || slide.content.slice(closingStart, shell.loc.end.offset).toLowerCase() !== `</${shell.tag.toLowerCase()}>`)
        throw new VisualSyncError('Slide shell closing tag is ambiguous', 409)
      // Insert before the existing closing-tag line, leaving its whitespace
      // untouched. Each element then owns only its preceding newline, so
      // siblings can be removed in either order without changing the source.
      const lineStart = slide.content.lastIndexOf('\n', closingStart - 1)
      localInsertAt = lineStart >= 0 && /^[ \t]*$/.test(slide.content.slice(lineStart + 1, closingStart))
        ? lineStart : closingStart
      const inside = slide.content.slice(shell.loc.start.offset, localInsertAt)
      prefix = inside.trim() && !inside.endsWith('\n') ? '\n' : ''
    }
    const insertAt = contentStart + localInsertAt
    // Keep the source's original closing tag and trailing whitespace intact.
    const suffix = ''
    const sourceWidth = kind.textBox ? ` data-visual-width-source="${width}%"` : ''
    const attributes = `data-visual-inserted="${change.element}" data-visual-id="${identity}" data-visual-gap-before="${prefix.length}" data-visual-gap-after="0"${sourceWidth}`
    const markup = kind.markup(change, attributes, style)
    return patch(source, [{ start: insertAt, end: insertAt, text: prefix + markup + suffix }])
  }
  if (change.action === 'insert') {
    if (!change.source || !['html', 'markdown'].includes(change.source.kind) || !tagValid(change.source.tag)) throw new VisualSyncError('Invalid source path')
    let raw: string, sourceTag = change.source.tag
    let target: any
    if (change.source.kind === 'html') {
      if (!validPath(change.source.path)) throw new VisualSyncError('Invalid source path')
      const { slide: sourceSlide, root: sourceRoot } = slideInfo(source, change.source.slideNumber, resolve)
      target = element(sourceRoot, change.source.path)
      if (target.tag.toLowerCase() !== change.source.tag || hash(markup(sourceSlide, target)) !== change.source.hash)
        throw new VisualSyncError('Clipboard source changed or no longer matches', 409)
      raw = markup(sourceSlide, target)
    }
    else {
      if (change.source.path.length || !change.source.span || !Number.isInteger(change.source.span.start) || !Number.isInteger(change.source.span.end)
        || change.source.span.start < 0 || change.source.span.end <= change.source.span.start
        || change.source.tag !== 'p' && !/^h[1-6]$/.test(change.source.tag)) throw new VisualSyncError('Invalid Markdown receipt')
      const verified = markdownReceipt(source, change.source.slideNumber, change.source.span, resolve)
      if (verified.hash !== change.source.hash || verified.tag !== change.source.tag) throw new VisualSyncError('Clipboard source changed or no longer matches', 409)
      sourceTag = verified.tag
      raw = `<${sourceTag}>${verified.text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')}</${sourceTag}>`
      target = { tag: sourceTag, props: [], children: [], loc: { start: { offset: 0 }, end: { offset: raw.length } } }
    }
    const { source: writable, slide: destination, root } = writableSlide(source, change.slideNumber, resolve)
    if (!validPath(change.parentPath) || !Number.isInteger(change.index) || change.index < 0) throw new VisualSyncError('Invalid insertion path')
    const parent = change.parentPath.length ? element(root, change.parentPath) : { children: root.children, loc: { start: { offset: 0 }, end: { offset: destination.content.length } } }
    const children = parent.children.filter((n: any) => n.type === NodeTypes.ELEMENT)
    const topLevel = !change.parentPath.length
      ? [...children.map((node: any) => ({ offset: node.loc.start.offset, node })), ...markdownBlocks(destination).filter(block => !block.nested).map(block => ({ offset: block.start, block }))]
        .sort((a, b) => a.offset - b.offset)
      : children.map((node: any) => ({ offset: node.loc.start.offset, node }))
    // The client gives an HTML-sibling index for a same-slide root duplicate.
    // Account for preceding Markdown blocks before finding its insertion point.
    let insertionIndex = change.index
    if (!change.parentPath.length && change.source.kind === 'html'
      && change.source.slideNumber === change.slideNumber && change.source.path.length === 1
      && change.index === change.source.path[0] + 1) {
      const sourceIndex = topLevel.findIndex((entry: { offset: number; node?: any }) => entry.node
        && entry.node.loc.start.offset === target.loc.start.offset)
      if (sourceIndex < 0) throw new VisualSyncError('Source block no longer exists', 409)
      insertionIndex = sourceIndex + 1
    }
    if (insertionIndex > topLevel.length) throw new VisualSyncError('Insertion path no longer exists', 409)
    const hasAuthoredId = (node: any): boolean => node.props?.some((p: any) => p.type === NodeTypes.ATTRIBUTE && p.name === 'id') || node.children?.some((child: any) => child.type === NodeTypes.ELEMENT && hasAuthoredId(child))
    if (hasAuthoredId(target)) throw new VisualSyncError('Elements with authored IDs cannot be copied safely')
    const nestedVisualId = (node: any): boolean => (node.children ?? []).some((child: any) => child.type === NodeTypes.ELEMENT
      && (attr(child, 'data-visual-id') !== undefined || nestedVisualId(child)))
    if (nestedVisualId(target)) throw new VisualSyncError('Groups containing copied components cannot be copied safely')
    const identity = change.identity ?? randomUUID()
    if (!/^[a-f0-9-]{36}$/i.test(identity)) throw new VisualSyncError('Invalid clone identity', 409)
    if (change.source.kind === 'html') for (const prop of target.props.filter((p: any) => p.type === NodeTypes.ATTRIBUTE
      && ['data-visual-id', 'data-visual-gap-before', 'data-visual-gap-after'].includes(p.name))
      .sort((a: any, b: any) => b.loc.start.offset - a.loc.start.offset)) {
      const start = prop.loc.start.offset - target.loc.start.offset
      const end = prop.loc.end.offset - target.loc.start.offset
      raw = raw.slice(0, start - (raw[start - 1] === ' ' ? 1 : 0)) + raw.slice(end)
    }
    // A copy of an element from the + menu would sit exactly on its original.
    if (insertedKind(attr(target, 'data-visual-inserted')))
      raw = raw.replace(/^(<[^>]*?\sstyle=")([^"]*)/, (_: string, head: string, style: string) => head + style.replace(
        /(^|;)(\s*(?:left|top)\s*:\s*)(\d+(?:\.\d+)?)%/g, (_: string, edge: string, name: string, value: string) => `${edge}${name}${Math.min(100, Number(value) + 3)}%`))
    // A copied poll or quiz is a new question: its answers must not land with the original's.
    raw = freshAudienceId(raw)
    const opening = raw.match(/^<[\w:-]+/)?.[0]
    if (!opening) throw new VisualSyncError('Source is not a cloneable source block', 409)
    const markedClone = `${opening} data-visual-id="${identity}"${raw.slice(opening.length)}`
    // Markdown wraps top-level inline tags (notably <img>) in a rendered <p>.
    // A source-backed block wrapper keeps DOM and source element paths aligned.
    const blockTag = /^(?:div|section|article|h[1-6]|p|ul|ol|table|figure|blockquote|pre|main|header|footer)$/i.test(target.tag)
    const clone = !change.parentPath.length && !blockTag
      ? `<div data-visual-id="${identity}">${raw}</div>`
      : markedClone
    const existing: { slide: any; node: any }[] = []
    for (const candidateSlide of parseSync(source, 'slides.md').slides) {
      const candidateRoot = parseTemplate(candidateSlide.content, { comments: true })
      const visit = (node: any) => {
        if (node.type === NodeTypes.ELEMENT && attr(node, 'data-visual-id') === identity) existing.push({ slide: candidateSlide, node })
        for (const child of node.children ?? []) visit(child)
      }
      visit(candidateRoot)
    }
    if (existing.length) throw new VisualSyncError('Duplicate clone identity', 409)
    const insertAt = !change.parentPath.length && insertionIndex === 0 ? 0
      : topLevel[insertionIndex]?.offset ?? (change.parentPath.length
        ? destination.content.lastIndexOf('</', parent.loc.end.offset)
        : destination.content.length)
    if (insertAt < 0) throw new VisualSyncError('Parent closing tag not found', 409)
    const absolute = sourceContentStart(writable, destination) + insertAt
    let prefix = ''
    let suffix = ''
    if (!change.parentPath.length) {
      const before = destination.content.slice(0, insertAt)
      const after = destination.content.slice(insertAt)
      if (before.trimEnd() && (!before.trimEnd().endsWith('>')
        || /<(?:img|span|strong|em|i|b|a|br)\b[^>]*\/?>(?:\s*)$/i.test(before))) {
        const trailing = before.match(/\n*$/)?.[0].length ?? 0
        prefix = '\n'.repeat(Math.max(0, 2 - trailing))
      }
      if (after.trimStart() && !after.trimStart().startsWith('<')) {
        const leading = after.match(/^\n*/)?.[0].length ?? 0
        suffix = '\n'.repeat(Math.max(0, 2 - leading))
      }
    }
    const markedGap = prefix || suffix
      ? clone.replace(/^<[\w:-]+ data-visual-id="[^"]+"/, opening => `${opening} data-visual-gap-before="${prefix.length}" data-visual-gap-after="${suffix.length}"`)
      : clone
    return patch(writable, [{ start: absolute, end: absolute, text: prefix + markedGap + suffix }])
  }
  const { slide, root } = slideInfo(source, change.slideNumber, resolve)
  if (change.action === 'delete') {
    inspectDeletionSource(source, change, resolve)
    const node = element(root, change.path)
    const range = deletionRange(slide, node)
    const contentStart = sourceContentStart(source, slide)
    return patch(source, [{ start: contentStart + range.start, end: contentStart + range.end, text: '' }])
  }
  if (!validPath(change.path) || !tagValid(change.tag)) throw new VisualSyncError('Invalid removal path')
  const node = element(root, change.path)
  if (node.tag.toLowerCase() !== change.tag || attr(node, 'data-visual-id') !== change.identity || hash(markup(slide, node)) !== change.hash)
    throw new VisualSyncError('Clone changed or no longer matches', 409)
  const gapBefore = Number(attr(node, 'data-visual-gap-before') ?? 0)
  const gapAfter = Number(attr(node, 'data-visual-gap-after') ?? 0)
  if (![gapBefore, gapAfter].every(n => Number.isInteger(n) && n >= 0 && n <= 2)
    || slide.content.slice(node.loc.start.offset - gapBefore, node.loc.start.offset) !== '\n'.repeat(gapBefore)
    || slide.content.slice(node.loc.end.offset, node.loc.end.offset + gapAfter) !== '\n'.repeat(gapAfter))
    throw new VisualSyncError('Clone separator changed', 409)
  const contentStart = sourceContentStart(source, slide)
  return patch(source, [{ start: contentStart + node.loc.start.offset - gapBefore,
    end: contentStart + node.loc.end.offset + gapAfter, text: '' }])
}
