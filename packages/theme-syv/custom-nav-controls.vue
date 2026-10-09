<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { navPinned } from '@slidev/client/state/index.ts'
import VerticalDivider from '@slidev/client/internals/VerticalDivider.vue'
import { choosePreset, type Preset } from './setup/preset'
import { editorUi } from './setup/visual-editor-ui'

// Slidev renders this inside its nav bar. The visual editor's controls and messages
// live here, so the editor has one surface that matches Slidev's own chrome.
const { isPresenter } = useNav()
const preset = ref<Preset>('night')
const editorLocked = ref(typeof document !== 'undefined' && document.documentElement.dataset.visualEditorLocked === 'true')
const showEditor = computed(() => editorUi.active && !isPresenter.value)
const message = computed(() => editorUi.failure || editorUi.notice)
const save = computed(() => ({
  saved: { icon: 'i-carbon:checkmark', label: 'Gemt' },
  unsaved: { icon: 'i-carbon:circle-dash', label: 'Ikke gemt endnu' },
  saving: { icon: 'i-carbon:renew animate-spin', label: 'Gemmer…' },
  failed: { icon: 'i-carbon:warning-alt', label: 'Ikke gemt' },
})[editorUi.save])

// Unsaved work and messages keep the bar visible instead of hiding with the nav.
watchEffect(() => {
  navPinned.value = showEditor.value && !editorLocked.value && (editorUi.save !== 'saved' || !!message.value)
})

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
  navPinned.value = false
})

function toggleEditorLock(event: MouseEvent) {
  editorLocked.value = !editorLocked.value
  document.documentElement.dataset.visualEditorLocked = String(editorLocked.value)
  document.dispatchEvent(new CustomEvent('syv-visual-editor-lock-change', { detail: editorLocked.value }))
  // Slidev suppresses navigation shortcuts while a button has focus.
  ;(event.currentTarget as HTMLButtonElement).blur()
}

// Slidev ignores shortcuts while a nav button has focus, so release it after a click.
function run(action: () => void, event: MouseEvent) {
  action()
  ;(event.currentTarget as HTMLButtonElement).blur()
}

function toggle() {
  const next: Preset = preset.value === 'paper' ? 'night' : 'paper'
  preset.value = next
  choosePreset(next)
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
  <template v-if="showEditor">
    <VerticalDivider />
    <button
      class="slidev-icon-btn syv-editor-lock-toggle"
      :aria-pressed="editorLocked"
      :title="editorLocked ? 'Lås redigering op' : 'Lås redigering'"
      @click="toggleEditorLock"
    >
      <span class="sr-only">{{ editorLocked ? 'Lås redigering op' : 'Lås redigering' }}</span>
      <div :class="editorLocked ? 'i-carbon-locked' : 'i-carbon-unlocked'" />
    </button>
    <template v-if="!editorLocked">
      <div class="syv-editor-save" :data-state="editorUi.save" role="status" :title="save.label">
        <div :class="save.icon" />
        <span>{{ save.label }}</span>
      </div>
      <button class="slidev-icon-btn" :class="{ disabled: !editorUi.canUndo }" :disabled="!editorUi.canUndo" title="Fortryd (Ctrl/Cmd+Z)" @click="run(editorUi.undo, $event)">
        <span class="sr-only">Fortryd</span>
        <div class="i-carbon:undo" />
      </button>
      <button class="slidev-icon-btn" :class="{ disabled: !editorUi.canRedo }" :disabled="!editorUi.canRedo" title="Gendan (Ctrl/Cmd+Shift+Z)" @click="run(editorUi.redo, $event)">
        <span class="sr-only">Gendan</span>
        <div class="i-carbon:redo" />
      </button>
    </template>
    <!-- Outside the nav, which moves and fades; a fixed popover above its centre. -->
    <Teleport to="body">
      <div
        v-if="message && !editorLocked"
        class="syv-editor-message bg-main border border-main rounded-md shadow-xl"
        :data-tone="editorUi.failure ? 'error' : 'info'"
        data-visual-editor
        :role="editorUi.failure ? 'alert' : 'status'"
      >
        <div :class="editorUi.failure ? 'i-carbon:warning-alt' : 'i-carbon:locked'" class="syv-editor-message-icon" />
        <span>{{ message }}</span>
        <button v-if="editorUi.failure" class="syv-editor-message-action border border-main rounded" @click="editorUi.discard()">Kassér</button>
      </div>
    </Teleport>
  </template>
</template>

<style>
.syv-editor-save {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: auto 0.5rem;
  font-size: 0.8rem;
  opacity: 0.75;
  white-space: nowrap;
}
.syv-editor-save[data-state='failed'] {
  color: #dc2626;
  opacity: 1;
}
.syv-editor-message {
  position: fixed;
  left: 50%;
  bottom: 4.25rem;
  transform: translateX(-50%);
  z-index: 2147483647;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  max-width: min(560px, calc(100vw - 2rem));
  padding: 0.6rem 0.8rem;
  font: 14px/1.4 system-ui, sans-serif;
}
.syv-editor-message-icon {
  flex: none;
  opacity: 0.7;
}
.syv-editor-message[data-tone='error'] .syv-editor-message-icon {
  color: #dc2626;
  opacity: 1;
}
.syv-editor-message-action {
  flex: none;
  padding: 0.2rem 0.7rem;
  cursor: pointer;
}
.syv-editor-message-action:hover {
  background: rgb(156 163 175 / 0.15);
}
</style>
