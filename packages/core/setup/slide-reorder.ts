import type { SlideRoute } from '@slidev/types'
import { injectionSlideReorder, type SlideReorder } from '@slidev/client/constants.ts'
import { slides } from '@slidev/client/logic/slides.ts'
import type { App } from 'vue'
import { editorUi } from './visual-editor-ui'
import { slideMoveRefusal, slideStays } from './visual-slides'

/**
 * Drag and drop in Slidev's slides overview (`o`), saved to slides.md by the visual
 * editor. The overview offers only the moves the server would make: both check
 * `slideMoveRefusal` (visual-slides.ts).
 */
const deck = () => slides.value.map((route: SlideRoute) => {
  const file = route.meta.slide?.filepath ?? ''
  return { file, imported: file !== slides.value[0]?.meta.slide?.filepath }
})
const inRange = (no: number) => Number.isInteger(no) && no >= 1 && no <= slides.value.length
const editing = () => editorUi.active && editorUi.canInsert

const slideReorder: SlideReorder = {
  canMove: no => editing() && inRange(no) && !slideStays(deck(), no),
  canDrop: (from, to) => editing() && inRange(from) && inRange(to) && !slideMoveRefusal(deck(), from, to),
  move: (from, to) => editorUi.moveSlide(from, to),
}

export function setupSlideReorder(app: App) {
  app.provide(injectionSlideReorder, slideReorder)
}
