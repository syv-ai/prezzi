<script setup lang="ts">
import type { SlideRoute } from '@slidev/types'
import { computed, inject, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { injectionRenderContext, injectionRoute } from '../constants'
import { patchSlideElement, type SlideElementData } from '../composables/slideElements'
import { anchoredResizeDelta, resizeAxis, resizeScale, rotatedHandlePoint, rotationDegrees } from '../composables/slideElementGeometry'
import { mutateSlideElements } from '../composables/slideElementMutations'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'

type SlideElement = SlideElementData
type Patch = Partial<SlideElement>
type Gesture = { id: string, pointerId: number, base: SlideElement, start: { x: number, y: number }, center: { x: number, y: number }, bounds: DOMRect, mode: 'move' | 'resize' | 'scale' | 'rotate', handle?: string }
const route = inject(injectionRoute) as SlideRoute
const renderContext = inject(injectionRenderContext)!
const no = computed(() => route.no)
const { info } = useDynamicSlideInfo(no)
const elements = computed<SlideElement[]>(() => (info.value?.frontmatter.slideElements as SlideElement[] | undefined) ?? (route.meta.slide.frontmatter.slideElements as SlideElement[] | undefined) ?? [])
const editorAllowed = __DEV__ && __SLIDEV_FEATURE_EDITOR__ && renderContext.value === 'slide'
const locked = ref(typeof document !== 'undefined' && document.documentElement.dataset.visualEditorLocked === 'true')
const editing = computed(() => editorAllowed && !locked.value)
const error = ref('')
const activeId = ref('')
const altDown = ref(false)
const preview = ref<{ id: string, patch: Patch }>()
let gesture: Gesture | undefined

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
function onKeyState(event: KeyboardEvent) { altDown.value = event.altKey }
function onWindowBlur() { altDown.value = false }
function cancelGesture() { gesture = undefined; preview.value = undefined }
function onLockChange() {
  locked.value = document.documentElement.dataset.visualEditorLocked === 'true'
  if (locked.value) cancelGesture()
}
onMounted(() => {
  document.addEventListener('syv-visual-editor-lock-change', onLockChange)
  document.addEventListener('pointerdown', onOutsidePointerDown)
  document.addEventListener('keydown', onKeyState)
  document.addEventListener('keyup', onKeyState)
  window.addEventListener('blur', onWindowBlur)
})
onBeforeUnmount(() => {
  document.removeEventListener('syv-visual-editor-lock-change', onLockChange)
  document.removeEventListener('pointerdown', onOutsidePointerDown)
  document.removeEventListener('keydown', onKeyState)
  document.removeEventListener('keyup', onKeyState)
  window.removeEventListener('blur', onWindowBlur)
})
function change(id: string, patch: Patch) {
  const slideNo = no.value
  const target = useDynamicSlideInfo(slideNo)
  void mutateSlideElements(slideNo, () => target.info.value, value => { target.info.value = value }, target.update, items => patchSlideElement(items, id, patch))
    .catch((cause) => { error.value = cause instanceof Error ? cause.message : String(cause) })
}
function beginMove(event: PointerEvent, item: SlideElement) {
  if (!editing.value || gesture) return
  activeId.value = item.id
  // Text overlays are adapted into the shared visual editor; do not start the
  // legacy overlay gesture or let it compete with the editor's text writer.
  if (item.type === 'text') return
  if (event.target instanceof HTMLElement && event.target.closest('[contenteditable="true"]') && !event.ctrlKey && !event.metaKey && !event.altKey) return
  const handle = (event.target as HTMLElement).dataset.scaleHandle
  event.preventDefault()
  const element = (event.target as HTMLElement).closest('.slide-element') as HTMLElement
  element.focus()
  const bounds = element.parentElement!.getBoundingClientRect()
  const mode = event.ctrlKey || event.metaKey ? 'rotate' : (event.altKey || altDown.value) ? 'scale' : (event.target as HTMLElement).classList.contains('resize-handle') ? 'resize' : 'move'
  gesture = { id: item.id, pointerId: event.pointerId, base: item, start: { x: event.clientX, y: event.clientY }, center: { x: bounds.left + bounds.width * item.x / 100, y: bounds.top + bounds.height * item.y / 100 }, bounds, mode, handle }
  element.setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
  if (!gesture || event.pointerId !== gesture.pointerId || !editing.value) return
  const current = { x: event.clientX, y: event.clientY }, g = gesture, item = g.base
  const dx = (current.x - g.start.x) * 100 / g.bounds.width
  const dy = (current.y - g.start.y) * 100 / g.bounds.height
  let patch: Patch
  if (g.mode === 'rotate') {
    patch = { rotation: rotationDegrees(g.center, g.start, current, item.rotation ?? 0) }
  }
  else if (g.mode === 'scale') {
    const handle = g.handle ?? 'se'
    const opposite = { nw: 'se', n: 's', ne: 'sw', e: 'w', se: 'nw', s: 'n', sw: 'ne', w: 'e' }[handle] ?? 'nw'
    const width = item.width * g.bounds.width / 100 * (item.scale ?? 1)
    const height = item.height * g.bounds.height / 100 * (item.scale ?? 1)
    const anchor = rotatedHandlePoint(g.center, width, height, item.rotation ?? 0, opposite)
    const scale = resizeScale(item.scale ?? 1, g.start, current, anchor, resizeAxis(handle, item.rotation ?? 0))
    const delta = anchoredResizeDelta(width, height, scale / (item.scale ?? 1), handle, item.rotation ?? 0)
    patch = { scale, x: item.x + delta.x * 100 / g.bounds.width, y: item.y + delta.y * 100 / g.bounds.height }
  }
  else if (g.mode === 'resize') patch = { width: Math.max(3, item.width + dx), height: Math.max(3, item.height + dy) }
  else patch = { x: item.x + dx, y: item.y + dy }
  preview.value = { id: g.id, patch }
}
function endMove(event: PointerEvent) {
  if (!gesture || event.pointerId !== gesture.pointerId) return
  const current = gesture, patch = preview.value?.id === current.id ? preview.value.patch : undefined
  cancelGesture()
  if (event.type === 'pointerup' && editing.value && no.value === route.no && patch)
    change(current.id, patch)
}
function onElementKeydown(event: KeyboardEvent, item: SlideElement) {
  if (item.type === 'text' || !editing.value || activeId.value !== item.id) return
  if (['Backspace', 'Delete'].includes(event.key) && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
    event.preventDefault(); event.stopPropagation()
    document.dispatchEvent(new CustomEvent('syv-visual-delete-overlay', { detail: { id: item.id, slideNumber: no.value } }))
    return
  }
  if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) return
  if (event.target instanceof HTMLElement && event.target.isContentEditable && !event.altKey && !event.ctrlKey && !event.metaKey) return
  event.preventDefault(); event.stopPropagation(); activeId.value = item.id
  const step = event.shiftKey ? 5 : 1
  const horizontal = event.key === 'ArrowLeft' ? -step : event.key === 'ArrowRight' ? step : 0
  const vertical = event.key === 'ArrowUp' ? -step : event.key === 'ArrowDown' ? step : 0
  change(item.id, event.ctrlKey || event.metaKey ? { width: Math.max(3, item.width + horizontal), height: Math.max(3, item.height + vertical) } : { x: item.x + horizontal, y: item.y + vertical })
}
function positionStyle(item: SlideElement) {
  const patch = preview.value?.id === item.id ? preview.value.patch : undefined
  return {
    left: `${patch?.x ?? item.x}%`, top: `${patch?.y ?? item.y}%`, width: `${patch?.width ?? item.width}%`, height: `${patch?.height ?? item.height}%`,
    transform: 'translate(-50%, -50%)',
  }
}
function displayStyle(item: SlideElement) {
  const patch = preview.value?.id === item.id ? preview.value.patch : undefined
  const scale = patch?.scale ?? item.scale ?? 1
  const rotation = patch?.rotation ?? item.rotation ?? 0
  if (item.type === 'image')
    return { transform: `translate(-50%, -50%) rotate(${rotation}deg) scale(${scale})` }
  return {
    translate: `${patch?.offset?.x ?? item.offset?.x ?? 0}px ${patch?.offset?.y ?? item.offset?.y ?? 0}px`,
    scale: String(scale), rotate: `${rotation}deg`,
  }
}
watch(no, () => { cancelGesture(); activeId.value = '' })
watch(elements, items => { if (activeId.value && !items.some(item => item.id === activeId.value)) activeId.value = '' })
watch(locked, value => { if (value) { cancelGesture(); activeId.value = '' } })
</script>

