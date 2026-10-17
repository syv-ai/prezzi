import { createHash, randomUUID } from 'node:crypto'
import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { parse as parseTemplate, NodeTypes } from '@vue/compiler-dom'
import { parseSync } from '@slidev/parser'
import { applyStructureChange, type StructureChange } from './visual-structure.ts'

export interface VisualChange {
  slideNumber: number
  target: { kind: 'cover'; field: 'title' | 'chip' | 'subtitle' } | { kind: 'html'; path: number[]; tag: string; textNode?: number } | { kind: 'overlay'; id: string }
  textBefore: string
  textAfter: string
  /** Movement in unscaled slide pixels, not a change caused by text reflow. */
  delta: { x: number; y: number }
  /** Absolute scale transition; source markup must match scaleBefore. */
  scale?: { before: number; after: number }
  rotation?: { before: number; after: number }
  /** Independent local-axis scale; omitted for legacy uniform scaling. */
  dimensions?: { before: { x: number; y: number }; after: { x: number; y: number } }
  /** CSS width in pixels, owned by data-visual-width rather than element scale. */
  width?: { before: number; after: number }
}

export class VisualSyncError extends Error {
  readonly status: number
  constructor(message: string, status = 400) { super(message); this.status = status }
}

export function revision(source: string): string {
  return createHash('sha256').update(source).digest('hex')
}

function assertChange(change: VisualChange) {
  if (!Number.isInteger(change.slideNumber) || change.slideNumber < 1 || change.slideNumber > 1000)
    throw new VisualSyncError('Invalid slide number')
  if (typeof change.textBefore !== 'string' || typeof change.textAfter !== 'string' || change.textAfter.length > 4000
    || change.textAfter.includes('\r'))
    throw new VisualSyncError('Invalid plain text')
  if (!change.delta || !Number.isFinite(change.delta.x) || !Number.isFinite(change.delta.y) || Math.abs(change.delta.x) > 1280 || Math.abs(change.delta.y) > 720)
    throw new VisualSyncError('Invalid movement')
  if (change.scale && (!Number.isFinite(change.scale.before) || !Number.isFinite(change.scale.after) || change.scale.before < 0.25 || change.scale.before > 4 || change.scale.after < 0.25 || change.scale.after > 4))
    throw new VisualSyncError('Scale must be between 0.25 and 4')
  if (change.dimensions && (!change.dimensions.before || !change.dimensions.after
    || [change.dimensions.before.x, change.dimensions.before.y, change.dimensions.after.x, change.dimensions.after.y].some(n => !Number.isFinite(n) || n < 0.25 || n > 4)))
    throw new VisualSyncError('Dimensions must be between 0.25 and 4')
  if (change.dimensions && change.scale) throw new VisualSyncError('Cannot resize and scale at the same time')
  if (change.width && (change.dimensions || change.scale)) throw new VisualSyncError('Cannot change text width and scale together')
  if (change.width && (![change.width.before, change.width.after].every(Number.isFinite) || change.width.before <= 0 || change.width.after <= 0 || change.width.after > 1280)) throw new VisualSyncError('Invalid width')
  if (change.rotation && (![change.rotation.before, change.rotation.after].every(Number.isFinite)
    || [change.rotation.before, change.rotation.after].some(n => n < -180 || n > 180)))
    throw new VisualSyncError('Rotation must be finite degrees between -180 and 180')
  if (change.target.kind === 'cover') {
    if (!['title', 'chip', 'subtitle'].includes(change.target.field)) throw new VisualSyncError('Unsupported cover field')
  }
  else if (change.target.kind === 'html') {
    if (!Array.isArray(change.target.path) || !change.target.path.length || change.target.path.length > 20 || change.target.path.some(n => !Number.isInteger(n) || n < 0 || n > 100) || !/^[a-z][a-z0-9-]*$/.test(change.target.tag) || (change.target.textNode !== undefined && (!Number.isInteger(change.target.textNode) || change.target.textNode < 0 || change.target.textNode > 20)))
      throw new VisualSyncError('Invalid HTML path')
  }
  else if (change.target.kind === 'overlay') {
    if (typeof change.target.id !== 'string' || !/^[\w-]{1,128}$/.test(change.target.id)) throw new VisualSyncError('Invalid overlay ID')
  }
  else throw new VisualSyncError('Unsupported target')
}

