import { defineAppSetup } from '@slidev/types'
import { watchEffect } from 'vue'
import { configs } from '@slidev/client/env.ts'
import { setupVisualEditor } from './visual-editor'

type Preset = 'paper' | 'night'

function resolvePreset(value: unknown): Preset {
  return value === 'paper' ? 'paper' : 'night'
}

export default defineAppSetup(() => {
  if (typeof document === 'undefined') return
  // `configs` is reactive (dev HMR keeps it live), so track themeConfig.preset
  // and re-apply data-preset whenever the deck flips its preset in headmatter.
  watchEffect(() => {
    const themeConfig = (configs as { themeConfig?: { preset?: unknown } }).themeConfig ?? {}
    document.documentElement.setAttribute('data-preset', resolvePreset(themeConfig.preset))
  })
  setupVisualEditor()
})
