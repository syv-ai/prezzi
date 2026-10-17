<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useNav } from '../composables/useNav'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'
import { nextSlideElementPlacement, type SlideElementData } from '../composables/slideElements'
import { getSlide } from '../logic/slides'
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

const currentInfo = useDynamicSlideInfo(currentSlideNo)
const unsupportedLayout = computed(() => {
  const frontmatter = currentInfo.info.value?.frontmatter ?? getSlide(currentSlideNo.value)?.meta.slide.frontmatter
  const defaultLayout = getSlide(1)?.meta.slide.frontmatter.defaults?.layout
  return (frontmatter?.layout ?? defaultLayout ?? 'default') !== 'default'
})
watch(unsupportedLayout, (unsupported) => { if (unsupported) open.value = false })
function placement(slideNumber: number, width: number, height: number) {
  const overlays = (currentInfo.info.value?.frontmatter.slideElements as SlideElementData[] | undefined) ?? []
  const page = document.querySelector<HTMLElement>(`.slidev-page-${slideNumber}`)
  const layout = page?.querySelector<HTMLElement>('.slidev-layout.default')
  if (!page || !layout) throw new Error('Slide layout is unavailable')
  const slideRect = page.getBoundingClientRect()
  const shellCandidates = [...layout.children].filter((node): node is HTMLElement => node instanceof HTMLElement
    && (node.classList.contains('slide-shell') || node.classList.contains('frame-shell')))
  const shell = shellCandidates.length === 1 ? shellCandidates[0] : undefined
  const shellName = shell?.classList.contains('frame-shell') ? 'frame-shell' : shell?.classList.contains('slide-shell') ? 'slide-shell' : null
  const authored = [...layout.querySelectorAll<HTMLElement>('[data-visual-id]')]
    .filter(node => node.style.position === 'absolute' && node.dataset.visualId
      && [node.style.left, node.style.top, node.style.width, node.style.height].every(Boolean))
    .map(node => {
      const rect = node.getBoundingClientRect()
      return { id: node.dataset.visualId!, type: 'text' as const, x: ((rect.left + rect.width / 2 - slideRect.left) / slideRect.width) * 100,
        y: ((rect.top + rect.height / 2 - slideRect.top) / slideRect.height) * 100, width: rect.width / slideRect.width * 100, height: rect.height / slideRect.height * 100 }
    })
  const point = nextSlideElementPlacement([...overlays, ...authored], width, height)
  const frameRect = shellName === 'frame-shell' ? shell!.getBoundingClientRect() : undefined
  return { ...point, shell: shellName, ...(frameRect ? { frame: { left: (frameRect.left - slideRect.left) / slideRect.width * 100,
    top: (frameRect.top - slideRect.top) / slideRect.height * 100, width: frameRect.width / slideRect.width * 100,
    height: frameRect.height / slideRect.height * 100 } } : {}) }
}
async function insertSourceElement(change: { element: 'text' | 'image'; text?: string; url?: string; alt?: string; x: number; y: number; width: number; height: number }, slideNumber = currentSlideNo.value) {
  if (slideNumber !== currentSlideNo.value) throw new Error('The slide changed before insertion finished')
  if (locked.value || unsupportedLayout.value) return
  await new Promise<void>((resolve, reject) => {
    const event = new CustomEvent('syv-visual-insert-element', {
      cancelable: true,
      detail: { slideNumber, ...change, resolve, reject },
    })
    if (document.dispatchEvent(event)) reject(new Error('The visual editor is unavailable'))
  })
}
function addText() {
  if (locked.value || unsupportedLayout.value) return
  const slideNumber = currentSlideNo.value
  error.value = ''
  void insertSourceElement({ element: 'text', ...placement(slideNumber, 30, 12), width: 30, height: 12, text: 'Text' }, slideNumber)
    .catch(cause => { showError(cause); if (!locked.value && !unsupportedLayout.value) open.value = true })
  open.value = false
}
async function addImage(event: Event) {
  if (locked.value || unsupportedLayout.value) return
  const slideNumber = currentSlideNo.value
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
    await insertSourceElement({ element: 'image', ...placement(slideNumber, 28, 28), width: 28, height: 28, url: data.url!, alt: file.name }, slideNumber)
    open.value = false
  }
  catch (cause) { showError(cause) }
  finally { if (fileInput.value) fileInput.value.value = '' }
}
function showError(cause: unknown) { error.value = cause instanceof Error ? cause.message : String(cause) }
async function toggleMenu() {
  if (locked.value || unsupportedLayout.value) return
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
    <IconButton :title="unsupportedLayout ? 'Insertion is available on default-layout slides only' : 'Add slide element'" :active="open" :disabled="locked || unsupportedLayout" :aria-disabled="locked || unsupportedLayout" aria-haspopup="menu" :aria-expanded="open" @click="toggleMenu">
      <div class="i-carbon:add" />
    </IconButton>
    <div v-if="open" class="syv-element-menu absolute bottom-full left-0 mb-2 min-w-36 rounded p-1 shadow-xl" role="menu" aria-label="Add slide element">
      <button ref="firstItem" class="syv-element-menu-item block w-full px-3 py-2 text-left" role="menuitem" @click="addText">Textbox</button>
      <button class="syv-element-menu-item block w-full px-3 py-2 text-left" role="menuitem" @click="fileInput?.click()">Image from file</button>
      <input ref="fileInput" class="hidden" type="file" accept="image/png,image/jpeg" @change="addImage">
      <p v-if="error" class="max-w-48 px-2 py-1 text-sm text-red-600" role="alert">{{ error }}</p>
    </div>
  </div>
</template>
