import { createHash, randomUUID } from 'node:crypto'
import { parse as parseTemplate, NodeTypes } from '@vue/compiler-dom'
import { parseSync } from '@slidev/parser'
import { type SlideResolver, VisualSyncError, visibleSlide } from './visual-sync.ts'

export type ElementPath = number[]
export type MarkdownSpan = { start: number; end: number }
export type StructureReceipt = { kind: 'html'; slideNumber: number; path: ElementPath; tag: string; hash: string; className: string; text: string }
  | { kind: 'markdown'; slideNumber: number; path: []; tag: string; hash: string; className: ''; text: string; line: number; span: MarkdownSpan }
export type DeletionReceipt =
  | { token: string; slideNumber: number; kind: 'html'; markup: string; before: string; after: string }
  | { token: string; slideNumber: number; kind: 'overlay'; item: Record<string, unknown>; index: number; previousId?: string; nextId?: string }
export type DeleteHtmlChange = { action: 'delete'; slideNumber: number; path: ElementPath; tag: string; hash: string }
export type DeleteOverlayChange = { action: 'delete'; slideNumber: number; id: string }
export type StructureChange =
  | { action: 'author'; slideNumber: number; identity?: string; element: 'text' | 'image'; text?: string; url?: string; alt?: string; x: number; y: number; width: number; height: number; shell?: 'slide-shell' | 'frame-shell' | null; frame?: { left: number; top: number; width: number; height: number } }
  | { action: 'insert'; slideNumber: number; source: StructureReceipt; parentPath: ElementPath; index: number; identity?: string }
  | { action: 'remove'; slideNumber: number; identity: string; path: ElementPath; tag: string; hash: string }
  | DeleteHtmlChange | DeleteOverlayChange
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

