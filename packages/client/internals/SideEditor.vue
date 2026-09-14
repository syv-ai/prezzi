<script setup lang="ts">
import { throttledWatch, useDebounceFn, useEventListener } from '@vueuse/core'
import { computed, ref, watch } from 'vue'
import { blockSchema } from '@syv/slidev-blocks/editor'
import BlockForm from '@syv/slidev-blocks/editor/form/BlockForm.vue'
import { useNav } from '../composables/useNav'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'
import { parseSideEditorContent } from '../logic/sideEditor'
import { activeElement, editorHeight, editorWidth, isInputting, showEditor, isEditorVertical as vertical } from '../state'
import IconButton from './IconButton.vue'
import ShikiEditor from './ShikiEditor.vue'

const props = defineProps<{
  resize?: boolean
}>()

const { currentSlideNo, openInEditor } = useNav()

const tab = ref<'content' | 'note'>('content')
const content = ref('')
const note = ref('')
const dirty = ref(false)

const { info, update } = useDynamicSlideInfo(currentSlideNo)

const surface = ref<'widgets' | 'code'>('widgets')
const layoutNames = Object.keys(blockSchema)
const schemaFields = computed(() => {
  const layout = info.value?.frontmatter?.layout as string | undefined
  return layout ? blockSchema[layout] : undefined
})
const useWidgets = computed(() => tab.value === 'content' && surface.value === 'widgets' && !!schemaFields.value)

let pendingPatch: Record<string, any> = {}
const flushPatch = useDebounceFn(async () => {
  const patch = pendingPatch
  pendingPatch = {}
  if (Object.keys(patch).length)
    await update({ frontmatter: patch })
}, 400)
function blankFor(type: string) {
  if (type === 'array') return []
  if (type === 'boolean') return false
  if (type === 'number') return null
  return ''
}
function onFieldChange(key: string, value: any) {
  pendingPatch[key] = value
  // When switching layout, scaffold the new layout's missing top-level fields
  // (empty) so the widget form immediately shows the right inputs.
  if (key === 'layout') {
    const fields = blockSchema[value] ?? []
    const current = info.value?.frontmatter ?? {}
    for (const f of fields) {
      if (!(f.name in current) && !(f.name in pendingPatch))
        pendingPatch[f.name] = blankFor(f.type)
    }
  }
  flushPatch()
}

watch(
  info,
  (v) => {
    if (!isInputting.value) {
      note.value = (v?.note || '').trim()
      const frontmatterPart = v?.frontmatterRaw?.trim() ? `---\n${v.frontmatterRaw.trim()}\n---\n\n` : ''
      content.value = frontmatterPart + (v?.source.contentRaw || '').trim()
      dirty.value = false
    }
  },
  { immediate: true },
)

async function save() {
  dirty.value = false

  const { content: contentOnly, frontmatterRaw } = parseSideEditorContent(content.value)

  await update({
    note: note.value || undefined,
    content: contentOnly,
    frontmatterRaw,
  })
}

function close() {
  showEditor.value = false
}

useEventListener('keydown', (e) => {
  if (activeElement.value?.tagName === 'TEXTAREA' && e.code === 'KeyS' && (e.ctrlKey || e.metaKey)) {
    save()
    e.preventDefault()
  }
})

const contentRef = computed({
  get() { return content.value },
  set(v) {
    if (content.value.trim() !== v.trim())
      dirty.value = true
    content.value = v
  },
})

const noteRef = computed({
  get() { return note.value },
  set(v) {
    note.value = v
    dirty.value = true
  },
})

const handlerDown = ref(false)
function onHandlerDown() {
  handlerDown.value = true
}
function updateSize(v?: number) {
  if (vertical.value)
    editorHeight.value = Math.min(Math.max(300, v ?? editorHeight.value), window.innerHeight - 200)
  else
    editorWidth.value = Math.min(Math.max(318, v ?? editorWidth.value), window.innerWidth - 200)
}
function switchTab(newTab: typeof tab.value) {
  tab.value = newTab
  // @ts-expect-error force cast
  document.activeElement?.blur?.()
}