<template>
  <div class="slide-elements" @pointermove="move" @pointerup="endMove" @pointercancel="endMove">
    <template v-for="item in elements" :key="item.id">
      <div v-if="item.type === 'text'" class="slide-element-position" :style="positionStyle(item)">
        <div class="slide-element" :data-visual-id="item.id" :class="{ editable: editing, selected: activeId === item.id }" :style="displayStyle(item)" :tabindex="editing ? 0 : undefined" :aria-describedby="editing ? 'slide-element-keyboard-help' : undefined" v-editable-text="item.text" role="textbox" aria-label="Slide text element" @pointerdown="beginMove($event, item)" @focus="activeId = item.id" @keydown="onElementKeydown($event, item)">{{ item.text }}</div>
      </div>
      <div v-else class="slide-element" data-visual-editor="" :data-element-id="item.id" :class="{ editable: editing, selected: activeId === item.id, scaling: activeId === item.id && altDown }" :style="{ ...positionStyle(item), ...displayStyle(item) }" :tabindex="editing ? 0 : undefined" :aria-describedby="editing ? 'slide-element-keyboard-help' : undefined" @pointerdown="beginMove($event, item)" @focus="activeId = item.id" @keydown="onElementKeydown($event, item)">
        <img :src="item.url" :alt="item.alt || 'Slide image'" draggable="false">
        <button v-if="editing && activeId === item.id" class="resize-handle" aria-label="Resize element" @pointerdown.stop="beginMove($event, item)" />
        <template v-if="editing && activeId === item.id && altDown">
          <button v-for="handle in ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']" :key="handle" class="scale-handle" :class="`handle-${handle}`" :data-scale-handle="handle" :aria-label="`Scale element from ${handle} handle`" @pointerdown.stop="beginMove($event, item)" />
        </template>
      </div>
    </template>
    <p v-if="editing" id="slide-element-keyboard-help" class="sr-only">Press Backspace or Delete to remove the selected image; use undo to restore it. Use arrow keys to move the selected element. Hold Shift to move faster. Hold Control or Command with an arrow key to resize. Hold Control or Command and drag to rotate; hold Option or Alt and drag a scale handle to scale uniformly. In text, use Alt with an arrow key to move without changing the caret.</p>
    <div v-if="error" class="element-error" role="alert">{{ error }}</div>
  </div>
