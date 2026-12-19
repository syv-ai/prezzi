import { defineShortcutsSetup } from '@slidev/types'
import { magicKeys, showGotoDialog, showOverview } from '@slidev/client/state/index.ts'
import { logicAnd, logicNot } from '@vueuse/math'
import { canReorderSlides, moveHighlightedSlide } from './slide-reorder'

// Slidev's arrow keys in the overview move the highlight; with Alt/Option they move the
// highlighted slide instead, while the editor can save it.
const overviewArrows = { next_overview: 'right', prev_overview: 'left', up_overview: 'up', down_overview: 'down' } as const

export default defineShortcutsSetup((nav, base) => {
  const { escape, alt, shift, ctrl, meta } = magicKeys
  const reordering = logicAnd(alt, showOverview, canReorderSlides, logicNot(shift), logicNot(ctrl), logicNot(meta))
  return [
    ...base.map(shortcut => shortcut.name && shortcut.name in overviewArrows && typeof shortcut.key !== 'string'
      ? { ...shortcut, key: logicAnd(shortcut.key, logicNot(reordering)) }
      : shortcut),
    ...Object.values(overviewArrows).map(key => ({
      name: `move_slide_${key}`,
      key: logicAnd(reordering, magicKeys[key]),
      fn: () => void moveHighlightedSlide(key),
    })),
    {
      name: 'close_goto_dialog',
      key: logicAnd(escape, showGotoDialog),
      fn: () => {
        showGotoDialog.value = false
      },
    },
  ]
})
