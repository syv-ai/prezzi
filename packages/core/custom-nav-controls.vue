<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { navPinned } from '@slidev/client/state/index.ts'
import IconButton from '@slidev/client/internals/IconButton.vue'
import MenuButton from '@slidev/client/internals/MenuButton.vue'
import VerticalDivider from '@slidev/client/internals/VerticalDivider.vue'
import AudienceNavControls from './audience-nav-controls.vue'
import { editorUi } from './setup/visual-editor-ui'
import { createImagePrompt, failureMessage as imageFailureMessage } from './setup/image-prompt'
import { failureMessage } from './setup/visual-refusals'
import { type ElementKindName, elementKinds } from './setup/visual-elements'
import { type View, viewUrl } from './setup/views'
import { t } from './i18n'

// Slidev renders this inside its nav bar. The visual editor's controls and messages
// live here, so the editor has one surface that matches Slidev's own chrome.
const { isPresenter, currentLayout, currentSlideNo } = useNav()
// Stage view (`?stage`, the projector) is marked on <html> before anything renders.
const isStage = typeof document !== 'undefined' && 'prezziStage' in document.documentElement.dataset
const editorLocked = ref(typeof document !== 'undefined' && document.documentElement.dataset.visualEditorLocked === 'true')
const showEditor = computed(() => editorUi.active && !isPresenter.value)
const message = computed(() => editorUi.failure || editorUi.notice)
const save = computed(() => ({
  saved: { icon: 'i-carbon:checkmark', label: t.nav.save.saved },
  unsaved: { icon: 'i-carbon:circle-dash', label: t.nav.save.unsaved },
  saving: { icon: 'i-carbon:renew animate-spin', label: t.nav.save.saving },
  failed: { icon: 'i-carbon:warning-alt', label: t.nav.save.failed },
})[editorUi.save])

// Exports run on the dev server (setup/vite-plugins.ts, /__prezzi_export), so the
// menu exists only there: never in a build or an exported HTML file. Text is read through
// getters, so it is in the deck's language when shown.
const canExport = import.meta.env.DEV
const exports = [
  { format: 'html', label: 'HTML', get hint() { return t.nav.export.html } },
  { format: 'pdf', label: 'PDF', get hint() { return t.nav.export.pdf } },
  { format: 'pdf-clicks', get label() { return t.nav.export.pdfClicks }, get hint() { return t.nav.export.pdfClicksHint } },
  { format: 'pptx', label: 'PowerPoint', get hint() { return t.nav.export.pptx } },
] as const
const exportMenu = ref(false)
const exporting = ref<(typeof exports)[number] | null>(null)
const exportFailure = ref('')
const exportMessage = computed(() => exporting.value
  ? t.nav.export.progress(exporting.value.label)
  : exportFailure.value)

// The pop-out menu: the deck's other views at the current slide. In Holi a new window opens in
// the default browser (its deck frame hands window.open to the system); in a browser, a new tab.
const views: { view: View; readonly label: string; readonly hint: string }[] = [
  { view: 'presenter', get label() { return t.nav.views.presenter }, get hint() { return t.nav.views.presenterHint } },
  { view: 'stage', get label() { return t.nav.views.stage }, get hint() { return t.nav.views.stageHint } },
  { view: 'notes', get label() { return t.nav.views.notes }, get hint() { return t.nav.views.notesHint } },
]
const viewMenu = ref(false)
function openView(view: View, event: Event) {
  viewMenu.value = false
  window.open(viewUrl(view, currentSlideNo.value, location.origin, import.meta.env.BASE_URL), '_blank')
  // Slidev ignores its shortcuts while a nav button has focus.
  ;(event.currentTarget as HTMLElement | null)?.blur()
}

