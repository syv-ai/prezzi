<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { configs } from '@slidev/client/env.ts'
import logoLight from '../assets/syv-logo-light.png'
import logoDark from '../assets/syv-logo-dark.png'
import type { Preset } from '../setup/preset'

defineProps<{
  class?: string
  alt?: string
}>()

// A deck may replace the logo with its own: `themeConfig.logo` is one image for both
// presets, or `{ paper, night }`, each a URL or a path in the deck's `public/`.
type Logo = string | Partial<Record<Preset, string>>

const preset = ref<Preset>('night')

onMounted(() => {
  const update = () => {
    const value = document.documentElement.getAttribute('data-preset')
    preset.value = value === 'paper' ? 'paper' : 'night'
  }
  update()
  const observer = new MutationObserver(update)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-preset'] })
})

const deckLogo = computed(() => {
  const logo = (configs as { themeConfig?: { logo?: Logo } }).themeConfig?.logo
  const path = typeof logo === 'string' ? logo : logo?.[preset.value]
  // A `public/` path, served under the deck's base when it is built for a sub-path.
  return path?.startsWith('/') ? `${import.meta.env.BASE_URL}${path.slice(1)}` : path
})
const logoUrl = computed(() => deckLogo.value ?? (preset.value === 'paper' ? logoDark : logoLight))
const fallbackAlt = computed(() => deckLogo.value ? String(configs.title ?? '') : 'Syv.ai')
</script>

<template>
  <img
    :src="logoUrl"
    :class="$props.class"
    :alt="alt ?? fallbackAlt"
    class="object-contain"
  />
</template>
