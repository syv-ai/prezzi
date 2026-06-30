// Defensive validators for block frontmatter arrays.
// These return an error string when content exceeds (or falls short of)
// what the layout can render, or `null` when the count is valid. Blocks
// use the returned string with <BlockError> to render a visible error
// banner on the slide — visible during PNG export, in `npm run dev`, and
// in the bundled deck. Throwing here would silently break the slide
// (Vue swallows setup errors during production render), so we render
// instead. We also `console.error` so the failure is visible in the
// browser dev tools.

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
