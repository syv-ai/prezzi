// Count-based vertical rhythm for list blocks (agenda-*, numbered-steps).
// A short list in the tall centered content area needs generous spacing
// between rows; a full column collapses to the compact baseline. Returns
// the per-row block padding (top+bottom, so visual gap is 2× this).
//
// perColumn 2 → 2.0rem · 3 → 1.55rem · 4 → 1.0rem · 5+ → 0.6rem

export function rowPadding(count: number, cols: number): string {
  const perColumn = Math.ceil(count / Math.max(1, cols))
  const rem = Math.min(2, Math.max(0.6, 3.2 - 0.55 * perColumn))
  return `${rem}rem`
}
