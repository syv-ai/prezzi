import { reactive } from 'vue'

/**
 * The visual editor's state as shown in Slidev's nav bar. The editor runs as its
 * own app on the page (it overlays every slide), while its controls render inside
 * Slidev's nav through the theme's custom-nav-controls.vue. Both read and write
 * this one object, so there is one place the editor's chrome comes from.
 */
export type SaveState = 'saved' | 'unsaved' | 'saving' | 'failed'

export const editorUi = reactive({
  /** The editor is mounted (dev only). */
  active: false,
  save: 'saved' as SaveState,
  canUndo: false,
  canRedo: false,
  /** Why the selected text cannot be edited. */
  notice: '',
  /** A save that failed; the draft is kept until the user discards it. */
  failure: '',
  undo: () => {},
  redo: () => {},
  discard: () => {},
})