type Patch = { start: number; end: number; text: string }
function applyPatches(source: string, patches: Patch[]): string {
  patches.sort((a, b) => b.start - a.start)
  let last = source.length + 1
  for (const patch of patches) {
    if (patch.start < 0 || patch.end < patch.start || patch.end > last) throw new VisualSyncError('Overlapping or invalid source edits')
    source = source.slice(0, patch.start) + patch.text + source.slice(patch.end)
    last = patch.start
  }
  return source
}

const escapeHTML = (value: string) => value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const offsetRe = /(?:^|;)\s*translate\s*:\s*(-?\d+(?:\.\d+)?)px\s+(-?\d+(?:\.\d+)?)px\s*(?=;|$)/i
function rounded(n: number): number { return Math.round(n * 100) / 100 }

function openingTagInsertion(content: string, start: number): number {
  if (content[start] !== '<') throw new VisualSyncError('Unsupported HTML opening tag')
  let quote: string | undefined
  for (let i = start + 1; i < content.length; i++) {
    const char = content[i]
    if (quote) {
      if (char === quote) quote = undefined
    }
    else if (char === '"' || char === "'") quote = char
    else if (char === '>') {
      let before = i - 1
      while (before > start && /\s/.test(content[before])) before--
      if (content[before] === '/') {
        while (before > start && /\s/.test(content[before - 1])) before--
        return before
      }
      return i
    }
  }
  throw new VisualSyncError('Unterminated HTML opening tag')
}

