<script setup lang="ts">
import { onMounted, ref } from 'vue'

type Preset = 'paper' | 'night'

const preset = ref<Preset>('night')

onMounted(() => {
  const current = document.documentElement.getAttribute('data-preset')
  preset.value = current === 'paper' ? 'paper' : 'night'
})

function toggle() {
  const next: Preset = preset.value === 'paper' ? 'night' : 'paper'
  preset.value = next
  document.documentElement.setAttribute('data-preset', next)
}
</script>

<template>
  <button
    class="slidev-icon-btn syv-preset-toggle"
    :title="`Switch Syv preset (currently ${preset})`"
    @click="toggle"
  >
    <span class="sr-only">Toggle Syv preset</span>
    <div class="i-carbon-contrast syv-preset-icon" :data-preset="preset" />
  </button>
</template>

<style scoped>
.syv-preset-toggle {
  font-size: 1.15rem;
}
.syv-preset-icon {
  transition: transform 0.2s ease, color 0.2s ease;
}
.syv-preset-icon[data-preset="paper"] {
  transform: rotate(180deg);
  color: #b95433;
}
.syv-preset-icon[data-preset="night"] {
  color: #0d9488;
}
</style>
