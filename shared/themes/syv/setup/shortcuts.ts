import { defineShortcutsSetup } from '@slidev/types'
import { magicKeys, showGotoDialog } from '@slidev/client/state/index.ts'
import { logicAnd } from '@vueuse/math'

export default defineShortcutsSetup((nav, base) => {
  const { escape } = magicKeys
  return [
    ...base,
    {
      name: 'close_goto_dialog',
      key: logicAnd(escape, showGotoDialog),
      fn: () => {
        showGotoDialog.value = false
      },
    },
  ]
})
