import type { VisualChange } from './visual-sync'

/** Overlay changes live in frontmatter, which Slidev may mutate after initial load. */
export async function revisionForVisualChanges(
  changes: VisualChange[],
  currentRevision: string,
  loadRevision: () => Promise<string>,
): Promise<string> {
  return changes.some(change => change.target.kind === 'overlay')
    ? loadRevision()
    : currentRevision
}
