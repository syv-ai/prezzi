/**
 * prezzi's API for theme and layout authors (`@prezzi/core/layout`).
 *
 * A layout that shows text from the slide's frontmatter (a cover's title, a quote's
 * attribution) makes it editable in the browser with three things on the element:
 *
 *   <h1
 *     data-frontmatter="title"
 *     :style="fieldStyle($frontmatter, 'title')"
 *     v-html="fieldHtml($frontmatter.title)"
 *   />
 *
 * - `data-frontmatter="<field>"` tells the editor which frontmatter field the element
 *   shows; an edit is saved to that field in slides.md.
 * - `fieldStyle` applies where the editor moved, scaled, rotated or resized it.
 * - `fieldHtml` renders the field: escaped text plus the inline formatting tags the
 *   editor writes (bold, italic, underline, strikethrough, size, colour), nothing else.
 *
 * Mark theme chrome that sits on content slides (a footer, a page number) with
 * `data-visual-ignore`, so the editor never offers it for editing.
 */
export { fieldHtml, fieldText } from './setup/visual-inline'
export { hasSlotContent } from './setup/slot-content'

type Offset = { x: number; y: number }
type Scale = number | { x: number; y: number }
type Width = number | { value: number }

/** The CSS transform the editor saved for `field` (frontmatter visualPos/Scale/Rotate/Width). */
export function fieldStyle(frontmatter: Record<string, any>, field: string): Record<string, string | undefined> {
  const offset: Offset | undefined = frontmatter.visualPos?.[field]
  const scale: Scale = frontmatter.visualScale?.[field] ?? 1
  const rotate: number = frontmatter.visualRotate?.[field] ?? 0
  const width: Width | undefined = frontmatter.visualWidth?.[field]
  const cssWidth = typeof width === 'number' ? width : width?.value
  return {
    ...(offset && { translate: `${offset.x}px ${offset.y}px` }),
    scale: scale === 1 ? undefined : typeof scale === 'number' ? String(scale) : `${scale.x} ${scale.y}`,
    rotate: rotate ? `${rotate}deg` : undefined,
    width: cssWidth ? `${cssWidth}px` : undefined,
  }
}
