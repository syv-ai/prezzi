<script setup lang="ts">
import type { SlideRoute } from '@slidev/types'
import { computed, inject, ref, watch } from 'vue'
import { injectionRenderContext, injectionRoute } from '../constants'
import { patchSlideElement, type SlideElementData } from '../composables/slideElements'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'

type SlideElement = SlideElementData

const route = inject(injectionRoute) as SlideRoute
const renderContext = inject(injectionRenderContext)!
const no = computed(() => route.no)
const { info, update } = useDynamicSlideInfo(no)
const elements = computed<SlideElement[]>(() => (info.value?.frontmatter.slideElements as SlideElement[] | undefined) ?? (route.meta.slide.frontmatter.slideElements as SlideElement[] | undefined) ?? [])
const editing = __DEV__ && __SLIDEV_FEATURE_EDITOR__ && renderContext.value === 'slide'
const error = ref('')
const activeId = ref('')
let drag: { id: string, x: number, y: number, width: number, height: number, startX: number, startY: number, resize: boolean } | undefined
let saveChain = Promise.resolve()

function persist(next: SlideElement[]) {
  // Patch only this field, and serialize writes so rapid edits cannot restore stale frontmatter.
  const snapshot = next.map(item => ({ ...item }))
  saveChain = saveChain.then(async () => {
    const current = info.value
    if (current)
      info.value = { ...current, frontmatter: { ...current.frontmatter, slideElements: snapshot } }
    const result = await update({ frontmatter: { slideElements: snapshot } })
    if (result)
      info.value = result
  }).catch((cause) => { error.value = cause instanceof Error ? cause.message : String(cause) })
}

function change(id: string, patch: Partial<SlideElement>) {
  persist(patchSlideElement(elements.value, id, patch))
}

function beginMove(event: PointerEvent, item: SlideElement) {
  if (!editing || event.target instanceof HTMLElement && event.target.closest('[contenteditable="true"]'))
    return
  event.preventDefault()
  activeId.value = item.id
  drag = { id: item.id, x: item.x, y: item.y, width: item.width, height: item.height, startX: event.clientX, startY: event.clientY, resize: (event.target as HTMLElement).classList.contains('resize-handle') }
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
}
function move(event: PointerEvent) {
  if (!drag) return
  const bounds = (event.currentTarget as HTMLElement).parentElement!.getBoundingClientRect()
  const dx = (event.clientX - drag.startX) * 100 / bounds.width
  const dy = (event.clientY - drag.startY) * 100 / bounds.height
  change(drag.id, drag.resize
    ? { width: Math.max(3, drag.width + dx), height: Math.max(3, drag.height + dy) }
    : { x: drag.x + dx, y: drag.y + dy })
}
function endMove() { drag = undefined }
function onTextInput(item: SlideElement, event: Event) { change(item.id, { text: (event.target as HTMLElement).innerText }) }
watch(no, () => { activeId.value = '' })
</script>

<template>
  <div class="slide-elements" @pointermove="move" @pointerup="endMove" @pointercancel="endMove">
    <div
      v-for="item in elements" :key="item.id" class="slide-element"
      :class="{ editable: editing, selected: activeId === item.id }"
      :style="{ left: `${item.x}%`, top: `${item.y}%`, width: `${item.width}%`, height: `${item.height}%` }"
      @pointerdown="beginMove($event, item)"
    >
      <div v-if="item.type === 'text'" :contenteditable="editing" role="textbox" aria-label="Slide text element" @input="onTextInput(item, $event)" @keydown.stop>{{ item.text }}</div>
      <img v-else :src="item.url" :alt="item.alt || 'Slide image'" draggable="false">
      <button v-if="editing" class="resize-handle" aria-label="Resize element" @pointerdown.stop="beginMove($event, item)" />
    </div>
    <div v-if="error" class="element-error" role="alert">{{ error }}</div>
  </div>
</template>

<style scoped>
.slide-elements { position: absolute; inset: 0; pointer-events: none; z-index: 10; }
.slide-element { position: absolute; transform: translate(-50%, -50%); pointer-events: none; }
.slide-element img { width: 100%; height: 100%; object-fit: contain; }
.slide-element.editable { cursor: move; pointer-events: auto; }
.slide-element.selected { outline: 1px dashed #888; }
[contenteditable="true"] { min-width: 100%; min-height: 100%; outline: none; cursor: text; }
.resize-handle { position: absolute; width: 12px; height: 12px; right: -6px; bottom: -6px; background: white; border: 1px solid #555; cursor: nwse-resize; }
.element-error { position: absolute; left: 1rem; bottom: 1rem; padding: .5rem; color: #b91c1c; background: white; pointer-events: auto; }
</style>