function editHTML(content: string, changes: VisualChange[]): string {
  const root = parseTemplate(content, { comments: true })
  const patches: Patch[] = []
  const touched = new Set<string>()
  for (const change of changes) {
    if (change.target.kind !== 'html') throw new VisualSyncError('Only raw HTML is editable on this layout')
    const key = change.target.path.join('.')
    if (touched.has(key)) throw new VisualSyncError('Duplicate element in sync batch')
    touched.add(key)
    let children: any[] = root.children
    let node: any
    for (const index of change.target.path) {
      node = children.filter(child => child.type === NodeTypes.ELEMENT)[index]
      if (!node) throw new VisualSyncError('Element no longer exists', 409)
      children = node.children
    }
    if (node.tag.toLowerCase() !== change.target.tag) throw new VisualSyncError('Element changed', 409)
    const isSavedBreak = (child: any) => child.type === NodeTypes.ELEMENT && child.tag === 'br'
      && child.props.some((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-line-break')
    const editableNodes: any[] = []
    for (const child of node.children) {
      if (child.type !== NodeTypes.TEXT && !isSavedBreak(child)) break
      editableNodes.push(child)
    }
    if (change.textAfter !== change.textBefore) {
      const multilineMarker = node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-multiline')
      if (change.textAfter.includes('\n') && !multilineMarker) {
        const insertion = openingTagInsertion(content, node.loc.start.offset)
        patches.push({ start: insertion, end: insertion, text: ' data-visual-multiline=""' })
      } else if (!change.textAfter.includes('\n') && multilineMarker) {
        const start = multilineMarker.loc.start.offset
        patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: multilineMarker.loc.end.offset, text: '' })
      }
      // Vue condenses literal HTML newlines, so use authored <br> nodes for display/export.
      const currentText = editableNodes.map(child => isSavedBreak(child) ? '\n' : child.content).join('')
      const plainElement = change.target.textNode === undefined && editableNodes.length === node.children.length
      const mixedHeading = change.target.textNode === 0 && (editableNodes.length > 0 || change.textBefore === '')
      if ((!plainElement && !mixedHeading) || currentText !== change.textBefore)
        throw new VisualSyncError('Text no longer matches a plain-text element', 409)
      const start = editableNodes[0]?.loc.start.offset ?? openingTagInsertion(content, node.loc.start.offset) + 1
      const end = editableNodes.at(-1)?.loc.end.offset ?? start
      if (!editableNodes.length && (content[start - 1] !== '>' || !new RegExp(`</${node.tag}\\s*>$`, 'i').test(node.loc.source)))
        throw new VisualSyncError('This element cannot contain editable text')
      patches.push({ start, end, text: change.textAfter.split('\n').map(escapeHTML).join('<br data-visual-line-break>') })
    }
    const scaling = change.scale && change.scale.after !== change.scale.before
    const dimensioning = change.dimensions && (change.dimensions.after.x !== change.dimensions.before.x || change.dimensions.after.y !== change.dimensions.before.y)
    const moving = change.delta.x !== 0 || change.delta.y !== 0
    const rotating = change.rotation && change.rotation.after !== change.rotation.before
    const widthChange = change.width && change.width.after !== change.width.before
    if (scaling || dimensioning || moving || rotating || widthChange) {
      const insertion = openingTagInsertion(content, node.loc.start.offset)
      const styleProp = node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'style')
      const scaleMarker = node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-scale')
      const offsetMarker = node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-offset')
      const rotateMarker = node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-rotate')
      const widthMarker = node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === 'data-visual-width')
      let style: string = String(styleProp?.value?.content ?? '')
      const appendStyle = (declaration: string) => style = style.trim() ? `${style.trim().replace(/;?$/, ';')} ${declaration}` : declaration
      if (dimensioning) {
        const current = style.match(/(?:^|;)\s*scale\s*:\s*([\d.]+)(?:\s+([\d.]+))?\s*(?=;|$)/i)
        if (current && !scaleMarker) throw new VisualSyncError('Existing scale belongs to this slide, not the visual editor')
        const x = Number(current?.[1] ?? 1), y = Number(current?.[2] ?? current?.[1] ?? 1)
        if (Math.abs(x - change.dimensions!.before.x) > 0.001 || Math.abs(y - change.dimensions!.before.y) > 0.001) throw new VisualSyncError('Dimensions no longer match', 409)
        const next = change.dimensions!.after
        if (next.x === 1 && next.y === 1 && scaleMarker) {
          style = style.replace(/(^|;)\s*scale\s*:\s*[\d.]+(?:\s+[\d.]+)?\s*(;|$)/i, (_: string, before: string, after: string) => before && after ? ';' : '').trim()
          const start = scaleMarker.loc.start.offset
          patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: scaleMarker.loc.end.offset, text: '' })
        } else {
          const value = `${rounded(next.x)} ${rounded(next.y)}`
          if (current) style = style.replace(/((?:^|;)\s*scale\s*:\s*)[\d.]+(?:\s+[\d.]+)?/i, `$1${value}`)
          else { appendStyle(`scale: ${value}`); if (!scaleMarker) patches.push({ start: insertion, end: insertion, text: ' data-visual-scale=""' }) }
        }
      } else if (scaling) {
        const current = style.match(/(?:^|;)\s*scale\s*:\s*([\d.]+)\s*(?=;|$)/i)
        if (current && !scaleMarker) throw new VisualSyncError('Existing scale belongs to this slide, not the visual editor')
        if (Math.abs(Number(current?.[1] ?? 1) - change.scale!.before) > 0.001)
          throw new VisualSyncError('Scale no longer matches', 409)
        if (change.scale!.after === 1 && scaleMarker) {
          style = style.replace(/(^|;)\s*scale\s*:\s*[\d.]+\s*(;|$)/i, (_: string, before: string, after: string) => before && after ? ';' : '').trim()
          const start = scaleMarker.loc.start.offset
          patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: scaleMarker.loc.end.offset, text: '' })
        }
        else if (current) style = style.replace(/((?:^|;)\s*scale\s*:\s*)[\d.]+/i, `$1${rounded(change.scale!.after)}`)
        else {
          appendStyle(`scale: ${rounded(change.scale!.after)}`)
          if (!scaleMarker) patches.push({ start: insertion, end: insertion, text: ' data-visual-scale=""' })
        }
      }
      if (widthChange) {
        if ([...style.matchAll(/(?:^|;)\s*width\s*:/gi)].length > 1)
          throw new VisualSyncError('Multiple inline widths cannot be resized', 409)
        const current = style.match(/(?:^|;)\s*width\s*:\s*([^;]+?)\s*(?=;|$)/i)
        const sourceAttribute = (name: string) => node.props.find((prop: any) => prop.type === NodeTypes.ATTRIBUTE && prop.name === name)
        const sourceWidthMarker = sourceAttribute('data-visual-width-source')
        const sourceWidthAdded = sourceAttribute('data-visual-width-source-added')
        const sourceWidth = String(sourceWidthMarker?.value?.content ?? '')
        const insertedTextbox = node.tag === 'p'
          && /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/i.test(String(sourceAttribute('data-visual-id')?.value?.content ?? ''))
          && sourceAttribute('data-visual-gap-before') && sourceAttribute('data-visual-gap-after')
          && String(sourceAttribute('class')?.value?.content ?? '').split(/\s+/).includes('body-prose')
          && /(?:^|;)\s*position\s*:\s*absolute\s*(?:;|$)/i.test(style)
          && ['left', 'top', 'height'].every(name => new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*\\d+(?:\\.\\d+)?%\\s*(?:;|$)`, 'i').test(style))
          && /(?:^|;)\s*transform\s*:\s*translate\(-50%\s*,\s*-50%\)\s*(?:;|$)/i.test(style)
        if (sourceWidthMarker && !insertedTextbox) throw new VisualSyncError('Textbox width ownership no longer matches', 409)
        const percentWidth = current && /^\d+(?:\.\d+)?%$/i.test(current[1].trim())
        const firstPercentResize = !widthMarker && !!percentWidth && insertedTextbox
          && (!sourceWidthMarker || sourceWidth === current![1].trim())
        if (current && !widthMarker && !firstPercentResize) throw new VisualSyncError('Existing width belongs to this slide, not the visual editor')
        if (current && !firstPercentResize && (!/^-?(?:\d+\.?\d*|\.\d+)px$/i.test(current[1].trim()) || Math.abs(Number.parseFloat(current[1]) - change.width!.before) > 0.01))
          throw new VisualSyncError('Width no longer matches', 409)
        if (change.width!.after <= 0 || !Number.isFinite(change.width!.after)) throw new VisualSyncError('Invalid width')
        if (widthMarker && Math.abs(Number(widthMarker.value?.content) - change.width!.after) < 0.01) {
          if (sourceWidthMarker) {
            if (!/^\d+(?:\.\d+)?%$/.test(sourceWidth)) throw new VisualSyncError('Invalid original textbox width', 409)
            style = style.replace(/((?:^|;)\s*width\s*:\s*)[^;]+/i, `$1${sourceWidth}`)
            if (sourceWidthAdded) {
              for (const marker of [sourceWidthMarker, sourceWidthAdded]) {
                const start = marker.loc.start.offset
                patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: marker.loc.end.offset, text: '' })
              }
            }
          }
          else style = style.replace(/(^|;)\s*width\s*:\s*[^;]+(;|$)/i, (_: string, before: string, after: string) => before && after ? ';' : '').trim()
          const start = widthMarker.loc.start.offset
          patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: widthMarker.loc.end.offset, text: '' })
        } else if (current) {
          style = style.replace(/((?:^|;)\s*width\s*:\s*)[^;]+/i, `$1${rounded(change.width!.after)}px`)
          if (firstPercentResize && !sourceWidthMarker) {
            patches.push({ start: insertion, end: insertion, text: ` data-visual-width-source="${current[1].trim()}"` })
            patches.push({ start: insertion, end: insertion, text: ' data-visual-width-source-added=""' })
          }
          if (firstPercentResize) patches.push({ start: insertion, end: insertion, text: ` data-visual-width="${rounded(change.width!.before)}"` })
        }
        else { appendStyle(`width: ${rounded(change.width!.after)}px`); if (!widthMarker) patches.push({ start: insertion, end: insertion, text: ` data-visual-width="${rounded(change.width!.before)}"` }) }
      }
      if (rotating) {
        const current = style.match(/(?:^|;)\s*rotate\s*:\s*(-?\d+(?:\.\d+)?)deg\s*(?=;|$)/i)
        if (current && !rotateMarker) throw new VisualSyncError('Existing rotate belongs to this slide, not the visual editor')
        const currentDegrees = Number(current?.[1] ?? 0)
        if (Math.abs(currentDegrees - change.rotation!.before) > 0.001) throw new VisualSyncError('Rotation no longer matches', 409)
        if (change.rotation!.after === 0 && rotateMarker) {
          style = style.replace(/(^|;)\s*rotate\s*:\s*-?\d+(?:\.\d+)?deg\s*(;|$)/i, (_: string, before: string, after: string) => before && after ? ';' : '').trim()
          const start = rotateMarker.loc.start.offset
          patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: rotateMarker.loc.end.offset, text: '' })
        }
        else if (current) style = style.replace(/((?:^|;)\s*rotate\s*:\s*)-?\d+(?:\.\d+)?deg/i, `$1${rounded(change.rotation!.after)}deg`)
        else {
          appendStyle(`rotate: ${rounded(change.rotation!.after)}deg`)
          if (!rotateMarker) patches.push({ start: insertion, end: insertion, text: ' data-visual-rotate=""' })
        }
      }
      if (moving) {
        const current = style.match(offsetRe)
        if (current && !offsetMarker) throw new VisualSyncError('Existing translate belongs to this slide, not the visual editor')
        const x = rounded(Number(current?.[1] ?? 0) + change.delta.x)
        const y = rounded(Number(current?.[2] ?? 0) + change.delta.y)
        if (current && x === 0 && y === 0 && offsetMarker) {
          style = style.replace(/(^|;)\s*translate\s*:\s*-?\d+(?:\.\d+)?px\s+-?\d+(?:\.\d+)?px\s*(;|$)/i,
            (_: string, before: string, after: string) => before && after ? ';' : '').trim()
          const start = offsetMarker.loc.start.offset
          patches.push({ start: start - (content[start - 1] === ' ' ? 1 : 0), end: offsetMarker.loc.end.offset, text: '' })
        }
        else if (current) style = style.replace(offsetRe, match => match.replace(/-?\d+(?:\.\d+)?px\s+-?\d+(?:\.\d+)?px/, `${x}px ${y}px`))
        else {
          appendStyle(`translate: ${x}px ${y}px`)
          if (!offsetMarker) patches.push({ start: insertion, end: insertion, text: ' data-visual-offset=""' })
        }
      }
      if (styleProp) {
        const start = styleProp.loc.start.offset
        patches.push({ start: style ? start : start - (content[start - 1] === ' ' ? 1 : 0), end: styleProp.loc.end.offset,
          text: style ? `style="${style.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"` : '' })
      }
      else if (style) patches.unshift({ start: insertion, end: insertion, text: ` style="${style.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}"` })
    }
  }
  return applyPatches(content, patches)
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

/** Pure source transformation: either every change is mapped or nothing is written. */
export function applyVisualChanges(source: string, changes: VisualChange[], filepath = 'slides.md', resolve: SlideResolver = visibleSlide): string {
  if (!Array.isArray(changes) || !changes.length || changes.length > 100) throw new VisualSyncError('Provide 1–100 changes')
  for (const change of changes) assertChange(change)
  changes = changes.filter(change => change.textAfter !== change.textBefore || change.delta.x !== 0 || change.delta.y !== 0 || (change.scale && change.scale.after !== change.scale.before) || (change.dimensions && (change.dimensions.after.x !== change.dimensions.before.x || change.dimensions.after.y !== change.dimensions.before.y)) || (change.rotation && change.rotation.after !== change.rotation.before) || (change.width && change.width.after !== change.width.before))
  if (!changes.length) return source
  const parsed = parseSync(source, filepath)
  const bySlide = new Map<number, VisualChange[]>()
  for (const change of changes) bySlide.set(change.slideNumber, [...(bySlide.get(change.slideNumber) ?? []), change])
  const lines = source.split('\n')
  const offsets = [0]
  for (const line of lines) offsets.push(offsets[offsets.length - 1] + line.length + 1)
  const patches: Patch[] = []
  for (const [slideNo, group] of bySlide) {
    const slide = resolve(parsed.slides, slideNo)
    if (!slide) throw new VisualSyncError('Slide no longer exists', 409)
    let changedRaw: string
    const layout = slide.frontmatter.layout ?? parsed.slides[0]?.frontmatter.defaults?.layout ?? 'default'
    if (group.every(change => change.target.kind === 'cover') && (layout === 'cover-classic' || layout === 'cover')) {
      if (!slide.frontmatterDoc) throw new VisualSyncError('Cover has no frontmatter')
      const doc = slide.frontmatterDoc.clone()
      const positions = { ...(slide.frontmatter.visualPos ?? {}) }
      const rotations = { ...(slide.frontmatter.visualRotate ?? {}) }
      const fields = new Set<string>()
      for (const change of group) {
        const field = (change.target as Extract<VisualChange['target'], { kind: 'cover' }>).field
        if (layout === 'cover' && field === 'chip') throw new VisualSyncError('This cover has no chip')
        if (fields.has(field)) throw new VisualSyncError('Duplicate cover field')
        fields.add(field)
        if (String(slide.frontmatter[field] ?? '') !== change.textBefore) throw new VisualSyncError('Cover text changed', 409)
        if (change.textAfter !== change.textBefore) doc.set(field, change.textAfter)
        if (change.delta.x || change.delta.y) {
          const old = positions[field] ?? { x: 0, y: 0 }
          positions[field] = { x: rounded(old.x + change.delta.x), y: rounded(old.y + change.delta.y) }
        }
        if (change.rotation) {
          const current = Number(rotations[field] ?? 0)
          if (Math.abs(current - change.rotation.before) > 0.001) throw new VisualSyncError('Cover rotation no longer matches', 409)
          if (change.rotation.after === 0) delete rotations[field]
          else rotations[field] = rounded(change.rotation.after)
        }
        if (change.width) {
          const widths = { ...(slide.frontmatter.visualWidth ?? {}) }
          const rawWidth = widths[field]
          const current = typeof rawWidth === 'number' ? rawWidth : Number(rawWidth?.value ?? 0)
          const initial = typeof rawWidth === 'object' ? Number(rawWidth.initial) : change.width.before
          if (current && Math.abs(current - change.width.before) > 0.01) throw new VisualSyncError('Cover width no longer matches', 409)
          if (rawWidth && Math.abs(change.width.after - initial) < 0.01) delete widths[field]
          else if (change.width.after !== change.width.before) widths[field] = { value: rounded(change.width.after), initial: rounded(initial) }
          if (Object.keys(widths).length) doc.set('visualWidth', widths)
          else doc.delete('visualWidth')
        }
        if (change.scale || change.dimensions) {
          const scales = { ...(slide.frontmatter.visualScale ?? {}) }
          const raw = scales[field] ?? 1
          const current = typeof raw === 'number' ? { x: raw, y: raw } : raw
          if (change.dimensions) {
            const { before, after } = change.dimensions
            if (Math.abs(current.x - before.x) > 0.001 || Math.abs(current.y - before.y) > 0.001)
              throw new VisualSyncError('Cover dimensions no longer match', 409)
            if (after.x === 1 && after.y === 1) delete scales[field]
            else scales[field] = after.x === after.y ? after.x : { x: after.x, y: after.y }
          } else if (change.scale) {
            if (Math.abs(current.x - change.scale.before) > 0.001 || Math.abs(current.y - change.scale.before) > 0.001)
              throw new VisualSyncError('Cover scale no longer matches', 409)
            if (change.scale.after === 1) delete scales[field]
            else scales[field] = change.scale.after
          }
          if (Object.keys(scales).length) doc.set('visualScale', scales)
          else doc.delete('visualScale')
        }
      }
      if (Object.keys(positions).length) doc.set('visualPos', positions)
      if (Object.keys(rotations).length) doc.set('visualRotate', rotations)
      else doc.delete('visualRotate')
      const frontmatter = slide.raw.match(/^---[^\n]*\n[\s\S]*?\n---/)
      if (!frontmatter) throw new VisualSyncError('Cover frontmatter not found')
      changedRaw = `---\n${doc.toString().trimEnd()}\n---${slide.raw.slice(frontmatter[0].length)}`
    }
    else if (group.every(change => change.target.kind === 'html') && layout === 'default') {
      if (!slide.content) throw new VisualSyncError('No slide HTML to edit')
      const start = slide.raw.indexOf(slide.content)
      if (start < 0) throw new VisualSyncError('Slide content not found')
      const next = editHTML(slide.content, group)
      changedRaw = slide.raw.slice(0, start) + next + slide.raw.slice(start + slide.content.length)
    }
    else if (group.every(change => change.target.kind === 'overlay')) {
      if (!slide.frontmatterDoc) throw new VisualSyncError('Overlay has no frontmatter')
      const items = (slide.frontmatter.slideElements ?? []) as Array<Record<string, any>>
      const doc = slide.frontmatterDoc.clone()
      const updated = items.map(item => ({ ...item }))
      const ids = new Set<string>()
      for (const change of group) {
        const target = change.target as Extract<VisualChange['target'], { kind: 'overlay' }>
        if (ids.has(target.id)) throw new VisualSyncError('Duplicate overlay target')
        ids.add(target.id)
        const item = updated.find(candidate => candidate.id === target.id && (candidate.type === 'text' || candidate.type === 'image'))
        if (!item) throw new VisualSyncError('Overlay no longer exists', 409)
        if (item.type === 'text') {
          if (String(item.text ?? '') !== change.textBefore) throw new VisualSyncError('Overlay text changed', 409)
          item.text = change.textAfter
        } else if (change.textAfter !== change.textBefore) {
          throw new VisualSyncError('Image content cannot be edited as text')
        }
        if (change.delta.x || change.delta.y) {
          const offset = item.offset ?? { x: 0, y: 0 }
          item.offset = {
            x: rounded(Number(offset.x) + change.delta.x),
            y: rounded(Number(offset.y) + change.delta.y),
          }
        }
        if (change.width) {
          const current = Number(item.width) * 12.8 // Frontmatter width is a percentage of the 1280px canvas.
          if (!Number.isFinite(current) || Math.abs(current - change.width.before) > 0.05)
            throw new VisualSyncError('Overlay width no longer matches', 409)
          item.width = change.width.after / 12.8
        }
        if (change.scale) {
          if (Math.abs(Number(item.scale ?? 1) - change.scale.before) > 0.001) throw new VisualSyncError('Overlay scale no longer matches', 409)
          item.scale = change.scale.after
        }
        if (change.dimensions) {
          const current = item.dimensions ?? { x: Number(item.scale ?? 1), y: Number(item.scale ?? 1) }
          const { before, after } = change.dimensions
          if (Math.abs(Number(current.x) - before.x) > 0.001 || Math.abs(Number(current.y) - before.y) > 0.001)
            throw new VisualSyncError('Overlay dimensions no longer match', 409)
          if (after.x === after.y) {
            delete item.dimensions
            if (after.x === 1) delete item.scale
            else item.scale = rounded(after.x)
          } else {
            item.dimensions = { x: rounded(after.x), y: rounded(after.y) }
            // Independent dimensions supersede the historical uniform scale field.
            delete item.scale
          }
        }
        if (change.rotation) {
          if (Math.abs(Number(item.rotation ?? 0) - change.rotation.before) > 0.001) throw new VisualSyncError('Overlay rotation no longer matches', 409)
          item.rotation = change.rotation.after
        }
      }
      doc.set('slideElements', updated)
      const frontmatter = slide.raw.match(/^---[^\n]*\n[\s\S]*?\n---/)
      if (!frontmatter) throw new VisualSyncError('Overlay frontmatter not found')
      changedRaw = `---\n${doc.toString().trimEnd()}\n---${slide.raw.slice(frontmatter[0].length)}`
    }
    else throw new VisualSyncError('This layout or element is not yet supported')
    patches.push({ start: offsets[slide.start], end: Math.min(source.length, offsets[slide.end] - 1), text: changedRaw })
  }
  return applyPatches(source, patches)
}

async function commitSource(filepath: string, expectedRevision: string, transform: (source: string) => string, beforeCommit?: () => Promise<void>): Promise<string> {
  const source = await readFile(filepath, 'utf8')
  if (revision(source) !== expectedRevision) throw new VisualSyncError('The deck changed since editing began. No changes were written.', 409)
  const result = transform(source)
  if (result === source) return expectedRevision
  const tmp = join(dirname(filepath), `.visual-sync-${randomUUID()}.tmp`)
  try {
    await writeFile(tmp, result, { flag: 'wx' })
    await beforeCommit?.()
    if (revision(await readFile(filepath, 'utf8')) !== expectedRevision)
      throw new VisualSyncError('The deck changed during sync. No changes were written.', 409)
    await rename(tmp, filepath)
  }
  finally { await unlink(tmp).catch(() => {}) }
  return revision(result)
}
export function syncVisualChanges(filepath: string, expectedRevision: string, changes: VisualChange[], beforeCommit?: () => Promise<void>): Promise<string> {
  return commitSource(filepath, expectedRevision, source => applyVisualChanges(source, changes, filepath), beforeCommit)
}
export async function syncStructureChange(filepath: string, expectedRevision: string, change: StructureChange): Promise<{ revision: string; identity?: string }> {
  const operation = change.action === 'insert' && !change.identity ? { ...change, identity: randomUUID() } : change
  const nextRevision = await commitSource(filepath, expectedRevision, source => applyStructureChange(source, operation))
  return { revision: nextRevision, ...(operation.action === 'insert' ? { identity: operation.identity } : {}) }
}
