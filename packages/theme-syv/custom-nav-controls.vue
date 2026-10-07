<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

type Preset = 'paper' | 'night'

const preset = ref<Preset>('night')
const editorLocked = ref(typeof document !== 'undefined' && document.documentElement.dataset.visualEditorLocked === 'true')

const syncEditorLock = (event?: Event) => {
  editorLocked.value = event
    ? (event as CustomEvent<boolean>).detail
    : document.documentElement.dataset.visualEditorLocked === 'true'
}

onMounted(() => {
  const current = document.documentElement.getAttribute('data-preset')
  preset.value = current === 'paper' ? 'paper' : 'night'
  syncEditorLock()
  document.addEventListener('syv-visual-editor-lock-change', syncEditorLock)
})

onBeforeUnmount(() => {
  document.removeEventListener('syv-visual-editor-lock-change', syncEditorLock)
})

function toggleEditorLock(event: MouseEvent) {
  editorLocked.value = !editorLocked.value
  document.documentElement.dataset.visualEditorLocked = String(editorLocked.value)
  document.dispatchEvent(new CustomEvent('syv-visual-editor-lock-change', { detail: editorLocked.value }))
  // Slidev suppresses navigation shortcuts while a button has focus.
  const button = event.currentTarget as HTMLButtonElement
  button.blur()
}

function toggle() {
  const next: Preset = preset.value === 'paper' ? 'night' : 'paper'
  preset.value = next
  document.documentElement.setAttribute('data-preset', next)
}
</script>

<template>
  <button
    class="slidev-icon-btn syv-editor-lock-toggle"
    :aria-pressed="editorLocked"
    :title="editorLocked ? 'Unlock visual editor' : 'Lock visual editor'"
    @click="toggleEditorLock"
  >
    <span class="sr-only">{{ editorLocked ? 'Unlock visual editor' : 'Lock visual editor' }}</span>
    <div :class="editorLocked ? 'i-carbon-locked' : 'i-carbon-unlocked'" />
  </button>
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
