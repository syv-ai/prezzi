import { reactive } from 'vue'
import type { ElementInput, ElementKindName } from './visual-elements'
import type { FormatChange } from './visual-inline'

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
  /** The editor can take a new element now (the slide's layout is checked by the menu). */
  canInsert: false,
  /** Why the selected text cannot be edited. */
  notice: '',
  /** A save that failed; the draft is kept until the user discards it. */
  failure: '',
  undo: () => {},
  redo: () => {},
  discard: () => {},
  /** Makes slide `from` slide `to` in slides.md (the overview's drag and drop and Alt/Option+arrows, setup/slide-reorder.ts); resolves true once moved. */
  moveSlide: async (_from: number, _to: number): Promise<boolean> => false,
  insertSlide: async (_target?: 'end'): Promise<boolean> => false,
  /** Adds an element from the + menu to the shown slide; rejects with a message to show. */
  insert: async (_kind: ElementKindName, _source?: File | ElementInput) => {},
  /** Text is being edited and takes formatting; what its selected characters have. */
  format: { available: false, strong: false, em: false, u: false, s: false, fontSize: '', color: '' },
  /** Formats the selected characters of the text being edited (the word at a caret). */
  applyFormat: (_change: FormatChange) => {},
  /**
   * The custom colour picker, which takes focus from the text: `open` keeps the selected
   * characters (and the slide unrepainted) while it is open, `preview` shows a colour on them
   * without saving, and `close` saves a previewed colour that applyFormat did not commit.
   */
  colorPicker: { open: () => {}, preview: (_color: string) => {}, close: (_focusTo?: EventTarget | null) => {} },
})

export function setEditorLock(locked: boolean) {
  document.documentElement.dataset.visualEditorLocked = String(locked)
  document.dispatchEvent(new CustomEvent('prezzi-visual-editor-lock-change', { detail: locked }))
}
