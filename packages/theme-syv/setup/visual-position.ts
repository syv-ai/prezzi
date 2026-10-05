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
