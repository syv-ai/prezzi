import type { VisualChange } from './visual-sync'
import type { StructureChange } from './visual-structure'

type AuthoredElement = Extract<StructureChange, { action: 'author' }>

export interface HistoryEntry {
  forward: VisualChange[]
  backward: VisualChange[]
  /** A format (bold, a size, a colour): never merged with typing before or after it. */
  format?: boolean
  structure?: { action: 'insert' | 'author' | 'remove'; slideNumber: number; identity: string; receipt?: unknown; parentPath?: number[]; index?: number; author?: AuthoredElement }
  deletion?: { slideNumber: number; target: { path: number[]; tag: string; hash: string }; token: string; deleted: boolean }
  /** Slide `from` became slide `to` (the overview's drag and drop); undo is the move from `to` to `from`. */
  slideMove?: { from: number; to: number }
  slideInsert?: number
}

const reverse = (change: VisualChange): VisualChange => ({
  ...change,
  textBefore: change.textAfter,
  textAfter: change.textBefore,
  delta: { x: -change.delta.x, y: -change.delta.y },
  ...(change.scale && { scale: { before: change.scale.after, after: change.scale.before } }),
  ...(change.rotation && { rotation: { before: change.rotation.after, after: change.rotation.before } }),
  ...(change.dimensions && { dimensions: { before: { ...change.dimensions.after }, after: { ...change.dimensions.before } } }),
  ...(change.width && { width: { before: change.width.after, after: change.width.before } }),
})
const sameTarget = (a: VisualChange, b: VisualChange) =>
  a.slideNumber === b.slideNumber && JSON.stringify(a.target) === JSON.stringify(b.target)
const textOnly = (change: VisualChange) =>
  change.textBefore !== change.textAfter && !change.delta.x && !change.delta.y
  && (!change.scale || change.scale.before === change.scale.after)
  && (!change.rotation || change.rotation.before === change.rotation.after)
  && (!change.dimensions || (change.dimensions.before.x === change.dimensions.after.x && change.dimensions.before.y === change.dimensions.after.y))
  && (!change.width || change.width.before === change.width.after)

export function createVisualHistory() {
  const undo: HistoryEntry[] = []
  const redo: HistoryEntry[] = []
  return {
    undo,
    redo,
    /** Consecutive typing in one element is one step; a format is always a step of its own. */
    record(changes: VisualChange[], format = false) {
      const forward = changes.map(change => ({ ...change, delta: { ...change.delta } }))
      const last = undo.at(-1)
      const current = forward[0]
      if (!format && !last?.format && forward.length === 1 && last?.forward.length === 1 && textOnly(current)
        && textOnly(last.forward[0]) && sameTarget(last.forward[0], current)
        && last.forward[0].textAfter === current.textBefore) {
        last.forward[0].textAfter = current.textAfter
        last.backward[0].textBefore = current.textAfter
      }
      else undo.push({ forward, backward: forward.map(reverse), ...(format && { format }) })
      redo.length = 0
    },
    recordStructure(structure: NonNullable<HistoryEntry['structure']>) {
      undo.push({ forward: [], backward: [], structure })
      redo.length = 0
    },
    recordDeletion(deletion: NonNullable<HistoryEntry['deletion']>) {
      undo.push({ forward: [], backward: [], deletion })
      redo.length = 0
    },
    recordSlideInsert(after: number) {
      undo.push({ forward: [], backward: [], slideInsert: after })
      redo.length = 0
    },
    recordSlideMove(slideMove: NonNullable<HistoryEntry['slideMove']>) {
      undo.push({ forward: [], backward: [], slideMove })
      redo.length = 0
    },
    /** Forgets every step: they describe a file that has since changed elsewhere. */
    clear() {
      undo.length = 0
      redo.length = 0
    },
    step(direction: 'undo' | 'redo') {
      const from = direction === 'undo' ? undo : redo
      const to = direction === 'undo' ? redo : undo
      const entry = from.pop()
      if (entry) to.push(entry)
    },
  }
}
