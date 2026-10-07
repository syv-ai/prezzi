import { configs } from '@slidev/client/env.ts'

export type Preset = 'paper' | 'night'

export function resolvePreset(value: unknown): Preset {
  return value === 'paper' ? 'paper' : 'night'
}

// Every deck's dev server shares the localhost origin, so the key names the deck.
function storageKey(): string {
  const title = (configs as { title?: unknown }).title
  return `syv-preset:${typeof title === 'string' ? title : 'deck'}`
}

export function readStoredPreset(): Preset | undefined {
  try {
    const value = localStorage.getItem(storageKey())
    return value === 'paper' || value === 'night' ? value : undefined
  }
  catch {
    return undefined
  }
}

export function clearStoredPreset(): void {
  try {
    localStorage.removeItem(storageKey())
  }
  catch {}
}

export function applyPreset(preset: Preset): void {
  document.documentElement.setAttribute('data-preset', preset)
}

/** The nav toggle's choice: applied now and remembered across reloads in this browser. */
export function choosePreset(preset: Preset): void {
  applyPreset(preset)
  try {
    localStorage.setItem(storageKey(), preset)
  }
  catch {}
}
