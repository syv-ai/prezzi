import { defineAppSetup } from '@slidev/types'
import { configs } from '@slidev/client/env.ts'

type Preset = 'paper' | 'night'

function resolvePreset(value: unknown): Preset {
  return value === 'paper' ? 'paper' : 'night'
}

export default defineAppSetup(() => {
  if (typeof document === 'undefined') return
  const themeConfig = (configs as { themeConfig?: { preset?: unknown } }).themeConfig ?? {}
  const preset = resolvePreset(themeConfig.preset)
  document.documentElement.setAttribute('data-preset', preset)
})
