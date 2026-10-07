<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useNav } from '../composables/useNav'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'
import IconButton from './IconButton.vue'

const { currentSlideNo } = useNav()
const { info, update } = useDynamicSlideInfo(currentSlideNo)
const open = ref(false)
const fileInput = ref<HTMLInputElement>()
const root = ref<HTMLElement>()
const error = ref('')
let queue = Promise.resolve()
function persist(items: unknown[]) {
  const snapshot = items.map(item => ({ ...item }))
  queue = queue.then(async () => {
    const current = info.value
    if (current)
      info.value = { ...current, frontmatter: { ...current.frontmatter, slideElements: snapshot } }
    const result = await update({ frontmatter: { slideElements: snapshot } })
    if (result) info.value = result
  }).catch((cause) => { error.value = cause instanceof Error ? cause.message : String(cause) })
}
function addText() {
  const items = (info.value?.frontmatter.slideElements as any[] | undefined) ?? []
  persist([...items, { id: crypto.randomUUID(), type: 'text', x: 50, y: 50, width: 30, height: 12, text: 'Text' }])
  open.value = false
}
async function addImage(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  error.value = ''
  try {
    const form = new FormData()
    form.append('image', file)
    const response = await fetch('/__slidev/upload-image', { method: 'POST', body: form })
    if (!response.ok) throw new Error(`Image upload failed (${response.status})`)
    const data = await response.json() as { url?: string }
    if (!data.url) throw new Error('Image upload returned no URL')
    const items = (info.value?.frontmatter.slideElements as any[] | undefined) ?? []
    persist([...items, { id: crypto.randomUUID(), type: 'image', x: 50, y: 50, width: 28, height: 28, url: data.url, alt: file.name }])
    open.value = false
  }
  catch (cause) { error.value = cause instanceof Error ? cause.message : String(cause) }
  finally { if (fileInput.value) fileInput.value.value = '' }
}
function onKeydown(event: KeyboardEvent) { if (event.key === 'Escape') open.value = false }
function onOutside(event: PointerEvent) { if (!root.value?.contains(event.target as Node)) open.value = false }
onMounted(() => { document.addEventListener('keydown', onKeydown); document.addEventListener('pointerdown', onOutside) })
onBeforeUnmount(() => { document.removeEventListener('keydown', onKeydown); document.removeEventListener('pointerdown', onOutside) })
</script>

<template>
  <div ref="root" class="relative">
    <IconButton title="Add slide element" :active="open" aria-haspopup="menu" :aria-expanded="open" @click="open = !open">
      <div class="i-carbon:add" />
    </IconButton>
    <div v-if="open" class="absolute bottom-full left-0 mb-2 min-w-36 rounded bg-main p-1 shadow-xl border border-main" role="menu">
      <button class="block w-full px-3 py-2 text-left hover:bg-gray-200 dark:hover:bg-gray-700" role="menuitem" @click="addText">Textbox</button>
      <button class="block w-full px-3 py-2 text-left hover:bg-gray-200 dark:hover:bg-gray-700" role="menuitem" @click="fileInput?.click()">Image from file</button>
      <input ref="fileInput" class="hidden" type="file" accept="image/*" @change="addImage">
      <p v-if="error" class="max-w-48 px-2 py-1 text-sm text-red-600" role="alert">{{ error }}</p>
    </div>
  </div>
</template>
