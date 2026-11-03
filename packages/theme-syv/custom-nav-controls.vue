<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, watchEffect } from 'vue'
import { useNav } from '@slidev/client/composables/useNav.ts'
import { navPinned } from '@slidev/client/state/index.ts'
import IconButton from '@slidev/client/internals/IconButton.vue'
import MenuButton from '@slidev/client/internals/MenuButton.vue'
import VerticalDivider from '@slidev/client/internals/VerticalDivider.vue'
import AudienceNavControls from './audience-nav-controls.vue'
import { choosePreset, type Preset } from './setup/preset'
import { editorUi } from './setup/visual-editor-ui'
import { createImagePrompt, failureMessage as imageFailureMessage } from './setup/image-prompt'
import { failureMessage } from './setup/visual-refusals'
import { type ElementKindName, elementKinds } from './setup/visual-elements'
import { type View, viewUrl } from './setup/views'

// Slidev renders this inside its nav bar. The visual editor's controls and messages
// live here, so the editor has one surface that matches Slidev's own chrome.
const { isPresenter, currentLayout, currentSlideNo } = useNav()
// Stage view (`?stage`, the projector) is marked on <html> before anything renders.
const isStage = typeof document !== 'undefined' && 'syvStage' in document.documentElement.dataset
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

// Exports run on the dev server (setup/vite-plugins.ts, /__syv_export), so the
// menu exists only there: never in a build or an exported HTML file.
const canExport = import.meta.env.DEV
const exports = [
  { format: 'html', label: 'HTML', hint: 'Én fil, beholder animationer' },
  { format: 'pdf', label: 'PDF', hint: 'Én side pr. slide' },
  { format: 'pdf-clicks', label: 'PDF med klik-trin', hint: 'Én side pr. klik' },
  { format: 'pptx', label: 'PowerPoint', hint: 'Slides som billeder, med noter' },
] as const
const exportMenu = ref(false)
const exporting = ref<(typeof exports)[number] | null>(null)
const exportFailure = ref('')
const exportMessage = computed(() => exporting.value
  ? `Eksporterer ${exporting.value.label} … det tager typisk et halvt til et helt minut.`
  : exportFailure.value)

// The pop-out menu: the deck's other views at the current slide. In Holi a new window opens in
// the default browser (its deck frame hands window.open to the system); in a browser, a new tab.
const views: { view: View; label: string; hint: string }[] = [
  { view: 'presenter', label: 'Præsentationsvisning', hint: 'Noter, næste slide og publikum' },
  { view: 'stage', label: 'Slides', hint: 'Til projektoren — gør vinduet fuldskærm' },
  { view: 'notes', label: 'Noter', hint: 'Kun noterne' },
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
    const response = await fetch(`${import.meta.env.BASE_URL}__syv_export?format=${choice.format}`, { headers: { 'x-syv-export': '1' } })
    if (!response.ok) {
      const body = await response.json().catch(() => null)
      throw new Error(body?.error ?? `Serveren svarede ${response.status}`)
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
    exportFailure.value = `Eksporten fejlede: ${error instanceof Error ? error.message : String(error)}`
  }
  finally {
    exporting.value = null
  }
}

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
// "Billede fra prompt": the menu turns into a prompt field; the generation's progress,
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
  ? 'Genererer billedet … det tager typisk 5–30 sekunder.'
  : imagePrompt.phase === 'inserting' ? 'Indsætter billedet …' : imagePrompt.message)
const canInsert = computed(() => editorUi.canInsert && !editorLocked.value && currentLayout.value === 'default')
watch(canInsert, (can) => { if (!can) closeMenu() })

async function toggleMenu() {
  if (menuOpen.value) return closeMenu()
  if (!canInsert.value) return
  menuError.value = ''
  promptKind.value = undefined
  menuOpen.value = true
  if (kinds.some(isPrompt)) void imagePrompt.check()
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
    menuError.value = failureMessage('tilføje elementet', error)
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
  const kind = kinds.find(isPrompt)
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
  { mark: 'strong', icon: 'i-carbon:text-bold', label: 'Fed (Ctrl/Cmd+B)' },
  { mark: 'em', icon: 'i-carbon:text-italic', label: 'Kursiv (Ctrl/Cmd+I)' },
  { mark: 'u', icon: 'i-carbon:text-underline', label: 'Understreget (Ctrl/Cmd+U)' },
  { mark: 's', icon: 'i-carbon:text-strikethrough', label: 'Gennemstreget (Ctrl/Cmd+Shift+X)' },
] as const
const sizes = [
  { label: 'Lille', value: '0.75em' },
  { label: 'Normal', value: null },
  { label: 'Stor', value: '1.25em' },
  { label: 'Større', value: '1.5em' },
  { label: 'Størst', value: '2em' },
] as const
// Theme tokens, so a coloured word follows the night/paper preset.
const colors = [
  { label: 'Standard', value: null, swatch: 'var(--fg)' },
  { label: 'Accent', value: 'var(--accent)', swatch: 'var(--accent)' },
  { label: 'Undertekst', value: 'var(--subtitle)', swatch: 'var(--subtitle)' },
  { label: 'Dæmpet', value: 'var(--muted)', swatch: 'var(--muted)' },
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
  const current = document.documentElement.getAttribute('data-preset')
  preset.value = current === 'paper' ? 'paper' : 'night'
  syncEditorLock()
  document.addEventListener('syv-visual-editor-lock-change', syncEditorLock)
  document.addEventListener('keydown', onMenuKeydown)
  document.addEventListener('pointerdown', onOutside)
  document.addEventListener('pointerdown', onFormatOutside)
})