export function inspectDeletionSource(source: string, change: DeleteHtmlChange, resolve: SlideResolver = visibleSlide): Omit<Extract<DeletionReceipt, { kind: 'html' }>, 'token'> {
  if (!validPath(change.path) || !change.path.length || !tagValid(change.tag)) throw new VisualSyncError('Invalid deletion path')
  const { slide, root } = slideInfo(source, change.slideNumber, resolve)
  const node = element(root, change.path), raw = markup(slide, node), tag = node.tag.toLowerCase()
  const textChild = (child: any) => child.type === NodeTypes.TEXT || child.type === NodeTypes.ELEMENT
    && child.tag === 'br' && child.props.some((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-line-break')
  const leaf = tag === 'img' ? node.children.length === 0 : node.children.every(textChild)
  const imageChildren = node.children.filter((child: any) => child.type === NodeTypes.ELEMENT)
  const insertedImage = tag === 'div' && attr(node, 'data-visual-inserted') !== undefined
    && attr(node, 'data-visual-id') !== undefined && imageChildren.length === 1
    && imageChildren[0].tag === 'img' && imageChildren[0].children.length === 0
    && node.children.every((child: any) => child === imageChildren[0] || child.type === NodeTypes.TEXT && !child.content.trim())
  if ((!leaf && !insertedImage) || !['img', 'div', 'p', 'span', 'strong', 'em', 'b', 'i', 'small', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)
    || tag === 'div' && !insertedImage && !node.children.some((child: any) => child.type === NodeTypes.TEXT && child.content.trim())
    || node.props.some((prop: any) => prop.name === 'contenteditable'))
    throw new VisualSyncError('Only source-backed leaf text and image elements can be deleted')
  if (tag !== change.tag || hash(raw) !== change.hash) throw new VisualSyncError('Deletion target changed', 409)
  const range = deletionRange(slide, node)
  return { kind: 'html', slideNumber: change.slideNumber, markup: slide.content.slice(range.start, range.end),
    before: slide.content.slice(Math.max(0, range.start - 48), range.start),
    after: slide.content.slice(range.end, range.end + 48) }
}
function overlaySlide(source: string, slideNumber: number, resolve: SlideResolver) {
  if (!Number.isInteger(slideNumber) || slideNumber < 1) throw new VisualSyncError('Invalid slide number')
  const parsed = parseSync(source, 'slides.md')
  const slide = resolve(parsed.slides, slideNumber)
  if (!slide?.frontmatterDoc) throw new VisualSyncError('Overlay slide no longer exists', 409)
  const items = slide.frontmatter.slideElements
  if (!Array.isArray(items)) throw new VisualSyncError('No slide elements on this slide', 409)
  return { slide, items: items as Array<Record<string, unknown>> }
}
function replaceOverlayItems(source: string, slide: any, items: Array<Record<string, unknown>>) {
  const frontmatter = slide.raw.match(/^---[^\n]*\n[\s\S]*?\n---/)
  if (!frontmatter) throw new VisualSyncError('Overlay frontmatter not found')
  const doc = slide.frontmatterDoc.clone()
  doc.set('slideElements', items)
  const start = source.split('\n').slice(0, slide.start).reduce((n, line) => n + line.length + 1, 0)
  return patch(source, [{ start, end: start + frontmatter[0].length, text: `---\n${doc.toString().trimEnd()}\n---` }])
}
export function inspectOverlayDeletion(source: string, change: DeleteOverlayChange, resolve: SlideResolver = visibleSlide): Omit<Extract<DeletionReceipt, { kind: 'overlay' }>, 'token'> {
  if (typeof change.id !== 'string' || !/^[\w-]{1,128}$/.test(change.id)) throw new VisualSyncError('Invalid overlay ID')
  const { items } = overlaySlide(source, change.slideNumber, resolve)
  const index = items.findIndex(item => item.id === change.id && (item.type === 'text' || item.type === 'image'))
  if (index < 0 || items.filter(item => item.id === change.id).length !== 1) throw new VisualSyncError('Overlay no longer exists', 409)
  return { kind: 'overlay', slideNumber: change.slideNumber, item: { ...items[index] }, index,
    previousId: items[index - 1]?.id as string | undefined, nextId: items[index + 1]?.id as string | undefined }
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
function layout(slide: any, parsed: any) { return slide.frontmatter.layout ?? parsed.slides[0]?.frontmatter.defaults?.layout ?? 'default' }
function sourceContentStart(source: string, slide: any): number {
  const contentOffset = slide.content
    ? slide.raw.indexOf(slide.content)
    : (slide.raw.match(/^---[^\n]*\n[\s\S]*?\n---\n?/)?.[0].length ?? -1)
  if (contentOffset < 0) throw new VisualSyncError('Slide content not found')
  const lines = source.split('\n')
  if (!Number.isInteger(slide.start) || slide.start < 0 || slide.start >= lines.length)
    throw new VisualSyncError('Slide source location is ambiguous', 409)
  let offset = 0
  for (let i = 0; i < slide.start; i++) offset += lines[i].length + 1
  return offset + contentOffset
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
  if (layout(slide, parsed) !== 'default' || !allowEmpty && !slide.content) throw new VisualSyncError('Structure edits are supported only on default-layout content slides')
  return { parsed, slide, root: parseTemplate(slide.content, { comments: true }) }
}

export type RenderedHint = { tag?: string; className?: string; text?: string; identity?: string; occurrence?: number; candidateCount?: number }
const decodeEntities = (value: string) => value.replace(/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (entity, code) => {
  if (code[0] === '#') return String.fromCodePoint(code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10))
  return ({ amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" } as Record<string, string>)[code.toLowerCase()] ?? entity
})
const plainText = (current: any): string => (current.children ?? []).map((child: any) =>
  child.type === NodeTypes.TEXT ? child.content : child.type === NodeTypes.ELEMENT ? plainText(child) : '').join('').replace(/\s+/g, ' ').trim()
function markdownBlocks(slide: any) {
  const lines = slide.content.split('\n'), blocks: { start: number; end: number; tag: string; text: string; raw: string }[] = []
  // Vue source spans distinguish authored HTML from Markdown lines inside a
  // multiline HTML container. Those lines are not top-level Markdown blocks.
  const htmlRanges = parseTemplate(slide.content, { comments: true }).children
    .filter((node: any) => node.type === NodeTypes.ELEMENT)
    .map((node: any) => ({ start: node.loc.start.offset, end: node.loc.end.offset }))
  let offset = 0, fence = false
  for (let i = 0; i < lines.length;) {
    const line = lines[i]
    const intersectsHTML = htmlRanges.some(({ start, end }: { start: number; end: number }) => start < offset + line.length && end > offset)
    if (intersectsHTML) { offset += line.length + 1; i++; continue }
    if (/^\s*(```|~~~)/.test(line)) { fence = !fence; offset += line.length + 1; i++; continue }
    if (fence || !line.trim() || /^\s*</.test(line)) { offset += line.length + 1; i++; continue }
    const heading = line.match(/^\s{0,3}(#{1,6})\s+(.+?)\s*#*\s*$/)
    if (heading) {
      const start = offset, raw = line, tag = `h${heading[1].length}`
      blocks.push({ start, end: start + raw.length, tag, text: heading[2].trim(), raw })
      offset += line.length + 1; i++; continue
    }
    if (/^\s*(?:[-*+]\s|\d+\.\s|>|\|)/.test(line) || /^\s*---+\s*$/.test(line)) { offset += line.length + 1; i++; continue }
    const start = offset, parts = [line]; offset += line.length + 1; i++
    while (i < lines.length && lines[i].trim() && !/^\s*</.test(lines[i]) && !/^\s*(?:#{1,6}\s|[-*+]\s|\d+\.\s|>|\|)/.test(lines[i]) && !/^\s*(```|~~~)/.test(lines[i])) {
      parts.push(lines[i]); offset += lines[i].length + 1; i++
    }
    const raw = parts.join('\n')
    blocks.push({ start, end: start + raw.length, tag: 'p', text: raw.replace(/\s+/g, ' ').trim(), raw })
  }
  return blocks
}
function markdownReceipt(source: string, slideNumber: number, span?: MarkdownSpan, resolve: SlideResolver = visibleSlide): StructureReceipt {
  const { slide } = slideInfo(source, slideNumber, resolve)
  const candidates = markdownBlocks(slide).filter(block => !span || block.start === span.start && block.end === span.end)
  if (candidates.length !== 1) throw new VisualSyncError(candidates.length ? 'Markdown source is ambiguous' : 'Markdown source no longer exists', 409)
  const block = candidates[0]
  return { kind: 'markdown', slideNumber, path: [], tag: block.tag, hash: hash(block.raw), className: '', text: decodeEntities(block.text), line: slide.start + slide.content.slice(0, block.start).split('\n').length + 1, span: { start: block.start, end: block.end } }
}

/** Returns a verified clipboard receipt. Hints recover unique raw HTML nodes after DOM/source path drift. */
export function inspectStructureSource(source: string, slideNumber: number, path: ElementPath, hint?: RenderedHint, resolve: SlideResolver = visibleSlide) {
  if (!validPath(path)) throw new VisualSyncError('Invalid source path')
  const { slide, root } = slideInfo(source, slideNumber, resolve)
  if (!path.length && hint?.text !== undefined) {
    const candidates = markdownBlocks(slide).filter(block => decodeEntities(block.text) === hint.text!.replace(/\s+/g, ' ').trim()
      && (!hint.tag || hint.tag.toLowerCase() === block.tag))
    if (candidates.length !== 1) throw new VisualSyncError(candidates.length ? 'Markdown source is ambiguous' : 'Rendered source no longer matches', 409)
    const block = candidates[0]
    return { kind: 'markdown' as const, slideNumber, path: [] as [], tag: block.tag, hash: hash(block.raw), className: '', text: decodeEntities(block.text), line: slide.start + slide.content.slice(0, block.start).split('\n').length + 1, span: { start: block.start, end: block.end } }
  }
  let node: any
  try { node = element(root, path) } catch { /* Resolve below by rendered hints. */ }
  const matches = (candidate: any) => (!hint?.tag || candidate.tag.toLowerCase() === hint.tag.toLowerCase())
    && (hint?.className === undefined || (attr(candidate, 'class') ?? '') === hint.className)
    && (hint?.text === undefined || plainText(candidate) === hint.text.replace(/\s+/g, ' ').trim())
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
      const markdown = markdownBlocks(slide).filter(block => decodeEntities(block.text) === hint.text!.replace(/\s+/g, ' ').trim()
        && (!hint.tag || hint.tag.toLowerCase() === block.tag))
      if (markdown.length === 1) {
        const block = markdown[0]
        return { kind: 'markdown' as const, slideNumber, path: [] as [], tag: block.tag, hash: hash(block.raw), className: '', text: decodeEntities(block.text), line: slide.start + slide.content.slice(0, block.start).split('\n').length + 1, span: { start: block.start, end: block.end } }
      }
      if (markdown.length > 1) throw new VisualSyncError('Markdown source is ambiguous', 409)
    }
    if (hint.occurrence !== undefined && hint.candidateCount !== undefined) {
      const markdown = hint.text === undefined ? [] : markdownBlocks(slide).filter(block =>
        decodeEntities(block.text) === hint.text!.replace(/\s+/g, ' ').trim()
        && (!hint.tag || block.tag === hint.tag.toLowerCase()) && (!hint.className || !hint.className.trim()))
      const candidates = [
        ...found.map(candidate => ({ ...candidate, order: candidate.node.loc.start.offset, kind: 'html' as const })),
        ...markdown.map(block => ({ block, order: block.start, kind: 'markdown' as const })),
      ].sort((a, b) => a.order - b.order)
      if (candidates.length !== hint.candidateCount || hint.occurrence < 0 || hint.occurrence >= candidates.length)
        throw new VisualSyncError('Rendered source candidate count changed', 409)
      const selected = candidates[hint.occurrence]
      if (selected.kind === 'markdown') {
        const block = selected.block
        return { kind: 'markdown' as const, slideNumber, path: [] as [], tag: block.tag, hash: hash(block.raw), className: '', text: decodeEntities(block.text), line: slide.start + slide.content.slice(0, block.start).split('\n').length + 1, span: { start: block.start, end: block.end } }
      }
      node = selected.node; path = selected.path
    } else {
      if (found.length !== 1) throw new VisualSyncError(found.length ? 'Rendered source match is ambiguous' : 'Rendered source no longer matches', 409)
      node = found[0].node; path = found[0].path
    }
  }
  if (!node) throw new VisualSyncError('Element path no longer exists', 409)
  return { kind: 'html' as const, slideNumber, path, tag: node.tag.toLowerCase(), hash: hash(markup(slide, node)),
    className: attr(node, 'class') ?? '', text: plainText(node) }
}

/** Applies source-derived clone/remove operations. Client markup is never accepted. */
export function applyStructureChange(source: string, change: StructureChange, resolve: SlideResolver = visibleSlide, trusted?: DeletionReceipt): string {
  if (!change || !['insert', 'remove', 'delete', 'restore', 'author'].includes(change.action)) throw new VisualSyncError('Invalid structure action')
  if (change.action === 'restore') {
    if (!trusted || trusted.token !== change.token || trusted.slideNumber !== change.slideNumber)
      throw new VisualSyncError('Invalid deletion receipt', 409)
    if (trusted.kind === 'overlay') {
      const { slide, items } = overlaySlide(source, change.slideNumber, resolve)
      if (items.some(item => item.id === trusted.item.id) || trusted.index > items.length
        || items[trusted.index - 1]?.id !== trusted.previousId || items[trusted.index]?.id !== trusted.nextId)
        throw new VisualSyncError('Overlay restore target changed', 409)
      return replaceOverlayItems(source, slide, [...items.slice(0, trusted.index), trusted.item, ...items.slice(trusted.index)])
    }
    const { slide } = slideInfo(source, change.slideNumber, resolve, true)
    const contentStart = sourceContentStart(source, slide)
    const candidates: number[] = []
    for (let at = 0; at <= slide.content.length; at++)
      if (slide.content.slice(0, at).endsWith(trusted.before) && slide.content.startsWith(trusted.after, at)) candidates.push(at)
    if (candidates.length !== 1) throw new VisualSyncError('Deletion restore target changed or is ambiguous', 409)
    const insertion = candidates[0]
    return patch(source, [{ start: contentStart + insertion, end: contentStart + insertion, text: trusted.markup }])
  }
  if (change.action === 'author') {
    if (!['text', 'image'].includes(change.element)
      || ![change.x, change.y, change.width, change.height].every(Number.isFinite)
      || change.x < 0 || change.x > 100 || change.y < 0 || change.y > 100
      || change.width <= 0 || change.width > 100 || change.height <= 0 || change.height > 100)
      throw new VisualSyncError('Invalid element placement')
    if (change.element === 'image' && (typeof change.url !== 'string'
      || !/^\/uploads\/[a-f0-9]{32}\.(?:png|jpe?g|gif|webp|svg|avif)$/i.test(change.url)))
      throw new VisualSyncError('Invalid uploaded image URL')
    if (change.element === 'text' && typeof change.text !== 'string') throw new VisualSyncError('Invalid textbox text')
    const { slide, root } = slideInfo(source, change.slideNumber, resolve, true)
    const shells = root.children.filter((node: any) => node.type === NodeTypes.ELEMENT
      && ['slide-shell', 'frame-shell'].some(name => (attr(node, 'class') ?? '').split(/\s+/).includes(name)))
    const selectedShell = shells.length === 1 ? (['slide-shell', 'frame-shell'] as const).find(name => (attr(shells[0], 'class') ?? '').split(/\s+/).includes(name)) : undefined
    const shellName = selectedShell && shells.length === 1 ? selectedShell : null
    if (change.shell !== undefined && change.shell !== shellName) throw new VisualSyncError('Slide shell changed; retry insertion', 409)
    const identity = change.identity ?? randomUUID()
    if (typeof identity !== 'string' || !/^[a-f0-9-]{36}$/i.test(identity)) throw new VisualSyncError('Invalid element identity')
    const escapeAttr = (value: string) => value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    let { x, y, width, height } = change
    if (shellName === 'frame-shell') {
      const frame = change.frame
      if (!frame || ![frame.left, frame.top, frame.width, frame.height].every(Number.isFinite)
        || frame.width <= 0 || frame.height <= 0) throw new VisualSyncError('Frame shell geometry is unavailable', 409)
      x = (x - frame.left) / frame.width * 100
      y = (y - frame.top) / frame.height * 100
      width = width / frame.width * 100
      height = height / frame.height * 100
    }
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
    if (shellName) {
      const shell = shells[0]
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
    const sourceWidth = change.element === 'text' ? ` data-visual-width-source="${width}%"` : ''
    const gap = `data-visual-id="${identity}" data-visual-gap-before="${prefix.length}" data-visual-gap-after="0"${sourceWidth}`
    const markup = change.element === 'text'
      ? `<p class="body-prose" ${gap} style="${style};margin:0">${escapeAttr(change.text!)}</p>`
      // A literal src becomes a Vite module import. Uploaded assets are served
      // directly, so bind the validated path as a Vue string expression.
      : `<div class="slide-element-image" data-visual-inserted="" ${gap} style="${style}"><img :src="'${change.url!}'" alt="${escapeAttr(String(change.alt ?? '').slice(0, 500))}" draggable="false" style="width:100%;height:100%;object-fit:contain;pointer-events:none" /></div>`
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
    const { slide: destination, root } = slideInfo(source, change.slideNumber, resolve)
    if (!validPath(change.parentPath) || !Number.isInteger(change.index) || change.index < 0) throw new VisualSyncError('Invalid insertion path')
    const parent = change.parentPath.length ? element(root, change.parentPath) : { children: root.children, loc: { start: { offset: 0 }, end: { offset: destination.content.length } } }
    const children = parent.children.filter((n: any) => n.type === NodeTypes.ELEMENT)
    const topLevel = !change.parentPath.length
      ? [...children.map((node: any) => ({ offset: node.loc.start.offset, node })), ...markdownBlocks(destination).map(block => ({ offset: block.start, block }))]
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
    const absolute = sourceContentStart(source, destination) + insertAt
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
    return patch(source, [{ start: absolute, end: absolute, text: prefix + markedGap + suffix }])
  }
  if (change.action === 'delete' && 'id' in change) {
    const { slide, items } = overlaySlide(source, change.slideNumber, resolve)
    inspectOverlayDeletion(source, change, resolve)
    return replaceOverlayItems(source, slide, items.filter(item => item.id !== change.id))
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
