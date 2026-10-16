<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useNav } from '../composables/useNav'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'
import { mutateSlideElements } from '../composables/slideElementMutations'
import { nextSlideElementPlacement, type SlideElementData } from '../composables/slideElements'
import { resolveAssetUrl } from '../layoutHelper'
import IconButton from './IconButton.vue'

const { currentSlideNo } = useNav()
const open = ref(false)
const fileInput = ref<HTMLInputElement>()
const root = ref<HTMLElement>()
const firstItem = ref<HTMLButtonElement>()
const error = ref('')
const locked = ref(typeof document !== 'undefined' && document.documentElement.dataset.visualEditorLocked === 'true')
function onLockChange() {
  locked.value = document.documentElement.dataset.visualEditorLocked === 'true'
  if (locked.value) open.value = false
}
onMounted(() => document.addEventListener('syv-visual-editor-lock-change', onLockChange))
onBeforeUnmount(() => document.removeEventListener('syv-visual-editor-lock-change', onLockChange))

async function persist(slideNo: number, mutate: (items: any[]) => any[]) {
  const target = useDynamicSlideInfo(slideNo)
  await mutateSlideElements(
    slideNo,
    () => target.info.value,
    value => { target.info.value = value },
    target.update,
    items => mutate(items as any[]),
  )
}
function addText() {
  if (locked.value) return
  const slideNo = currentSlideNo.value
  void persist(slideNo, items => {
    const width = 30, height = 12
    const placement = nextSlideElementPlacement(items as SlideElementData[], width, height)
    return [...items, { id: crypto.randomUUID(), type: 'text', ...placement, width, height, text: 'Text' }]
  }).catch(showError)
  open.value = false
}
async function addImage(event: Event) {
  if (locked.value) return
  const slideNo = currentSlideNo.value
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  error.value = ''
  try {
    const form = new FormData()
    form.append('image', file)
    const response = await fetch(resolveAssetUrl('/__slidev/upload-image'), { method: 'POST', body: form })
    if (!response.ok) throw new Error(`Image upload failed (${response.status})`)
    const data = await response.json() as { url?: string }
    if (!data.url) throw new Error('Image upload returned no URL')
    await persist(slideNo, items => {
      const width = 28, height = 28
      const placement = nextSlideElementPlacement(items as SlideElementData[], width, height)
      return [...items, { id: crypto.randomUUID(), type: 'image', ...placement, width, height, url: data.url!, alt: file.name }]
    })
    open.value = false
  }
  catch (cause) { showError(cause) }
  finally { if (fileInput.value) fileInput.value.value = '' }
}
function showError(cause: unknown) { error.value = cause instanceof Error ? cause.message : String(cause) }
async function toggleMenu() {
  if (locked.value) return
  open.value = !open.value
  if (open.value) {
    await nextTick()
    firstItem.value?.focus()
  }
}
function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    open.value = false
    root.value?.querySelector<HTMLElement>('.slidev-icon-btn')?.focus()
  }
}
function onOutside(event: PointerEvent) { if (!root.value?.contains(event.target as Node)) open.value = false }
onMounted(() => { document.addEventListener('keydown', onKeydown); document.addEventListener('pointerdown', onOutside) })
onBeforeUnmount(() => { document.removeEventListener('keydown', onKeydown); document.removeEventListener('pointerdown', onOutside) })
</script>

<template>
  <div ref="root" class="relative" data-visual-editor>
    <IconButton title="Add slide element" :active="open" :disabled="locked" :aria-disabled="locked" aria-haspopup="menu" :aria-expanded="open" @click="toggleMenu">
      <div class="i-carbon:add" />
    </IconButton>
    <div v-if="open" class="absolute bottom-full left-0 mb-2 min-w-36 rounded bg-main p-1 shadow-xl border border-main" role="menu" aria-label="Add slide element">
      <button ref="firstItem" class="block w-full px-3 py-2 text-left hover:bg-gray-200 dark:hover:bg-gray-700" role="menuitem" @click="addText">Textbox</button>
      <button class="block w-full px-3 py-2 text-left hover:bg-gray-200 dark:hover:bg-gray-700" role="menuitem" @click="fileInput?.click()">Image from file</button>
      <input ref="fileInput" class="hidden" type="file" accept="image/*" @change="addImage">
      <p v-if="error" class="max-w-48 px-2 py-1 text-sm text-red-600" role="alert">{{ error }}</p>
    </div>
  </div>
</template>
