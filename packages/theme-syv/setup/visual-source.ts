/**
 * Where a rendered element's text comes from, judged in the browser before the
 * server is asked. Slidev compiles every slide to a Vue component named after its
 * Markdown file (`slides.md__slidev_12.md`, or the imported file for `src:`), so an
 * element whose render owner is anything else was written in a `.vue` file and the
 * editor cannot save it. Slot content passed from a slide is owned by the slide.
 */
export type SourceOwner = { kind: 'slide' } | { kind: 'component'; file: string } | { kind: 'unknown' }

export function classifyOwner(file: string | undefined): SourceOwner {
  if (!file) return { kind: 'unknown' }
  if (/\.md$/i.test(file)) return { kind: 'slide' }
  return { kind: 'component', file: displayPath(file) }
}

/** A path a deck author recognises: relative to the deck, or to the repo's packages. */
export function displayPath(file: string): string {
  const deck = file.match(/\/presentations\/[^/]+\/(.+)$/)
  if (deck) return deck[1]
  const pkg = file.match(/\/(packages\/.+)$/)
  return pkg ? pkg[1] : file.split('/').pop() ?? file
}

/** Vue records the rendering component on each element in dev builds, which is the only place the editor runs. */
export function renderOwnerFile(node: Element): string | undefined {
  return (node as any).__vnode?.ctx?.type?.__file
}

export const lockedMessage = (owner: SourceOwner | 'markdown' | 'unknown-source') =>
  owner === 'markdown'
    ? 'Låst: teksten er skrevet som Markdown. Skriv den som HTML i slides.md for at kunne rette den her.'
    : owner === 'unknown-source' || owner.kind !== 'component'
      ? 'Låst: teksten blev ikke fundet i slides.md, så en ændring her ville ikke blive gemt.'
      : `Låst: teksten kommer fra ${owner.file}. Ret den dér, eller flyt teksten ind i slides.md.`
