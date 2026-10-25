import { defineAppSetup } from '@slidev/types'
import { watchEffect } from 'vue'
import { configs } from '@slidev/client/env.ts'
import { setupVisualEditor } from './visual-editor'
import { setupAudience } from './audience-ui'
import { countUp } from '../directives/countup'
import { applyPreset, clearStoredPreset, type Preset, readStoredPreset, resolvePreset } from './preset'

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
  setupVisualEditor(router)
  setupAudience()
})