async function exportAs(choice: (typeof exports)[number]) {
  exportMenu.value = false
  if (exporting.value) return
  exportFailure.value = ''
  exporting.value = choice
  try {
    const response = await fetch(`${import.meta.env.BASE_URL}__prezzi_export?format=${choice.format}`, { headers: { 'x-prezzi-export': '1' } })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(body?.error ?? t.nav.export.serverAnswered(response.status))
    }
    const disposition = response.headers.get('content-disposition') ?? ''
    const name = decodeURIComponent(disposition.match(/filename\*=UTF-8''([^;]+)/)?.[1] ?? `slides.${choice.format === 'pdf-clicks' ? 'pdf' : choice.format}`)
    const url = URL.createObjectURL(await response.blob())
    // A download, not a navigation: Holi's deck frame allows it and asks where to save.
    const link = Object.assign(document.createElement('a'), { href: url, download: name })
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  }
  catch (error) {
    exportFailure.value = t.nav.export.failed(error instanceof Error ? error.message : String(error))
  }
  finally {
    exporting.value = null
  }
}

// The + menu: one item per kind in visual-elements.ts. Elements go on slides written
// as HTML, which Slidev renders with the default layout (slide 1 defaults to cover).
const allKinds = Object.keys(elementKinds) as ElementKindName[]
const kinds = computed(() => currentLayout.value === 'default' ? allKinds : [])
const menuOpen = ref(false)
const menuBusy = ref(false)
const menuError = ref('')
const menuRoot = ref<HTMLElement>()
const menuButton = ref<HTMLButtonElement>()
const fileInput = ref<HTMLInputElement>()
let fileKind: ElementKindName | undefined
// "Image from prompt": the menu turns into a prompt field; the generation's progress,
// errors, retry and cancel show in the message above the nav (setup/image-prompt.ts).
const imagePrompt = createImagePrompt({
  fetch: (...args) => fetch(...args),
  insert: (kind, input) => editorUi.insert(kind, input),
  currentSlide: () => currentSlideNo.value,
  base: import.meta.env.BASE_URL,
})
const promptKind = ref<ElementKindName>()
const promptText = ref('')
const promptField = ref<HTMLTextAreaElement>()
const isPrompt = (kind: ElementKindName) => 'prompt' in elementKinds[kind]
const imageBusy = computed(() => imagePrompt.phase === 'generating' || imagePrompt.phase === 'inserting')
const imageMessage = computed(() => imagePrompt.phase === 'generating'
  ? t.image.generating
  : imagePrompt.phase === 'inserting' ? t.image.inserting : imagePrompt.message)
const canInsert = computed(() => editorUi.canInsert && !editorLocked.value)
watch(canInsert, (can) => { if (!can) closeMenu() })

async function toggleMenu() {
  if (menuOpen.value) return closeMenu()
  if (!canInsert.value) return
  menuError.value = ''
  promptKind.value = undefined
  menuOpen.value = true
  if (kinds.value.some(isPrompt)) void imagePrompt.check()
  await nextTick()
  menuRoot.value?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
}
// Slidev ignores its shortcuts while a nav button has focus, so focus leaves the menu.
function closeMenu() {
  menuOpen.value = false
  ;(document.activeElement as HTMLElement | null)?.blur()
}
async function pick(kind: ElementKindName) {
  if (isPrompt(kind)) {
    menuError.value = ''
    const status = await imagePrompt.check()
    if (!status.configured) {
      menuError.value = status.problem ? `${imageFailureMessage('config')} (${status.problem})` : imageFailureMessage('not-configured')
      return
    }
    promptKind.value = kind
    await nextTick()
    promptField.value?.focus()
    return
  }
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
    menuError.value = failureMessage(t.nav.add.action, error)
  } finally { menuBusy.value = false }
}
function submitPrompt() {
  const kind = promptKind.value
  if (!kind || !promptText.value.trim() || imageBusy.value) return
  closeMenu()
  void imagePrompt.generate(kind, promptText.value).then(() => {
    if (imagePrompt.phase === 'idle') promptText.value = ''
  })
}
function onPromptKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); submitPrompt() }
}
function retryImage(event: MouseEvent) {
  ;(event.currentTarget as HTMLButtonElement).blur()
  const kind = allKinds.find(isPrompt)
  if (kind) void imagePrompt.retry(kind)
}
function onMenuKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && menuOpen.value) { closeMenu(); menuButton.value?.focus() }
}
function onOutside(event: PointerEvent) {
  if (menuOpen.value && !menuRoot.value?.contains(event.target as Node)) closeMenu()
}

