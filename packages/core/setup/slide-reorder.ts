import type { SlideRoute } from '@slidev/types'
import { injectionSlideReorder, type SlideReorder } from '@slidev/client/constants.ts'
import { currentOverviewPage, overviewRowCount } from '@slidev/client/logic/overview.ts'
import { slides } from '@slidev/client/logic/slides.ts'
import { computed, type App } from 'vue'
import { editorUi } from './visual-editor-ui'
import { t } from '../i18n'
import { slideKeyMove, slideMoveRefusal, slideStays } from './visual-slides'

/**
 * Reordering in Slidev's slides overview (`o`), saved to slides.md by the visual editor:
 * drag and drop, and Alt/Option+arrows on the highlighted slide (setup/shortcuts.ts). The
 * overview offers only the moves the server would make: both check `slideMoveRefusal`
 * (visual-slides.ts).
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
  move: (from, to) => void editorUi.moveSlide(from, to),
  append: () => editing() ? { label: t.nav.add.appendSlide, run: () => editorUi.insertSlide('end') } : undefined,
}

/** The overview's slides can be reordered now. */
export const canReorderSlides = computed(editing)

/** Moves the overview's highlighted slide one place (left, right) or one row (up, down); the highlight follows it. */
export async function moveHighlightedSlide(key: 'left' | 'right' | 'up' | 'down') {
  const from = currentOverviewPage.value
  const to = slideKeyMove(from, key, { rowCount: overviewRowCount.value, total: slides.value.length })
  if (!to || !slideReorder.canDrop(from, to)) return
  if (await editorUi.moveSlide(from, to)) currentOverviewPage.value = to
}

export function setupSlideReorder(app: App) {
  app.provide(injectionSlideReorder, slideReorder)
}
