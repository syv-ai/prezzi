import { defineAppSetup } from '@slidev/types'
import { watchEffect } from 'vue'
import { configs } from '@slidev/client/env.ts'
import { setupVisualEditor } from './visual-editor'
import { setupAudience } from './audience-ui'
import { countUp } from '../directives/countup'
import { applyPreset, clearStoredPreset, type Preset, readStoredPreset, resolvePreset } from './preset'
import { isStage } from './views'
import { setupServerBanner } from './server-banner'

export default defineAppSetup(({ app, router }) => {
  // Behaviour for plain HTML in slides.md, so slide text never has to move into a component.
  app.directive('countup', countUp)
  if (typeof document === 'undefined') return
  // `configs` is reactive (dev HMR keeps it live), so track themeConfig.preset
  // and re-apply data-preset whenever the deck flips its preset in headmatter.
  // On load, a preset chosen with the nav toggle wins over headmatter. A later live
  // edit of the headmatter preset wins over that choice and forgets it.
  let lastHeadmatter: Preset | undefined
  watchEffect(() => {
    const themeConfig = (configs as { themeConfig?: { preset?: unknown } }).themeConfig ?? {}
    const fromHeadmatter = resolvePreset(themeConfig.preset)
    if (lastHeadmatter === undefined) {
      lastHeadmatter = fromHeadmatter
      applyPreset(readStoredPreset() ?? fromHeadmatter)
      return
    }
    if (fromHeadmatter === lastHeadmatter) return
    lastHeadmatter = fromHeadmatter
    clearStoredPreset()
    applyPreset(fromHeadmatter)
  })
  // The stage view (`?stage`, for the projector) is slides only: no editor, no nav bar,
  // and no cursor once the mouse rests. Read once: Slidev's navigation drops the query.
  const stage = isStage(location.search)
  if (stage) setupStage()
  else setupVisualEditor(router)
  if (!stage) setupServerBanner(router)
  setupAudience()
})

function setupStage() {
  const html = document.documentElement
  html.dataset.syvStage = ''
  let idle: ReturnType<typeof setTimeout> | undefined
  const rest = () => {
    delete html.dataset.syvIdle
    clearTimeout(idle)
    idle = setTimeout(() => { html.dataset.syvIdle = '' }, 2000)
  }
  document.addEventListener('mousemove', rest, { passive: true })
  rest()
}