onBeforeUnmount(() => {
  document.removeEventListener('syv-visual-editor-lock-change', syncEditorLock)
  document.removeEventListener('keydown', onMenuKeydown)
  document.removeEventListener('pointerdown', onOutside)
  document.removeEventListener('pointerdown', onFormatOutside)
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

// Starts the deck's dev server afresh, as closing and reopening the deck would;
// Vite's client reloads the page once the server is back.
const restarting = ref(false)
async function restart(event: MouseEvent) {
  ;(event.currentTarget as HTMLButtonElement).blur()
  restarting.value = true
  await fetch('/__pi_visual_edit/restart', { method: 'POST' }).catch(() => {})
  setTimeout(() => location.reload(), 15_000)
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
  <!-- One export at a time: while one runs there is no menu to open, only its progress. -->
  <IconButton v-if="canExport && exporting" :title="`Eksporterer ${exporting.label} …`" disabled>
    <div class="i-carbon:renew animate-spin" />
  </IconButton>
  <MenuButton v-else-if="canExport" v-model="exportMenu">
    <template #button="{ value }">
      <IconButton title="Eksportér" :active="value">
        <div class="i-carbon:download" />
      </IconButton>
    </template>
    <template #menu>
      <div class="syv-export-menu">
        <button v-for="choice in exports" :key="choice.format" class="syv-export-choice" @click="exportAs(choice)">
          <span>{{ choice.label }}</span>
          <span class="syv-export-hint">{{ choice.hint }}</span>
        </button>
      </div>
    </template>
  </MenuButton>
  <MenuButton v-if="canExport" v-model="viewMenu">
    <template #button="{ value }">
      <IconButton title="Åbn visning" :active="value">
        <div class="i-carbon:launch" />
      </IconButton>
    </template>
    <template #menu>
      <div class="syv-export-menu">
        <button v-for="choice in views" :key="choice.view" class="syv-export-choice" @click="openView(choice.view, $event)">
          <span>{{ choice.label }}</span>
          <span class="syv-export-hint">{{ choice.hint }}</span>
        </button>
      </div>
    </template>
  </MenuButton>
  <Teleport v-if="canExport" to="body">
    <Transition name="syv-editor-message">
      <div
        v-if="exportMessage"
        class="syv-editor-message bg-main border border-main rounded-md shadow-xl"
        :data-tone="exporting ? 'info' : 'error'"
        :role="exporting ? 'status' : 'alert'"
      >
        <div :class="exporting ? 'i-carbon:renew animate-spin' : 'i-carbon:warning-alt'" class="syv-editor-message-icon" />
        <span class="syv-export-text">{{ exportMessage }}</span>
        <button v-if="!exporting" class="syv-editor-message-action border border-main rounded" @click="exportFailure = ''">Luk</button>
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
      :title="restarting ? 'Genstarter…' : 'Genstart præsentationen (læser slides.md og opsætningen igen)'"
      @click="restart"
    >
      <span class="sr-only">Genstart præsentationen</span>
      <div :class="restarting ? 'i-carbon:renew animate-spin' : 'i-carbon:restart'" />
    </button>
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
    <!-- An icon of fixed width: a label that changes length would move the centred bar under the pointer. -->
    <div class="syv-editor-save" :class="{ 'syv-editor-concealed': editorLocked }" :data-state="editorUi.save" role="status" :title="save.label" :aria-label="save.label">
      <div :class="save.icon" aria-hidden="true" />
      <span class="sr-only">{{ save.label }}</span>
    </div>
    <button class="slidev-icon-btn" :class="{ 'disabled': !editorUi.canUndo, 'syv-editor-concealed': editorLocked }" :disabled="!editorUi.canUndo" title="Fortryd (Ctrl/Cmd+Z)" @click="run(editorUi.undo, $event)">
      <span class="sr-only">Fortryd</span>
      <div class="i-carbon:undo" />
    </button>
    <button class="slidev-icon-btn" :class="{ 'disabled': !editorUi.canRedo, 'syv-editor-concealed': editorLocked }" :disabled="!editorUi.canRedo" title="Gendan (Ctrl/Cmd+Shift+Z)" @click="run(editorUi.redo, $event)">
      <span class="sr-only">Gendan</span>
      <div class="i-carbon:redo" />
    </button>
    <!-- Shown only while text is being edited; the controls format its selected characters. -->
    <div v-if="formatting" ref="formatRoot" class="syv-format-controls relative" data-visual-editor role="toolbar" aria-label="Tekstformat" @mousedown="keepSelection">
      <VerticalDivider />
      <button
        v-for="item in marks"
        :key="item.mark"
        class="slidev-icon-btn"
        :class="{ 'syv-format-active': editorUi.format[item.mark] }"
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
        :class="{ 'syv-format-active': editorUi.format.fontSize || editorUi.format.color }"
        title="Størrelse og farve"
        aria-haspopup="menu"
        :aria-expanded="formatMenu"
        data-format="menu"
        @click="formatMenu = !formatMenu"
      >
        <span class="sr-only">Størrelse og farve</span>
        <div class="i-carbon:text-color" />
      </button>
      <div v-if="formatMenu" class="syv-element-menu syv-format-menu absolute bottom-full right-0 mb-2 rounded p-2 shadow-xl" role="menu" aria-label="Størrelse og farve">
        <p class="syv-format-heading">Størrelse</p>
        <div class="syv-format-row">
          <button
            v-for="size in sizes"
            :key="size.label"
            class="syv-element-menu-item syv-format-choice"
            :class="{ 'syv-format-active': (editorUi.format.fontSize || null) === size.value }"
            role="menuitemradio"
            :aria-checked="(editorUi.format.fontSize || null) === size.value"
            :data-font-size="size.value ?? ''"
            @click="editorUi.applyFormat({ fontSize: size.value })"
          >{{ size.label }}</button>
        </div>
        <p class="syv-format-heading">Farve</p>
        <div class="syv-format-row">
          <button
            v-for="color in colors"
            :key="color.label"
            class="syv-element-menu-item syv-format-choice"
            :class="{ 'syv-format-active': (editorUi.format.color || null) === color.value }"
            role="menuitemradio"
            :aria-checked="(editorUi.format.color || null) === color.value"
            :data-color="color.value ?? ''"
            @click="editorUi.applyFormat({ color: color.value })"
          ><span class="syv-format-swatch" :style="{ background: color.swatch }" />{{ color.label }}</button>
          <label class="syv-element-menu-item syv-format-choice" title="Vælg en anden farve">
            <input
              class="syv-format-picker"
              type="color"
              :value="editorUi.format.color.startsWith('#') ? editorUi.format.color : '#0d9488'"
              @pointerdown="editorUi.colorPicker.open()"
              @focus="editorUi.colorPicker.open()"
              @input="editorUi.colorPicker.preview(pickerColor($event))"
              @change="onCustomColor"
              @blur="onPickerBlur"
            >
            Anden…
          </label>
        </div>
      </div>
    </div>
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
      <div v-if="menuOpen" class="syv-element-menu absolute bottom-full mb-2 min-w-40 rounded p-1 shadow-xl" :class="promptKind ? 'right-0' : 'left-0'" role="menu" aria-label="Tilføj element">
        <form v-if="promptKind" class="syv-image-prompt" @submit.prevent="submitPrompt">
          <label class="syv-image-prompt-label" for="syv-image-prompt">{{ elementKinds[promptKind].label }}</label>
          <textarea
            id="syv-image-prompt"
            ref="promptField"
            v-model="promptText"
            class="syv-image-prompt-field rounded"
            rows="3"
            maxlength="2000"
            placeholder="Beskriv billedet, fx »en rolig skandinavisk havn ved daggry«"
            @keydown="onPromptKeydown"
          />
          <div class="syv-image-prompt-actions">
            <button type="button" class="syv-editor-message-action border border-main rounded" @click="promptKind = undefined">Tilbage</button>
            <button type="submit" class="syv-editor-message-action border border-main rounded" :disabled="!promptText.trim() || imageBusy">Generér</button>
          </div>
          <p v-if="imagePrompt.status?.model" class="syv-image-prompt-hint">{{ imagePrompt.status.model }}</p>
        </form>
        <template v-else>
          <button
            v-for="kind in kinds"
            :key="kind"
            class="syv-element-menu-item block w-full px-3 py-2 text-left"
            role="menuitem"
            :disabled="menuBusy || (isPrompt(kind) && imageBusy)"
            @click="pick(kind)"
          >
            {{ elementKinds[kind].label }}
            <span v-if="isPrompt(kind) && imageBusy" class="syv-element-menu-hint">Genererer…</span>
            <span v-else-if="isPrompt(kind) && imagePrompt.status?.configured === false" class="syv-element-menu-hint">Ingen billedmodel sat op</span>
          </button>
        </template>
        <p v-if="menuBusy" class="px-3 py-1 text-sm opacity-70" role="status">Tilføjer…</p>
        <p v-if="menuError" class="max-w-72 px-3 py-1 text-sm syv-element-menu-error" role="alert">{{ menuError }}</p>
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
      <Transition name="syv-editor-message">
        <div
          v-if="imageMessage"
          class="syv-editor-message bg-main border border-main rounded-md shadow-xl"
          :data-tone="imagePrompt.phase === 'failed' ? 'error' : 'info'"
          data-visual-editor
          data-image-prompt
          :role="imagePrompt.phase === 'failed' ? 'alert' : 'status'"
        >
          <div :class="imagePrompt.phase === 'failed' ? 'i-carbon:warning-alt' : 'i-carbon:renew animate-spin'" class="syv-editor-message-icon" />
          <span class="syv-export-text">{{ imageMessage }}</span>
          <button v-if="imagePrompt.phase === 'generating'" class="syv-editor-message-action border border-main rounded" @click="imagePrompt.cancel()">Annullér</button>
          <template v-if="imagePrompt.phase === 'failed'">
            <button class="syv-editor-message-action border border-main rounded" @click="retryImage">Prøv igen</button>
            <button class="syv-editor-message-action border border-main rounded" @click="imagePrompt.dismiss()">Luk</button>
          </template>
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
.syv-element-menu-hint {
  display: block;
  font-size: 12px;
  opacity: 0.65;
}
.syv-image-prompt {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  width: min(22rem, calc(100vw - 2rem));
  padding: 0.5rem;
  font: 14px/1.4 system-ui, sans-serif;
}
.syv-image-prompt-label {
  font-weight: 600;
}
.syv-image-prompt-field {
  width: 100%;
  resize: vertical;
  padding: 0.4rem 0.5rem;
  color: inherit;
  background: var(--surface-strong, rgba(127, 127, 127, 0.12));
  border: 1px solid var(--rule, rgba(127, 127, 127, 0.4));
  font: inherit;
}
.syv-image-prompt-field:focus-visible {
  outline: 2px solid var(--accent, currentColor);
  outline-offset: -1px;
}
.syv-image-prompt-actions {
  display: flex;
  justify-content: flex-end;
  gap: 0.4rem;
}
.syv-image-prompt-actions button:disabled {
  opacity: 0.5;
  cursor: default;
}
.syv-image-prompt-hint {
  margin: 0;
  font-size: 12px;
  opacity: 0.6;
}
.syv-export-menu {
  display: flex;
  flex-direction: column;
  min-width: 15rem;
}
.syv-export-choice {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 0.4rem 0.9rem;
  font: 14px/1.35 system-ui, sans-serif;
  text-align: left;
  cursor: pointer;
}
.syv-export-choice:hover {
  background: var(--surface-strong, rgba(127, 127, 127, 0.15));
}
.syv-export-hint {
  font-size: 12px;
  opacity: 0.65;
}
.syv-export-text {
  white-space: pre-line;
}
.syv-editor-concealed {
  visibility: hidden;
}
.syv-format-controls {
  display: flex;
  align-items: center;
}
.syv-format-active {
  color: var(--accent, currentColor);
  background: var(--surface-strong, rgba(127, 127, 127, 0.15));
}
.syv-format-menu {
  width: 19rem;
}
.syv-format-heading {
  margin: 0.2rem 0.3rem;
  font: 600 11px/1.4 system-ui, sans-serif;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  opacity: 0.6;
}
.syv-format-row {
  display: flex;
  flex-wrap: wrap;
  gap: 0.15rem;
  margin-bottom: 0.3rem;
}
.syv-format-choice {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.25rem 0.5rem;
  font: 13px/1.4 system-ui, sans-serif;
}
.syv-format-swatch {
  width: 0.8rem;
  height: 0.8rem;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px color-mix(in srgb, currentColor 30%, transparent);
}
.syv-format-picker {
  width: 1.1rem;
  height: 1.1rem;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}
.syv-editor-save {
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  aspect-ratio: 1;
  padding: 0.25rem;
  opacity: 0.75;
}
@media (min-width: 768px) {
  .syv-editor-save { padding: 0.5rem; }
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
