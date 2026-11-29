<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { choosePreset, type Preset } from './setup/preset'

// The theme's own nav control: flip between its two presets. prezzi's controls
// (editor, export, views) come from @prezzi/core and render beside this one.
const preset = ref<Preset>('night')

onMounted(() => {
  preset.value = document.documentElement.getAttribute('data-preset') === 'paper' ? 'paper' : 'night'
})

function toggle() {
  const next: Preset = preset.value === 'paper' ? 'night' : 'paper'
  preset.value = next
  choosePreset(next)
}
</script>

<template>
  <button
    class="slidev-icon-btn syv-preset-toggle"
    :title="`Switch preset (currently ${preset})`"
    @click="toggle"
  >
    <span class="sr-only">Toggle preset</span>
    <div class="i-carbon-contrast syv-preset-icon" :data-preset="preset" />
  </button>
</template>
