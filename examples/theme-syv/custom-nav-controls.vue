<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { choosePreset, type Preset } from './setup/preset'

const { isEmbedded } = useNav()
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
  <Teleport to="#slidev-more-tools" :disabled="isEmbedded" defer>
    <button
      class="slidev-icon-btn syv-preset-toggle"
      :title="preset === 'night' ? 'Switch to Paper (light)' : 'Switch to Night (dark)'"
      @click="toggle"
    >
      <span class="sr-only">Toggle preset</span>
      <div class="i-carbon-contrast syv-preset-icon" :data-preset="preset" />
    </button>
  </Teleport>
</template>
