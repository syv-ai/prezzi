/**
 * The deck's other views, opened from the nav bar's pop-out menu: presenter
 * view, the stage view for the projector, and the notes. Their addresses, and
 * whether this window is the stage, are decided here and nowhere else.
 *
 * The stage view is the ordinary slide route with `?stage`: slides only, no
 * nav bar, no editor. The flag is read once when the page loads (`main.ts`
 * marks `<html data-prezzi-stage>`), because Slidev's own navigation drops it.
 */

export type View = 'presenter' | 'stage' | 'notes'

export function viewUrl(view: View, slideNo: number, origin: string, base: string): string {
  const root = base.endsWith('/') ? base : `${base}/`
  const path = view === 'presenter' ? `presenter/${slideNo}` : view === 'stage' ? `${slideNo}?stage` : 'notes'
  return `${origin}${root}${path}`
}

export function isStage(search: string): boolean {
  return new URLSearchParams(search).has('stage')
}
