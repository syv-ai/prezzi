// Defensive validators for block frontmatter (array counts and text lengths).
// These return an error string when content exceeds (or falls short of)
// what the layout can render, or `null` when the content is valid. Blocks
// use the returned string with <BlockError> to render a visible error
// banner on the slide — visible during PNG export, in `npm run dev`, and
// in the bundled deck. Throwing here would silently break the slide
// (Vue swallows setup errors during production render), so we render
// instead. We also `console.error` so the failure is visible in the
// browser dev tools.

import { fieldMax } from '../editor/schema'

const PREFIX = '[@syv/slidev-blocks]'

function defaultHint(): string {
  return 'Split the content across multiple slides or reduce the count.'
}

function emit(message: string): string {
  // eslint-disable-next-line no-console
  console.error(`${PREFIX} ${message}`)
  return message
}

export function validateMaxCount(
  blockName: string,
  fieldName: string,
  actual: number,
  max: number,
  hint?: string,
): string | null {
  if (actual <= max) return null
  return emit(
    `${blockName} supports at most ${max} \`${fieldName}\`; got ${actual}. ${hint ?? defaultHint()}`,
  )
}

export function validateExactCount(
  blockName: string,
  fieldName: string,
  actual: number,
  expected: number,
  hint?: string,
): string | null {
  if (actual === expected) return null
  return emit(
    `${blockName} requires exactly ${expected} \`${fieldName}\`; got ${actual}.${hint ? ' ' + hint : ''}`,
  )
}

export function validateRangeCount(
  blockName: string,
  fieldName: string,
  actual: number,
  min: number,
  max: number,
  hint?: string,
): string | null {
  if (actual >= min && actual <= max) return null
  return emit(
    `${blockName} requires between ${min} and ${max} \`${fieldName}\`; got ${actual}.${hint ? ' ' + hint : ''}`,
  )
}

// Length bounds measure what the audience reads: HTML tags (accent spans),
// soft hyphens, and entities don't count against the budget.
function visibleLength(text: string): number {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/&shy;|­/g, '')
    .replace(/&[a-z]+;|&#\d+;/gi, 'x')
    .length
}

function lengthHint(): string {
  return 'Tighten the copy or split the content across slides.'
}

export function validateMaxLength(
  blockName: string,
  fieldName: string,
  text: string | undefined,
  max: number | undefined,
  hint?: string,
): string | null {
  if (text == null || max == null) return null
  const actual = visibleLength(String(text))
  if (actual <= max) return null
  return emit(
    `${blockName} \`${fieldName}\` fits at most ${max} characters; got ${actual}. ${hint ?? lengthHint()}`,
  )
}

export function validateEachMaxLength(
  blockName: string,
  fieldName: string,
  texts: Array<string | undefined> | undefined,
  max: number | undefined,
  hint?: string,
): string | null {
  if (!texts || max == null) return null
  for (let i = 0; i < texts.length; i++) {
    const err = validateMaxLength(blockName, `${fieldName}[${i}]`, texts[i], max, hint)
    if (err) return err
  }
  return null
}

// Shared bounds for the SlideFrame-owned fields most blocks pass through.
// Blocks that render their own headline (case-card, sections, covers) call
// validateMaxLength directly. Limits come from the block's schema entry, so
// each number lives once in editor/schema.ts. A frame field absent from a
// block's schema yields no limit (fieldMax → undefined) and is skipped — which
// is correct, since that block doesn't render the field.
export function validateFrameText(
  blockName: string,
  fm: { title?: string; subtitle?: string; eyebrow?: string; source?: string },
): string | null {
  return (
    validateMaxLength(blockName, 'title', fm.title, fieldMax(blockName, 'title')) ??
    validateMaxLength(blockName, 'subtitle', fm.subtitle, fieldMax(blockName, 'subtitle')) ??
    validateMaxLength(blockName, 'eyebrow', fm.eyebrow, fieldMax(blockName, 'eyebrow')) ??
    validateMaxLength(blockName, 'source', fm.source, fieldMax(blockName, 'source'))
  )
}
