import type { SlideRoute } from '@slidev/types'
import { injectionSlideReorder, type SlideReorder } from '@slidev/client/constants.ts'
import { slides } from '@slidev/client/logic/slides.ts'
import type { App } from 'vue'
import { editorUi } from './visual-editor-ui'

/**
 * Drag and drop in Slidev's slides overview (`o`), saved to slides.md by the visual
 * editor. The server decides (visual-slide-order.ts); these checks mirror it so the
 * overview offers no drag or drop place it would refuse: the first slide holds the
 * headmatter and stays first, and slides imported with `src:` stay with their import.
 */
const file = (route: SlideRoute | undefined) => route?.meta.slide?.filepath
const imported = (route: SlideRoute | undefined) => file(route) !== file(slides.value[0])

const slideReorder: SlideReorder = {
  canMove: no => editorUi.active && editorUi.canInsert && no > 1 && !imported(slides.value[no - 1]),
  canDrop(from, to) {
    if (!slideReorder.canMove(from) || to < 2 || to > slides.value.length) return false
    const rest = slides.value.toSpliced(from - 1, 1)
    const [before, after] = [rest[to - 2], rest[to - 1]]
    // Between two slides of one import there is no place in slides.md.
    return !(after && imported(before) && imported(after) && file(before) === file(after))
  },
  move: (from, to) => editorUi.moveSlide(from, to),
}

export function setupSlideReorder(app: App) {
  app.provide(injectionSlideReorder, slideReorder)
}
