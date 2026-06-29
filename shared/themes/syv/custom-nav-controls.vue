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
    class="syv-preset-toggle"
    :title="`Switch preset (currently ${preset})`"
    @click="toggle"
  >
    {{ preset }}
  </button>
</template>

<style scoped>
.syv-preset-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 0.6rem;
  height: 1.7rem;
  border: none;
  border-radius: 0.25rem;
  background: transparent;
  color: inherit;
  font-family: 'Raleway', system-ui, sans-serif;
  font-size: 0.7rem;
  font-weight: 500;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  opacity: 0.65;
  cursor: pointer;
  transition: opacity 0.15s;
}
.syv-preset-toggle:hover {
  opacity: 1;
}
</style>