</template>

<style scoped>
.slide-elements { position: absolute; inset: 0; pointer-events: none; z-index: 10; }
.slide-element { position: absolute; transform-origin: center; pointer-events: none; }
.slide-element-position { position: absolute; transform-origin: center; pointer-events: none; }
.slide-element-position > .slide-element { position: relative; width: 100%; height: 100%; }
.slide-element img { width: 100%; height: 100%; object-fit: contain; }
.slide-element.editable { cursor: move; pointer-events: auto; }
.slide-element.editable:not([data-visual-id]):hover, .slide-element.selected:not([data-visual-id]) { outline: 1px dashed var(--syv-accent, #888); outline-offset: 3px; }
.slide-element[data-visual-id] { font-family: var(--font-body); font-size: 1.1rem; line-height: 1.36; color: var(--fg); cursor: text; }
.resize-handle, .scale-handle { position: absolute; width: 12px; height: 12px; background: white; border: 1px solid #555; padding: 0; z-index: 2; }
.resize-handle { right: -6px; bottom: -6px; cursor: nwse-resize; }
.scale-handle { display: none; cursor: grab; }
.scaling .scale-handle { display: block; }
.handle-nw { left: -6px; top: -6px; cursor: nwse-resize; } .handle-n { left: calc(50% - 6px); top: -6px; cursor: ns-resize; } .handle-ne { right: -6px; top: -6px; cursor: nesw-resize; } .handle-e { right: -6px; top: calc(50% - 6px); cursor: ew-resize; } .handle-se { right: -6px; bottom: -6px; cursor: nwse-resize; } .handle-s { left: calc(50% - 6px); bottom: -6px; cursor: ns-resize; } .handle-sw { left: -6px; bottom: -6px; cursor: nesw-resize; } .handle-w { left: -6px; top: calc(50% - 6px); cursor: ew-resize; }
.element-error { position: absolute; left: 1rem; bottom: 1rem; padding: .5rem; color: #b91c1c; background: white; pointer-events: auto; }
</style>