// Formatting for the text being edited. The controls never take focus (mousedown is
// prevented), so the text keeps its selection. The colour picker does take focus: while
// it is open the editor keeps the selected characters, previews each colour on them as
// it changes, and saves the colour on change (or, if the browser sent none, on close).
const formatting = computed(() => showEditor.value && !editorLocked.value && editorUi.format.available)
const marks = [
  { mark: 'strong', icon: 'i-carbon:text-bold', get label() { return t.nav.format.bold } },
  { mark: 'em', icon: 'i-carbon:text-italic', get label() { return t.nav.format.italic } },
  { mark: 'u', icon: 'i-carbon:text-underline', get label() { return t.nav.format.underline } },
  { mark: 's', icon: 'i-carbon:text-strikethrough', get label() { return t.nav.format.strikethrough } },
] as const
const sizes = [
  { get label() { return t.nav.format.small }, value: '0.75em' },
  { get label() { return t.nav.format.normal }, value: null },
  { get label() { return t.nav.format.large }, value: '1.25em' },
  { get label() { return t.nav.format.larger }, value: '1.5em' },
  { get label() { return t.nav.format.largest }, value: '2em' },
] as const
// prezzi tokens, so a coloured word follows whatever theme the deck uses.
const colors = [
  { get label() { return t.nav.format.default }, value: null, swatch: 'var(--prezzi-fg)' },
  { get label() { return t.nav.format.accent }, value: 'var(--prezzi-accent)', swatch: 'var(--prezzi-accent)' },
  { get label() { return t.nav.format.subtitle }, value: 'var(--prezzi-subtitle)', swatch: 'var(--prezzi-subtitle)' },
  { get label() { return t.nav.format.muted }, value: 'var(--prezzi-muted)', swatch: 'var(--prezzi-muted)' },
] as const
const formatMenu = ref(false)
const formatRoot = ref<HTMLElement>()
watch(formatting, (on) => { if (!on) formatMenu.value = false })
watch(formatMenu, (open) => { if (!open) editorUi.colorPicker.close() })
function keepSelection(event: MouseEvent) {
  if (!(event.target instanceof HTMLInputElement)) event.preventDefault()
}
const pickerColor = (event: Event) => (event.target as HTMLInputElement).value
function onCustomColor(event: Event) {
  editorUi.applyFormat({ color: pickerColor(event) })
}
function onPickerBlur(event: FocusEvent) {
  editorUi.colorPicker.close(event.relatedTarget)
}
function onFormatOutside(event: PointerEvent) {
  if (formatMenu.value && !formatRoot.value?.contains(event.target as Node)) formatMenu.value = false
}

// Routine autosave stays in the hoverable nav; failures, notices, the + menu, the
// formatting controls and exports remain visible.
watchEffect(() => {
  navPinned.value = showEditor.value && !editorLocked.value && (editorUi.save === 'failed' || !!message.value || menuOpen.value || formatting.value)
    || !!exportMessage.value || (showEditor.value && imagePrompt.phase !== 'idle')
})

const syncEditorLock = (event?: Event) => {
  editorLocked.value = event
    ? (event as CustomEvent<boolean>).detail
    : document.documentElement.dataset.visualEditorLocked === 'true'
}

