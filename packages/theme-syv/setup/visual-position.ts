export interface Position { x: number; y: number }

/** Avoid applying a movement twice when HMR renders a write before its response arrives. */
export function rebaseVisualPosition(
  rendered: Position,
  baseline: Position,
  pending: Position,
  saving?: Position,
): Position {
  const alreadySaved = (axis: 'x' | 'y') =>
    saving && Math.abs(rendered[axis] - baseline[axis] - saving[axis]) < 0.05 ? saving[axis] : 0
  return {
    x: rendered.x + pending.x - alreadySaved('x'),
    y: rendered.y + pending.y - alreadySaved('y'),
  }
}

/** Overlays encode saved slide-pixel offsets in their position, not CSS translate. */
export function rebaseOverlayPosition(
  rendered: Position,
  committed: Position,
  source: Position,
  pending: Position,
  viewportScale: Position,
): Position {
  return {
    x: rendered.x + (committed.x + pending.x - source.x) * viewportScale.x,
    y: rendered.y + (committed.y + pending.y - source.y) * viewportScale.y,
  }
}
