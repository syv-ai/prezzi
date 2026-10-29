import { parseMarker } from './visual-prop-marker.ts'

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

/** Vue records the rendering component on each element in dev builds, which is the only place the editor runs.
 *  The root element of a component written in a slide belongs to the slide, which wrote its tag. */
export function renderOwnerFile(node: Element): string | undefined {
  return slideComponent(node)?.vnode.ctx.type.__file ?? (node as any).__vnode?.ctx?.type?.__file
}

/** The component instance whose root `node` is, when the component was written in a slide. */
function slideComponent(node: Element): any {
  const instance = (node as any).__vueParentComponent
  // The slide owns the component's vnode (its parent instance is the layout that renders the slot).
  return instance && instance.subTree?.el === node && classifyOwner(instance.vnode?.ctx?.type?.__file).kind === 'slide'
    ? instance
    : undefined
}

/**
 * Text a component draws from one of its props, marked by the component with
 * `data-visual-prop="label"` (or `steps.1` for an array item). The editor saves
 * it to that prop on the component's tag in slides.md. A string means the marked
 * element cannot be edited, and says why. `value` is the prop as rendered; the
 * editor checks it against the element's text before letting anyone type.
 */
export type PropBinding = { root: Element; tag: string; prop: string; index?: number; value: string }

export function propBinding(node: Element): PropBinding | string | undefined {
  const marker = node.getAttribute('data-visual-prop')
  if (marker === null) return undefined
  const parsed = parseMarker(marker)
  if (!parsed) return `data-visual-prop="${marker}" skal være et prop-navn, eller navn.nummer for et punkt i en liste.`
  const { prop, index } = parsed
  const instance = (node as any).__vnode?.ctx
  const file = instance?.type?.__file
  if (classifyOwner(instance?.vnode?.ctx?.type?.__file).kind !== 'slide')
    return `teksten kommer fra ${file ? displayPath(file) : 'en komponent'}, som ikke er skrevet direkte i slides.md. Ret den dér.`
  const root = instance.subTree?.el
  if (!(root instanceof Element) || instance.vnode.el !== root)
    return `${file ? displayPath(file) : 'komponenten'} har flere rod-elementer, så editoren kan ikke finde dens tag i slides.md.`
  const raw = (instance.props ?? {})[prop]
  const value = index === undefined ? raw : Array.isArray(raw) ? raw[index] : undefined
  if (typeof value !== 'string')
    return `prop'en "${marker}" er ikke tekst.`
  const name: string = instance.type.__name ?? instance.type.name ?? ''
  return { root, tag: name.toLowerCase(), prop, ...(index !== undefined && { index }), value }
}

export const lockedMessage = (owner: SourceOwner | 'markdown' | 'unknown-source') =>
  owner === 'markdown'
    ? 'Låst: teksten er skrevet som Markdown. Skriv den som HTML i slides.md for at kunne rette den her.'
    : owner === 'unknown-source' || owner.kind !== 'component'
      ? 'Låst: teksten blev ikke fundet i slides.md, så en ændring her ville ikke blive gemt.'
      : `Låst: teksten kommer fra ${owner.file}. Ret den dér, eller flyt teksten ind i slides.md.`

/**
 * The tag and class an element has in slides.md. Usually its own; but the root
 * element of a component written in a slide (`<AudiencePoll …>`) renders as the
 * component's own markup, so it is the component's name and the class the slide
 * gave it.
 */
export function sourceElement(node: Element): { tag: string; className: string } {
  const instance = slideComponent(node)
  const name: string | undefined = instance?.type.__name ?? instance?.type.name
  if (!name) return { tag: node.tagName.toLowerCase(), className: node.getAttribute('class') ?? '' }
  return { tag: name.toLowerCase(), className: String(instance.vnode.props?.class ?? '') }
}

/**
 * An element's text as slides.md has it. For the root of a component written in
 * a slide, only the text the slide passed in (its slot), not what the component
 * draws around it (counts, warnings, a QR code's label).
 */
export function sourceText(node: Element): string {
  if (!slideComponent(node)) return node.textContent ?? ''
  let text = ''
  const walker = document.createTreeWalker(node, NodeFilter.SHOW_TEXT)
  for (let current = walker.nextNode(); current; current = walker.nextNode()) {
    const parent = current.parentElement
    if (parent && classifyOwner(renderOwnerFile(parent)).kind === 'slide') text += current.textContent ?? ''
  }
  return text
}