onMounted(() => {
  syncEditorLock()
  document.addEventListener('prezzi-visual-editor-lock-change', syncEditorLock)
  document.addEventListener('keydown', onMenuKeydown)
  document.addEventListener('pointerdown', onOutside)
  document.addEventListener('pointerdown', onFormatOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('prezzi-visual-editor-lock-change', syncEditorLock)
  document.removeEventListener('keydown', onMenuKeydown)
  document.removeEventListener('pointerdown', onOutside)
  document.removeEventListener('pointerdown', onFormatOutside)
  navPinned.value = false
})

function toggleEditorLock(event: MouseEvent) {
  editorLocked.value = !editorLocked.value
  document.documentElement.dataset.visualEditorLocked = String(editorLocked.value)
  document.dispatchEvent(new CustomEvent('prezzi-visual-editor-lock-change', { detail: editorLocked.value }))
  // Slidev suppresses navigation shortcuts while a button has focus.
  ;(event.currentTarget as HTMLButtonElement).blur()
}

// Slidev ignores shortcuts while a nav button has focus, so release it after a click.
function run(action: () => void, event: MouseEvent) {
  action()
  ;(event.currentTarget as HTMLButtonElement).blur()
}

// Starts the deck's dev server afresh, as closing and reopening the deck would;
// Vite's client reloads the page once the server is back.
const restarting = ref(false)
async function restart(event: MouseEvent) {
  ;(event.currentTarget as HTMLButtonElement).blur()
  restarting.value = true
  await fetch('/__pi_visual_edit/restart', { method: 'POST' }).catch(() => {})
  setTimeout(() => location.reload(), 15_000)
}
</script>

<template>
  <!-- One export at a time: while one runs there is no menu to open, only its progress. -->
  <IconButton v-if="canExport && exporting" :title="t.nav.export.running(exporting.label)" disabled>
    <div class="i-carbon:renew animate-spin" />
  </IconButton>
  <MenuButton v-else-if="canExport" v-model="exportMenu">
    <template #button="{ value }">
      <IconButton :title="t.nav.export.button" :active="value">
        <div class="i-carbon:download" />
      </IconButton>
    </template>
    <template #menu>
      <div class="prezzi-export-menu">
        <button v-for="choice in exports" :key="choice.format" class="prezzi-export-choice" @click="exportAs(choice)">
          <span>{{ choice.label }}</span>
          <span class="prezzi-export-hint">{{ choice.hint }}</span>
        </button>
      </div>
    </template>
  </MenuButton>
  <MenuButton v-if="canExport" v-model="viewMenu">
    <template #button="{ value }">
      <IconButton :title="t.nav.views.button" :active="value">
        <div class="i-carbon:launch" />
      </IconButton>
    </template>
    <template #menu>
      <div class="prezzi-export-menu">
        <button v-for="choice in views" :key="choice.view" class="prezzi-export-choice" @click="openView(choice.view, $event)">
          <span>{{ choice.label }}</span>
          <span class="prezzi-export-hint">{{ choice.hint }}</span>
        </button>
      </div>
    </template>
  </MenuButton>
  <Teleport v-if="canExport" to="body">
    <Transition name="prezzi-editor-message">
      <div
        v-if="exportMessage"
        class="prezzi-editor-message bg-main border border-main rounded-md shadow-xl"
        :data-tone="exporting ? 'info' : 'error'"
        :role="exporting ? 'status' : 'alert'"
      >
        <div :class="exporting ? 'i-carbon:renew animate-spin' : 'i-carbon:warning-alt'" class="prezzi-editor-message-icon" />
        <span class="prezzi-export-text">{{ exportMessage }}</span>
        <button v-if="!exporting" class="prezzi-editor-message-action border border-main rounded" @click="exportFailure = ''">{{ t.nav.close }}</button>
      </div>
    </Transition>
  </Teleport>
  <AudienceNavControls v-if="!isPresenter && !isStage" :locked="editorLocked" />
  <template v-if="showEditor">
    <VerticalDivider />
    <button
      class="slidev-icon-btn"
      :class="{ disabled: restarting || editorUi.save === 'saving' }"
      :disabled="restarting || editorUi.save === 'saving'"
      :title="restarting ? t.nav.restart.restarting : t.nav.restart.title"
      @click="restart"
    >
      <span class="sr-only">{{ t.nav.restart.label }}</span>
      <div :class="restarting ? 'i-carbon:renew animate-spin' : 'i-carbon:restart'" />
    </button>
    <button
      class="slidev-icon-btn prezzi-editor-lock-toggle"
      :aria-pressed="editorLocked"
      :title="editorLocked ? t.nav.lock.unlock : t.nav.lock.lock"
      @click="toggleEditorLock"
    >
      <span class="sr-only">{{ editorLocked ? t.nav.lock.unlock : t.nav.lock.lock }}</span>
      <div :class="editorLocked ? 'i-carbon-locked' : 'i-carbon-unlocked'" />
    </button>
    <!-- Hidden, not removed, while locked: the bar keeps its width and the lock stays put. -->
    <!-- An icon of fixed width: a label that changes length would move the centred bar under the pointer. -->
    <div class="prezzi-editor-save" :class="{ 'prezzi-editor-concealed': editorLocked }" :data-state="editorUi.save" role="status" :title="save.label" :aria-label="save.label">
      <div :class="save.icon" aria-hidden="true" />
      <span class="sr-only">{{ save.label }}</span>
    </div>
    <button class="slidev-icon-btn" :class="{ 'disabled': !editorUi.canUndo, 'prezzi-editor-concealed': editorLocked }" :disabled="!editorUi.canUndo" :title="t.nav.undo.title" @click="run(editorUi.undo, $event)">
      <span class="sr-only">{{ t.nav.undo.label }}</span>
      <div class="i-carbon:undo" />
    </button>
    <button class="slidev-icon-btn" :class="{ 'disabled': !editorUi.canRedo, 'prezzi-editor-concealed': editorLocked }" :disabled="!editorUi.canRedo" :title="t.nav.redo.title" @click="run(editorUi.redo, $event)">
      <span class="sr-only">{{ t.nav.redo.label }}</span>
      <div class="i-carbon:redo" />
    </button>
    <!-- Shown only while text is being edited; the controls format its selected characters. -->
    <div v-if="formatting" ref="formatRoot" class="prezzi-format-controls relative" data-visual-editor role="toolbar" :aria-label="t.nav.format.toolbar" @mousedown="keepSelection">
      <VerticalDivider />
      <button
        v-for="item in marks"
        :key="item.mark"
        class="slidev-icon-btn"
        :class="{ 'prezzi-format-active': editorUi.format[item.mark] }"
        :aria-pressed="editorUi.format[item.mark]"
        :title="item.label"
        :data-format="item.mark"
        @click="editorUi.applyFormat({ mark: item.mark })"
      >
        <span class="sr-only">{{ item.label }}</span>
        <div :class="item.icon" />
      </button>
      <button
        class="slidev-icon-btn"
        :class="{ 'prezzi-format-active': editorUi.format.fontSize || editorUi.format.color }"
        :title="t.nav.format.menu"
        aria-haspopup="menu"
        :aria-expanded="formatMenu"
        data-format="menu"
        @click="formatMenu = !formatMenu"
      >
        <span class="sr-only">{{ t.nav.format.menu }}</span>
        <div class="i-carbon:text-color" />
      </button>
      <div v-if="formatMenu" class="prezzi-element-menu prezzi-format-menu absolute bottom-full right-0 mb-2 rounded p-2 shadow-xl" role="menu" :aria-label="t.nav.format.menu">
        <p class="prezzi-format-heading">{{ t.nav.format.size }}</p>
        <div class="prezzi-format-row">
          <button
            v-for="size in sizes"
            :key="size.label"
            class="prezzi-element-menu-item prezzi-format-choice"
            :class="{ 'prezzi-format-active': (editorUi.format.fontSize || null) === size.value }"
            role="menuitemradio"
            :aria-checked="(editorUi.format.fontSize || null) === size.value"
            :data-font-size="size.value ?? ''"
            @click="editorUi.applyFormat({ fontSize: size.value })"
          >{{ size.label }}</button>
        </div>
        <p class="prezzi-format-heading">{{ t.nav.format.colour }}</p>
        <div class="prezzi-format-row">
          <button
            v-for="color in colors"
            :key="color.label"
            class="prezzi-element-menu-item prezzi-format-choice"
            :class="{ 'prezzi-format-active': (editorUi.format.color || null) === color.value }"
            role="menuitemradio"
            :aria-checked="(editorUi.format.color || null) === color.value"
            :data-color="color.value ?? ''"
            @click="editorUi.applyFormat({ color: color.value })"
          ><span class="prezzi-format-swatch" :style="{ background: color.swatch }" />{{ color.label }}</button>
          <label class="prezzi-element-menu-item prezzi-format-choice" :title="t.nav.format.otherTitle">
            <input
              class="prezzi-format-picker"
              type="color"
              :value="editorUi.format.color.startsWith('#') ? editorUi.format.color : '#0d9488'"
              @pointerdown="editorUi.colorPicker.open()"
              @focus="editorUi.colorPicker.open()"
              @input="editorUi.colorPicker.preview(pickerColor($event))"
              @change="onCustomColor"
              @blur="onPickerBlur"
            >
            {{ t.nav.format.other }}
          </label>
        </div>
      </div>
    </div>
    <div ref="menuRoot" class="relative" :class="{ 'prezzi-editor-concealed': editorLocked }" data-visual-editor>
      <button
        ref="menuButton"
        class="slidev-icon-btn"
        :class="{ 'disabled': !canInsert }"
        :disabled="!canInsert"
        :title="currentLayout === 'default' ? t.nav.add.label : t.nav.add.slide"
        aria-haspopup="menu"
        :aria-expanded="menuOpen"
        @click="toggleMenu"
      >
        <span class="sr-only">{{ t.nav.add.label }}</span>
        <div class="i-carbon:add" />
      </button>
      <div v-if="menuOpen" class="prezzi-element-menu absolute bottom-full mb-2 min-w-40 rounded p-1 shadow-xl" :class="promptKind ? 'right-0' : 'left-0'" role="menu" :aria-label="t.nav.add.label">
        <form v-if="promptKind" class="prezzi-image-prompt" @submit.prevent="submitPrompt">
          <label class="prezzi-image-prompt-label" for="prezzi-image-prompt">{{ elementKinds[promptKind].label }}</label>
          <textarea
            id="prezzi-image-prompt"
            ref="promptField"
            v-model="promptText"
            class="prezzi-image-prompt-field rounded"
            rows="3"
            maxlength="2000"
            :placeholder="t.nav.add.placeholder"
            @keydown="onPromptKeydown"
          />
          <div class="prezzi-image-prompt-actions">
            <button type="button" class="prezzi-editor-message-action border border-main rounded" @click="promptKind = undefined">{{ t.nav.add.back }}</button>
            <button type="submit" class="prezzi-editor-message-action border border-main rounded" :disabled="!promptText.trim() || imageBusy">{{ t.nav.add.generate }}</button>
          </div>
          <p v-if="imagePrompt.status?.model" class="prezzi-image-prompt-hint">{{ imagePrompt.status.model }}</p>
        </form>
        <template v-else>
          <button
            class="prezzi-element-menu-item block w-full px-3 py-2 text-left"
            role="menuitem"
            :disabled="menuBusy || editorUi.save === 'saving'"
            @click="closeMenu(); editorUi.insertSlide()"
          >
            {{ t.nav.add.slide }}
          </button>
          <button
            v-for="kind in kinds"
            :key="kind"
            class="prezzi-element-menu-item block w-full px-3 py-2 text-left"
            role="menuitem"
            :disabled="menuBusy || (isPrompt(kind) && imageBusy)"
            @click="pick(kind)"
          >
            {{ elementKinds[kind].label }}
            <span v-if="isPrompt(kind) && imageBusy" class="prezzi-element-menu-hint">{{ t.nav.add.generating }}</span>
            <span v-else-if="isPrompt(kind) && imagePrompt.status?.configured === false" class="prezzi-element-menu-hint">{{ t.nav.add.noModel }}</span>
          </button>
        </template>
        <p v-if="menuBusy" class="px-3 py-1 text-sm opacity-70" role="status">{{ t.nav.add.adding }}</p>
        <p v-if="menuError" class="max-w-72 px-3 py-1 text-sm prezzi-element-menu-error" role="alert">{{ menuError }}</p>
      </div>
      <input ref="fileInput" class="hidden" type="file" @change="onFile">
    </div>
    <!-- Outside the nav, which moves and fades; a fixed popover above its centre. -->
    <Teleport to="body">
      <Transition name="prezzi-editor-message">
      <div
        v-if="message && !editorLocked"
        class="prezzi-editor-message bg-main border border-main rounded-md shadow-xl"
        :data-tone="editorUi.failure ? 'error' : 'info'"
        data-visual-editor
        :role="editorUi.failure ? 'alert' : 'status'"
      >
        <div :class="editorUi.failure ? 'i-carbon:warning-alt' : 'i-carbon:locked'" class="prezzi-editor-message-icon" />
        <span>{{ message }}</span>
        <button v-if="editorUi.failure" class="prezzi-editor-message-action border border-main rounded" @click="editorUi.discard()">{{ t.nav.discard }}</button>
      </div>
      </Transition>
      <Transition name="prezzi-editor-message">
        <div
          v-if="imageMessage"
          class="prezzi-editor-message bg-main border border-main rounded-md shadow-xl"
          :data-tone="imagePrompt.phase === 'failed' ? 'error' : 'info'"
          data-visual-editor
          data-image-prompt
          :role="imagePrompt.phase === 'failed' ? 'alert' : 'status'"
        >
          <div :class="imagePrompt.phase === 'failed' ? 'i-carbon:warning-alt' : 'i-carbon:renew animate-spin'" class="prezzi-editor-message-icon" />
          <span class="prezzi-export-text">{{ imageMessage }}</span>
          <button v-if="imagePrompt.phase === 'generating'" class="prezzi-editor-message-action border border-main rounded" @click="imagePrompt.cancel()">{{ t.nav.cancel }}</button>
          <template v-if="imagePrompt.phase === 'failed'">
            <button class="prezzi-editor-message-action border border-main rounded" @click="retryImage">{{ t.nav.retry }}</button>
            <button class="prezzi-editor-message-action border border-main rounded" @click="imagePrompt.dismiss()">{{ t.nav.close }}</button>
          </template>
        </div>
      </Transition>
    </Teleport>
  </template>
</template>

<style>
/* The nav takes the deck's prezzi tokens: its surface sits just off the slide background,
   with the theme's ink, rules and accent. :root lifts these above Slidev's own nav rules.
   (When Slidev docks the nav beside the side editor, it keeps Slidev's own look.) */
:root .slidev-nav-dock:not(.is-persistent) .slidev-nav-bar,
:root .prezzi-editor-message,
:root .prezzi-element-menu {
  background: var(--prezzi-chrome-surface);
  color: var(--prezzi-chrome-fg);
  /* No border: the surface and shadow set the bar off the slide. */
  border-width: 0;
  box-shadow: 0 10px 30px -12px color-mix(in srgb, var(--prezzi-fg) 30%, transparent);
}
:root .slidev-nav-dock:not(.is-persistent) .slidev-nav-bar .slidev-icon-btn:hover,
:root .prezzi-editor-message-action:hover,
:root .prezzi-element-menu-item:hover,
:root .prezzi-element-menu-item:focus-visible {
  background: var(--prezzi-surface-strong);
}
:root .prezzi-element-menu-item {
  color: inherit;
  border: 0;
  border-radius: 0.25rem;
  cursor: pointer;
}
:root .prezzi-element-menu-item:disabled {
  cursor: progress;
  opacity: 0.6;
}
:root .prezzi-element-menu-error {
  color: var(--prezzi-danger);
}
:root .prezzi-element-menu-item:focus-visible {
  outline: 2px solid var(--prezzi-accent);
  outline-offset: -2px;
}
:root .slidev-nav-dock:not(.is-persistent) .slidev-nav-bar .slidev-icon-btn:focus-visible {
  outline-color: var(--prezzi-accent);
}
.prezzi-element-menu-hint {
  display: block;
  font-size: 12px;
  opacity: 0.65;
}
.prezzi-image-prompt {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: min(22rem, calc(100vw - 2rem));
  padding: 0.5rem;
  font: 14px/1.4 system-ui, sans-serif;
}
.prezzi-image-prompt-label {
  font-weight: 600;
}
.prezzi-image-prompt-field {
  width: 100%;
  resize: vertical;
  padding: 0.4rem 0.5rem;
  color: inherit;
  background: var(--prezzi-surface-strong, rgba(127, 127, 127, 0.12));
  border: 1px solid var(--prezzi-rule, rgba(127, 127, 127, 0.4));
  font: inherit;
}
.prezzi-image-prompt-field:focus-visible {
  outline: 2px solid var(--prezzi-accent, currentColor);
  outline-offset: -1px;
}
.prezzi-image-prompt-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}
.prezzi-image-prompt-actions button:disabled {
  opacity: 0.5;
  cursor: default;
}
.prezzi-image-prompt-hint {
  margin: 0;
  font-size: 12px;
  opacity: 0.6;
}
.prezzi-export-menu {
  display: flex;
  flex-direction: column;
  min-width: 15rem;
}
.prezzi-export-choice {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 0.4rem 0.9rem;
  font: 14px/1.35 system-ui, sans-serif;
  text-align: left;
  cursor: pointer;
}
.prezzi-export-choice:hover {
  background: var(--prezzi-surface-strong, rgba(127, 127, 127, 0.15));
}
.prezzi-export-hint {
  font-size: 12px;
  opacity: 0.65;
}
.prezzi-export-text {
  white-space: pre-line;
}
.prezzi-editor-concealed {
  visibility: hidden;
}
.prezzi-format-controls {
  display: flex;
  align-items: center;
}
.prezzi-format-active {
  color: var(--prezzi-accent, currentColor);
  background: var(--prezzi-surface-strong, rgba(127, 127, 127, 0.15));
}
.prezzi-format-menu {
  width: 19rem;
}
.prezzi-format-heading {
  margin: 0.2rem 0.3rem;
  font: 600 11px/1.4 system-ui, sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.6;
}
.prezzi-format-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem;
  margin-bottom: 0.3rem;
}
.prezzi-format-choice {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.5rem;
  font: 13px/1.4 system-ui, sans-serif;
}
.prezzi-format-swatch {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 30%, transparent);
}
.prezzi-format-picker {
  width: 1.1rem;
  height: 1.1rem;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.prezzi-editor-save {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  padding: 0.25rem;
  opacity: 0.75;
}
@media (min-width: 768px) {
  .prezzi-editor-save { padding: 0.5rem; }
}
.prezzi-editor-save[data-state='saved'] > div {
  color: var(--prezzi-accent, currentColor);
}
.prezzi-editor-save[data-state='failed'] {
  color: var(--prezzi-danger, #dc2626);
  opacity: 1;
}
.prezzi-editor-message {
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
.prezzi-editor-message-icon {
  flex: none;
  opacity: 0.7;
}
.prezzi-editor-message[data-tone='error'] .prezzi-editor-message-icon {
  color: var(--prezzi-danger, #dc2626);
  opacity: 1;
}
.prezzi-editor-message-action {
  flex: none;
  padding: 0.2rem 0.7rem;
  border-color: var(--prezzi-rule, currentColor);
  cursor: pointer;
}
/* Messages slide up with the nav they belong to. */
.prezzi-editor-message-enter-active,
.prezzi-editor-message-leave-active {
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.2s;
}
.prezzi-editor-message-enter-from,
.prezzi-editor-message-leave-to {
  opacity: 0;
  transform: translate(-50%, 0.75rem);
}
@media (prefers-reduced-motion: reduce) {
  .prezzi-editor-message-enter-active,
  .prezzi-editor-message-leave-active { transition: none; }
}
</style>
