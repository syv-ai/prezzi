// Caret pixel position inside a <textarea>, via the mirror-div technique.
//
// A textarea gives no native way to read where the caret sits in pixels. We
// build a hidden <div> that mirrors every layout-affecting style of the
// textarea (font, padding, border, width, wrapping), fill it with the text up
// to the caret, and append a marker <span>. The span's offset within the
// mirror is the caret's offset within the textarea's content box; add the
// textarea's viewport rect and subtract its scroll to land in viewport
// coordinates. Adapted from the MIT-licensed textarea-caret-position approach.

export interface CaretPosition {
  /** Viewport y of the caret's line top (px). */
  top: number
  /** Viewport x of the caret (px). */
  left: number
  /** Line height at the caret (px), so a popover can clear the current line. */
  lineHeight: number
}

// Styles that determine wrapping/metrics and so must be copied onto the mirror.
const MIRRORED_PROPERTIES = [
  'boxSizing',
  'width',
  'borderTopWidth',
  'borderRightWidth',
  'borderBottomWidth',
  'borderLeftWidth',
  'paddingTop',
  'paddingRight',
  'paddingBottom',
  'paddingLeft',
  'fontStyle',
  'fontVariant',
  'fontWeight',
  'fontStretch',
  'fontSize',
  'fontSizeAdjust',
  'lineHeight',
  'fontFamily',
  'textAlign',
  'textTransform',
  'textIndent',
  'textDecoration',
  'letterSpacing',
  'wordSpacing',
  'tabSize',
  'whiteSpace',
  'wordBreak',
  'overflowWrap',
] as const

export function getCaretPosition(textarea: HTMLTextAreaElement, position: number): CaretPosition {
  const doc = textarea.ownerDocument
  const mirror = doc.createElement('div')
  const style = mirror.style
  const computed = getComputedStyle(textarea)

  // Off-screen, but laid out so wrapping matches the textarea exactly.
  style.position = 'absolute'
  style.top = '0'
  style.left = '-9999px'
  style.visibility = 'hidden'
  style.whiteSpace = 'pre-wrap'
  style.wordWrap = 'break-word'
  style.overflowWrap = 'break-word'

  for (const prop of MIRRORED_PROPERTIES) {
    // @ts-expect-error indexing CSSStyleDeclaration by camelCase key
    style[prop] = computed[prop]
  }
  // A textarea always wraps; force the mirror to as well even if the copied
  // white-space said otherwise.
  style.whiteSpace = 'pre-wrap'

  mirror.textContent = textarea.value.slice(0, position)
  // Collapsing trailing spaces would misplace the marker; keep them rendered.
  if (mirror.textContent.endsWith('\n')) mirror.textContent += ' '

  const marker = doc.createElement('span')
  // A non-empty marker gives the span a measurable box on empty/newline lines.
  marker.textContent = textarea.value.slice(position) || '.'
  mirror.appendChild(marker)

  doc.body.appendChild(mirror)

  const rect = textarea.getBoundingClientRect()
  const lineHeight
    = parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.2

  const top = rect.top + marker.offsetTop - textarea.scrollTop
  const left = rect.left + marker.offsetLeft - textarea.scrollLeft

  doc.body.removeChild(mirror)

  return { top, left, lineHeight }
}
