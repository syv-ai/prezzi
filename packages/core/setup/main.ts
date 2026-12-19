import { defineAppSetup } from '@slidev/types'
import { setupVisualEditor } from './visual-editor'
import { setupAudience } from './audience-ui'
import { countUp } from '../directives/countup'
import { isStage } from './views'
import { setupServerBanner } from './server-banner'
import { setLanguage } from '../i18n'
import { setupRenderSource } from './render-source'
import { setupSlideReorder } from './slide-reorder'

export default defineAppSetup(({ app, router }) => {
  // Resolved by the dev server's prezzi-language plugin (deck, then machine, then English).
  setLanguage(__PREZZI_LANGUAGE__)
  // Behaviour for plain HTML in slides.md, so slide text never has to move into a component.
  app.directive('countup', countUp)
  if (typeof document === 'undefined') return
  setupRenderSource(app, router)
  // The stage view (`?stage`, for the projector) is slides only: no editor, no nav bar,
  // and no cursor once the mouse rests. Read once: Slidev's navigation drops the query.
  const stage = isStage(location.search)
  if (stage) setupStage()
  else {
    setupVisualEditor(router)
    // Reordering in the overview is offered only while the editor runs (dev), which saves it.
    setupSlideReorder(app)
  }
  if (!stage) setupServerBanner(router)
  setupAudience()
})

function setupStage() {
  const html = document.documentElement
  html.dataset.prezziStage = ''
  let idle: ReturnType<typeof setTimeout> | undefined
  const rest = () => {
    delete html.dataset.prezziIdle
    clearTimeout(idle)
    idle = setTimeout(() => { html.dataset.prezziIdle = '' }, 2000)
  }
  document.addEventListener('mousemove', rest, { passive: true })
  rest()
}
