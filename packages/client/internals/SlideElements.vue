<script setup lang="ts">
import type { SlideRoute } from '@slidev/types'
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { injectionRenderContext, injectionRoute } from '../constants'
import { patchSlideElement, type SlideElementData } from '../composables/slideElements'
import { mutateSlideElements } from '../composables/slideElementMutations'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'

type SlideElement = SlideElementData

const route = inject(injectionRoute) as SlideRoute
const renderContext = inject(injectionRenderContext)!
const no = computed(() => route.no)
const { info, update } = useDynamicSlideInfo(no)
const elements = computed<SlideElement[]>(() => (info.value?.frontmatter.slideElements as SlideElement[] | undefined) ?? (route.meta.slide.frontmatter.slideElements as SlideElement[] | undefined) ?? [])
const editorAllowed = __DEV__ && __SLIDEV_FEATURE_EDITOR__ && renderContext.value === 'slide'
const locked = ref(typeof document !== 'undefined' && document.documentElement.dataset.visualEditorLocked === 'true')
const editing = computed(() => editorAllowed && !locked.value)
const error = ref('')
const activeId = ref('')
let drag: { id: string, x: number, y: number, width: number, height: number, startX: number, startY: number, resize: boolean } | undefined

function setEditableText(element: HTMLElement, text?: string) {
  if (document.activeElement !== element)
    element.innerText = text ?? ''
}
const vEditableText = {
  mounted(element: HTMLElement, binding: { value: string | undefined }) { setEditableText(element, binding.value) },
  updated(element: HTMLElement, binding: { value: string | undefined }) { setEditableText(element, binding.value) },
}

function onOutsidePointerDown(event: PointerEvent) {
  if (!(event.target instanceof Element) || !event.target.closest('.slide-element'))
    activeId.value = ''
}
function onLockChange() {
  locked.value = document.documentElement.dataset.visualEditorLocked === 'true'
  if (locked.value)
    drag = undefined
}
onMounted(() => {
  document.addEventListener('syv-visual-editor-lock-change', onLockChange)
  document.addEventListener('pointerdown', onOutsidePointerDown)
})
onBeforeUnmount(() => {
  document.removeEventListener('syv-visual-editor-lock-change', onLockChange)
  document.removeEventListener('pointerdown', onOutsidePointerDown)
})

function change(id: string, patch: Partial<SlideElement>) {
  const slideNo = no.value
  const target = useDynamicSlideInfo(slideNo)
  void mutateSlideElements(
    slideNo,
    () => target.info.value,
    value => { target.info.value = value },
    target.update,
    items => patchSlideElement(items, id, patch),
  ).catch((cause) => { error.value = cause instanceof Error ? cause.message : String(cause) })
}

function beginMove(event: PointerEvent, item: SlideElement) {
  if (!editing.value)
    return
  activeId.value = item.id
  if (event.target instanceof HTMLElement && event.target.closest('[contenteditable="true"]'))
    return
  event.preventDefault()
  drag = { id: item.id, x: item.x, y: item.y, width: item.width, height: item.height, startX: event.clientX, startY: event.clientY, resize: (event.target as HTMLElement).classList.contains('resize-handle') }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
  if (!drag || !editing.value) { drag = undefined; return }
  const bounds = (event.currentTarget as HTMLElement).parentElement!.getBoundingClientRect()
  const dx = (event.clientX - drag.startX) * 100 / bounds.width
  const dy = (event.clientY - drag.startY) * 100 / bounds.height
  change(drag.id, drag.resize
    ? { width: Math.max(3, drag.width + dx), height: Math.max(3, drag.height + dy) }
    : { x: drag.x + dx, y: drag.y + dy })
}
function endMove() { drag = undefined }
function onTextInput(item: SlideElement, event: InputEvent) {
  if (editing.value)
    change(item.id, { text: (event.currentTarget as HTMLElement).innerText })
}
function onTextBlur(item: SlideElement, event: FocusEvent) {
  if (editing.value)
    change(item.id, { text: (event.target as HTMLElement).innerText })
}
function onElementKeydown(event: KeyboardEvent, item: SlideElement) {
  if (!editing.value || !['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key))
    return
  if (event.target instanceof HTMLElement && event.target.isContentEditable && !event.altKey && !event.ctrlKey && !event.metaKey)
    return
  event.preventDefault()
  event.stopPropagation()
  activeId.value = item.id
  const step = event.shiftKey ? 5 : 1
  const horizontal = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
  const vertical = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
  change(item.id, event.ctrlKey || event.metaKey
    ? { width: Math.max(3, item.width + horizontal), height: Math.max(3, item.height + vertical) }
    : { x: item.x + horizontal, y: item.y + vertical })
}
watch(no, () => { activeId.value = ''; drag = undefined })
</script>

<template>
  <div class="slide-elements" @pointermove="move" @pointerup="endMove" @pointercancel="endMove">
    <div
      v-for="item in elements" :key="item.id" class="slide-element" data-visual-editor
      :class="{ editable: editing, selected: activeId === item.id }"
      :style="{ left: `${item.x}%`, top: `${item.y}%`, width: `${item.width}%`, height: `${item.height}%` }"
      :tabindex="editing ? 0 : undefined"
      :aria-describedby="editing ? 'slide-element-keyboard-help' : undefined"
      @pointerdown="beginMove($event, item)"
      @focus="activeId = item.id"
      @keydown="onElementKeydown($event, item)"
    >
      <div v-if="item.type === 'text'" v-editable-text="item.text" :contenteditable="editing" role="textbox" aria-label="Slide text element" @input="onTextInput(item, $event)" @blur="onTextBlur(item, $event)" />
      <img v-else :src="item.url" :alt="item.alt || 'Slide image'" draggable="false">
      <button v-if="editing" class="resize-handle" aria-label="Resize element" @pointerdown.stop="beginMove($event, item)" />
    </div>
    <p v-if="editing" id="slide-element-keyboard-help" class="sr-only">Use arrow keys to move the selected element. Hold Shift to move faster. Hold Control or Command with an arrow key to resize. In text, use Alt with an arrow key to move without changing the caret.</p>
    <div v-if="error" class="element-error" role="alert">{{ error }}</div>
  </div>
</template>

<style scoped>
.slide-elements { position: absolute; inset: 0; pointer-events: none; z-index: 10; }
.slide-element { position: absolute; transform: translate(-50%, -50%); pointer-events: none; }
.slide-element img { width: 100%; height: 100%; object-fit: contain; }
.slide-element.editable { cursor: move; pointer-events: auto; }
.slide-element.editable:hover, .slide-element.selected { outline: 1px dashed var(--syv-accent, #888); outline-offset: 3px; }
[contenteditable="true"] { min-width: 100%; min-height: 100%; outline: none; cursor: text; }
.resize-handle { position: absolute; width: 12px; height: 12px; right: -6px; bottom: -6px; background: white; border: 1px solid #555; cursor: nwse-resize; }
.element-error { position: absolute; left: 1rem; bottom: 1rem; padding: .5rem; color: #b91c1c; background: white; pointer-events: auto; }
</style>
