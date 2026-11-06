import type { Point } from './visual-gestures'

/** An axis-aligned box in slide coordinates (the 1280×720 canvas). */
export interface Box { left: number; top: number; right: number; bottom: number }

/**
 * A guide line drawn while an element snaps: vertical when `axis` is 'x' (a line at
 * x = `at` from y = `from` to `to`), horizontal when it is 'y'.
 */
export interface Guide { axis: 'x' | 'y'; at: number; from: number; to: number }

const SLIDE: Box = { left: 0, top: 0, right: 1280, bottom: 720 }

const lines = (box: Box, axis: 'x' | 'y') => axis === 'x'
  ? [box.left, (box.left + box.right) / 2, box.right]
  : [box.top, (box.top + box.bottom) / 2, box.bottom]

const shift = (box: Box, offset: Point): Box =>
  ({ left: box.left + offset.x, right: box.right + offset.x, top: box.top + offset.y, bottom: box.bottom + offset.y })

/** The shift that puts the nearest of `own` on a slide or element line within `threshold`. */
function nearest(own: number[], axis: 'x' | 'y', targets: Box[], threshold: number): number | undefined {
  let best: number | undefined
  for (const target of [SLIDE, ...targets]) {
    for (const line of lines(target, axis)) {
      for (const value of own) {
        const diff = line - value
        if (Math.abs(diff) <= threshold && (best === undefined || Math.abs(diff) < Math.abs(best))) best = diff
      }
    }
  }
  return best
}

/**
 * The guides for the lines `own` (on one axis of `placed`) now shares with the slide or
 * an element. The slide's center line runs the full slide (its edges need no line); an
 * element's line runs from that element to the box.
 */
function guidesFor(placed: Box, own: number[], axis: 'x' | 'y', targets: Box[]): Guide[] {
  const span = (b: Box): [number, number] => axis === 'x' ? [b.top, b.bottom] : [b.left, b.right]
  const byLine = new Map<number, Guide>()
  const add = (at: number, from: number, to: number) => {
    const key = Math.round(at * 2) / 2
    const guide = byLine.get(key)
    if (guide) { guide.from = Math.min(guide.from, from); guide.to = Math.max(guide.to, to) }
    else byLine.set(key, { axis, at, from, to })
  }
  const center = lines(SLIDE, axis)[1]
  if (own.some(value => Math.abs(value - center) < 0.5)) add(center, ...span(SLIDE))
  for (const target of targets) {
    for (const line of lines(target, axis)) {
      if (!own.some(value => Math.abs(value - line) < 0.5)) continue
      const [a, b] = span(target), [c, d] = span(placed)
      add(line, Math.min(a, c), Math.max(b, d))
    }
  }
  return [...byLine.values()]
}

/**
 * Snap a box being dragged by `offset` so its edges or center line up with the slide's
 * edges and center, or with another element's edges or center, as Google Slides does.
 * Each axis snaps on its own to the nearest line within `threshold`; the guides are
 * every line the snapped box now shares with the slide or an element.
 */
export function snapMove(box: Box, offset: Point, targets: Box[], threshold: number): { offset: Point; guides: Guide[] } {
  const snapped = { ...offset }
  for (const axis of ['x', 'y'] as const) {
    const best = nearest(lines(shift(box, offset), axis), axis, targets, threshold)
    if (best !== undefined) snapped[axis] = Math.round((offset[axis] + best) * 100) / 100
  }
  const placed = shift(box, snapped)
  return { offset: snapped, guides: [...guidesFor(placed, lines(placed, 'x'), 'x', targets), ...guidesFor(placed, lines(placed, 'y'), 'y', targets)] }
}

/**
 * Snap the edge being dragged while a box is resized: `diff` is how far that edge should
 * move to sit on the nearest slide or element line, and the guides are the lines it then
 * shares.
 */
export function snapResize(box: Box, edge: 'left' | 'right' | 'top' | 'bottom', targets: Box[], threshold: number): { diff: number; guides: Guide[] } {
  const axis = edge === 'left' || edge === 'right' ? 'x' : 'y'
  const diff = nearest([box[edge]], axis, targets, threshold) ?? 0
  const placed = { ...box, [edge]: box[edge] + diff }
  return { diff, guides: guidesFor(placed, [placed[edge]], axis, targets) }
}

type Keys = { ctrlKey: boolean; metaKey: boolean; altKey: boolean; shiftKey: boolean }

/**
 * The editor's one key: Cmd on a Mac, Ctrl elsewhere. Holding it shows the rotation pin and
 * turns snapping off. On a Mac, Ctrl stays a right click.
 */
export function holdsKey(keys: Keys, mac: boolean): boolean {
  return mac ? keys.metaKey : keys.ctrlKey
}

/** Moving and resizing snap unless the key is held, checked on every step of the drag. */
export function snaps(keys: Keys, mac: boolean): boolean {
  return !holdsKey(keys, mac)
}

/**
 * Snap the edges being dragged while a box is scaled. Each `edge` is a slide edge of the
 * box, and `axis` the box's own dimension that moves it. `snapped` is true when any edge
 * moved, even onto a slide border, which draws no guide. Sizes keep three decimals: on a
 * wide elements need scale precision finer than three decimals to stay on the line.
 */
/** Snap scaled edges; `snapped` reports a correction even when a slide border has no guide. */
export function snapScale(box: Box, edges: { axis: 'x' | 'y'; edge: 'left' | 'right' | 'top' | 'bottom' }[], dimensions: Point, targets: Box[], threshold: number): { dimensions: Point; guides: Guide[]; snapped: boolean } {
  const clamp = (value: number) => Math.round(Math.min(4, Math.max(0.25, value)) * 1_000_000) / 1_000_000
  const next = { ...dimensions }
  const guides: Guide[] = []
  let snapped = false
  for (const { axis, edge } of edges) {
    const { diff, guides: edgeGuides } = snapResize(box, edge, targets, threshold)
    if (!diff) continue
    const size = edge === 'left' || edge === 'right' ? box.right - box.left : box.bottom - box.top
    if (size <= 0) continue
    const grow = edge === 'right' || edge === 'bottom' ? diff : -diff
    next[axis] = clamp(dimensions[axis] * (size + grow) / size)
    guides.push(...edgeGuides)
    snapped = true
  }
  return { dimensions: next, guides, snapped }
}
