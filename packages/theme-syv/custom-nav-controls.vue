<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { navPinned } from '@slidev/client/state/index.ts'
import VerticalDivider from '@slidev/client/internals/VerticalDivider.vue'
import { choosePreset, type Preset } from './setup/preset'
import { editorUi } from './setup/visual-editor-ui'
import { type ElementKindName, elementKinds } from './setup/visual-elements'

// Slidev renders this inside its nav bar. The visual editor's controls and messages
// live here, so the editor has one surface that matches Slidev's own chrome.
const { isPresenter, currentLayout } = useNav()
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

// Routine autosave stays in the hoverable nav; failures and notices remain visible.
watchEffect(() => {
  navPinned.value = showEditor.value && !editorLocked.value && (editorUi.save === 'failed' || !!message.value || menuOpen.value)
})

// The + menu: one item per kind in visual-elements.ts. Elements go on slides written
// as HTML, which Slidev renders with the default layout (slide 1 defaults to cover).
const kinds = Object.keys(elementKinds) as ElementKindName[]
const menuOpen = ref(false)
const menuBusy = ref(false)
const menuError = ref('')
const menuRoot = ref<HTMLElement>()
const menuButton = ref<HTMLButtonElement>()
const fileInput = ref<HTMLInputElement>()
let fileKind: ElementKindName | undefined
const canInsert = computed(() => editorUi.canInsert && !editorLocked.value && currentLayout.value === 'default')
watch(canInsert, (can) => { if (!can) closeMenu() })