if (props.resize) {
  useEventListener('pointermove', (e) => {
    if (handlerDown.value) {
      updateSize(vertical.value
        ? window.innerHeight - e.pageY
        : window.innerWidth - e.pageX)
    }
  }, { passive: true })
  useEventListener('pointerup', () => {
    handlerDown.value = false
  })
  useEventListener('resize', () => {
    updateSize()
  })
}

throttledWatch(
  [content, note],
  () => {
    if (dirty.value)
      save()
  },
  { throttle: 500 },
)
</script>

<template>
  <div
    v-if="resize" class="fixed bg-gray-400 select-none opacity-0 hover:opacity-10 z-dragging"
    :class="vertical ? 'left-0 right-0 w-full h-10px' : 'top-0 bottom-0 w-10px h-full'" :style="{
      opacity: handlerDown ? '0.3' : undefined,
      bottom: vertical ? `${editorHeight - 5}px` : undefined,
      right: !vertical ? `${editorWidth - 5}px` : undefined,
      cursor: vertical ? 'row-resize' : 'col-resize',
    }" @pointerdown="onHandlerDown"
  />
  <div
    class="shadow bg-main p-2 pt-4 grid grid-rows-[max-content_1fr] h-full overflow-hidden"
    :class="resize ? 'border-l border-gray-400 border-opacity-20' : ''"
    :style="resize ? {
      height: vertical ? `${editorHeight}px` : undefined,
      width: !vertical ? `${editorWidth}px` : undefined,
    } : {}"
  >
    <div class="flex pb-2 text-xl -mt-1">
      <div class="mr-4 rounded flex">
        <IconButton
          title="Switch to content tab" :class="tab === 'content' ? 'text-primary' : ''"
          @click="switchTab('content')"
        >
          <div class="i-carbon:account" />
        </IconButton>
        <IconButton
          title="Switch to notes tab" :class="tab === 'note' ? 'text-primary' : ''"
          @click="switchTab('note')"
        >
          <div class="i-carbon:align-box-bottom-right" />
        </IconButton>
      </div>
      <span class="text-2xl pt-1">
        {{ tab === 'content' ? 'Slide' : 'Notes' }}
      </span>
      <div class="flex-auto" />
      <template v-if="resize">
        <IconButton v-if="vertical" title="Dock to right" @click="vertical = false">
          <div class="i-carbon:open-panel-right" />
        </IconButton>
        <IconButton v-else title="Dock to bottom" @click="vertical = true">
          <div class="i-carbon:open-panel-bottom" />
        </IconButton>
      </template>
      <IconButton title="Open in editor" @click="openInEditor()">
        <div class="i-carbon:launch" />
      </IconButton>
      <IconButton title="Close" @click="close">
        <div class="i-carbon:close" />
      </IconButton>
    </div>
    <div class="overflow-hidden rounded flex flex-col" style="background-color: var(--slidev-code-background)">
      <div v-if="tab === 'content' && schemaFields" class="syvw-toolbar p-2 pb-0">
        <button :class="{ on: surface === 'widgets' }" @click="surface = 'widgets'">⊞ widgets</button>
        <button :class="{ on: surface === 'code' }" @click="surface = 'code'">&lt;/&gt; code</button>
      </div>
      <div v-if="useWidgets" class="flex-1 overflow-y-auto p-2">
        <BlockForm :fields="schemaFields!" :model-value="info!.frontmatter" :layouts="layoutNames" @change="onFieldChange" />
      </div>
      <!-- The ShikiEditors position absolute inset-0, so they get their own
           relative wrapper below the toolbar; otherwise they overlay the toolbar
           and swallow its clicks (can't return to widgets from code). -->
      <div v-show="!useWidgets" class="relative flex-1 overflow-hidden">
        <ShikiEditor v-show="tab === 'content'" v-model="contentRef" placeholder="Create slide content..." />
        <ShikiEditor v-show="tab === 'note'" v-model="noteRef" placeholder="Write some notes..." />
      </div>
    </div>
  </div>
</template>