async function toggleMenu() {
  if (menuOpen.value) return closeMenu()
  if (!canInsert.value) return
  menuError.value = ''
  menuOpen.value = true
  await nextTick()
  menuRoot.value?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
}
// Slidev ignores its shortcuts while a nav button has focus, so focus leaves the menu.
function closeMenu() {
  menuOpen.value = false
  ;(document.activeElement as HTMLElement | null)?.blur()
}
function pick(kind: ElementKindName) {
  const accept = (elementKinds[kind] as { accept?: string }).accept
  if (!accept) return void insert(kind)
  fileKind = kind
  fileInput.value!.accept = accept
  fileInput.value!.click()
}
function onFile() {
  const file = fileInput.value?.files?.[0]
  if (fileInput.value) fileInput.value.value = ''
  if (file && fileKind) void insert(fileKind, file)
}
async function insert(kind: ElementKindName, file?: File) {
  menuError.value = ''
  menuBusy.value = true
  try {
    await editorUi.insert(kind, file)
    closeMenu()
  } catch (error) {
    menuError.value = error instanceof Error ? error.message : String(error)
  } finally { menuBusy.value = false }
}
function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && menuOpen.value) { closeMenu(); menuButton.value?.focus() }
}
function onOutside(event: PointerEvent) {
  if (menuOpen.value && !menuRoot.value?.contains(event.target as Node)) closeMenu()
}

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
  document.addEventListener('keydown', onMenuKeydown)
  document.addEventListener('pointerdown', onOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('syv-visual-editor-lock-change', syncEditorLock)
  document.removeEventListener('keydown', onMenuKeydown)
  document.removeEventListener('pointerdown', onOutside)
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
    <!-- Hidden, not removed, while locked: the bar keeps its width and the lock stays put. -->
    <div class="syv-editor-save" :class="{ 'syv-editor-concealed': editorLocked }" :data-state="editorUi.save" role="status" :title="save.label">
      <div :class="save.icon" />
      <span>{{ save.label }}</span>
    </div>
    <button class="slidev-icon-btn" :class="{ 'disabled': !editorUi.canUndo, 'syv-editor-concealed': editorLocked }" :disabled="!editorUi.canUndo" title="Fortryd (Ctrl/Cmd+Z)" @click="run(editorUi.undo, $event)">
      <span class="sr-only">Fortryd</span>
      <div class="i-carbon:undo" />
    </button>
    <button class="slidev-icon-btn" :class="{ 'disabled': !editorUi.canRedo, 'syv-editor-concealed': editorLocked }" :disabled="!editorUi.canRedo" title="Gendan (Ctrl/Cmd+Shift+Z)" @click="run(editorUi.redo, $event)">
      <span class="sr-only">Gendan</span>
      <div class="i-carbon:redo" />
    </button>
    <div ref="menuRoot" class="relative" :class="{ 'syv-editor-concealed': editorLocked }" data-visual-editor>
      <button
        ref="menuButton"
        class="slidev-icon-btn"
        :class="{ 'disabled': !canInsert }"
        :disabled="!canInsert"
        :title="currentLayout === 'default' ? 'Tilføj element' : 'Elementer kan kun tilføjes på slides skrevet som HTML'"
        aria-haspopup="menu"
        :aria-expanded="menuOpen"
        @click="toggleMenu"
      >
        <span class="sr-only">Tilføj element</span>
        <div class="i-carbon:add" />
      </button>
      <div v-if="menuOpen" class="syv-element-menu absolute bottom-full left-0 mb-2 min-w-40 rounded p-1 shadow-xl" role="menu" aria-label="Tilføj element">
        <button
          v-for="kind in kinds"
          :key="kind"
          class="syv-element-menu-item block w-full px-3 py-2 text-left"
          role="menuitem"
          :disabled="menuBusy"
          @click="pick(kind)"
        >{{ elementKinds[kind].label }}</button>
        <p v-if="menuBusy" class="px-3 py-1 text-sm opacity-70" role="status">Tilføjer…</p>
        <p v-if="menuError" class="max-w-56 px-3 py-1 text-sm syv-element-menu-error" role="alert">{{ menuError }}</p>
      </div>
      <input ref="fileInput" class="hidden" type="file" @change="onFile">
    </div>
    <!-- Outside the nav, which moves and fades; a fixed popover above its centre. -->
    <Teleport to="body">
      <Transition name="syv-editor-message">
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
      </Transition>
    </Teleport>
  </template>
</template>

<style>
/* The nav takes the deck's preset: its surface sits just off the slide background,
   with the preset's ink, rules and accent, and switches live with night/paper.
   (When Slidev docks the nav beside the side editor, it keeps Slidev's own look.) */
:root[data-preset] .slidev-nav-dock:not(.is-persistent) .slidev-nav-bar,
:root[data-preset] .syv-editor-message,
:root[data-preset] .syv-element-menu {
  background: var(--chrome-surface);
  color: var(--chrome-fg);
  /* No border: the surface and shadow set the bar off the slide. */
  border-width: 0;
  box-shadow: 0 10px 30px -12px color-mix(in srgb, var(--fg) 30%, transparent);
}
:root[data-preset] .slidev-nav-dock:not(.is-persistent) .slidev-nav-bar .slidev-icon-btn:hover,
:root[data-preset] .syv-editor-message-action:hover,
:root[data-preset] .syv-element-menu-item:hover,
:root[data-preset] .syv-element-menu-item:focus-visible {
  background: var(--surface-strong);
}
:root[data-preset] .syv-element-menu-item {
  color: inherit;
  border: 0;
  border-radius: 0.25rem;
  cursor: pointer;
}
:root[data-preset] .syv-element-menu-item:disabled {
  cursor: progress;
  opacity: 0.6;
}
:root[data-preset] .syv-element-menu-error {
  color: var(--danger);
}
:root[data-preset] .syv-element-menu-item:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: -2px;
}
:root[data-preset] .slidev-nav-dock:not(.is-persistent) .slidev-nav-bar .slidev-icon-btn:focus-visible {
  outline-color: var(--accent);
}
.syv-editor-concealed {
  visibility: hidden;
}
.syv-editor-save {
  display: flex;
  align-items: center;
  gap: 0.35rem;
  margin: auto 0.5rem;
  font-size: 0.8rem;
  opacity: 0.75;
  white-space: nowrap;
}
.syv-editor-save[data-state='saved'] > div {
  color: var(--accent, currentColor);
}
.syv-editor-save[data-state='failed'] {
  color: var(--danger, #dc2626);
  opacity: 1;
}
.syv-editor-message {
  position: fixed;
  left: 50%;
  bottom: 5rem;
  z-index: 2147483647;
  display: flex;
  align-items: center;
  gap: 0.6rem;
  max-width: min(560px, calc(100vw - 2rem));
  padding: 0.6rem 0.8rem;
  font: 14px/1.4 system-ui, sans-serif;
  transform: translateX(-50%);
}
.syv-editor-message-icon {
  flex: none;
  opacity: 0.7;
}
.syv-editor-message[data-tone='error'] .syv-editor-message-icon {
  color: var(--danger, #dc2626);
  opacity: 1;
}
.syv-editor-message-action {
  flex: none;
  padding: 0.2rem 0.7rem;
  border-color: var(--rule, currentColor);
  cursor: pointer;
}
/* Messages slide up with the nav they belong to. */
.syv-editor-message-enter-active,
.syv-editor-message-leave-active {
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s;
}
.syv-editor-message-enter-from,
.syv-editor-message-leave-to {
  opacity: 0;
  transform: translate(-50%, 0.75rem);
}
@media (prefers-reduced-motion: reduce) {
  .syv-editor-message-enter-active,
  .syv-editor-message-leave-active { transition: none; }
}
</style>
