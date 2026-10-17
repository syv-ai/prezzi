<script setup lang="ts">
import type { SlideRoute } from '@slidev/types'
import { computed, inject } from 'vue'
import { injectionRenderContext, injectionRoute } from '../constants'
import type { SlideElementData } from '../composables/slideElements'
import { useDynamicSlideInfo } from '../composables/useSlideInfo'
import { resolveAssetUrl } from '../layoutHelper'

const route = inject(injectionRoute) as SlideRoute
const renderContext = inject(injectionRenderContext)!
const no = computed(() => route.no)
const { info } = useDynamicSlideInfo(no)
const elements = computed<SlideElementData[]>(() => (info.value?.frontmatter.slideElements as SlideElementData[] | undefined) ?? (route.meta.slide.frontmatter.slideElements as SlideElementData[] | undefined) ?? [])
const editorAllowed = __DEV__ && __SLIDEV_FEATURE_EDITOR__ && renderContext.value === 'slide'

const vEditableText = {
  mounted(element: HTMLElement, binding: { value: string | undefined }) { element.textContent = binding.value ?? '' },
  updated(element: HTMLElement, binding: { value: string | undefined }) {
    if (document.activeElement !== element) element.textContent = binding.value ?? ''
  },
}

function positionStyle(item: SlideElementData) {
  return {
    left: `calc(${item.x}% + ${(item.offset?.x ?? 0) / 12.8}%)`, top: `calc(${item.y}% + ${(item.offset?.y ?? 0) / 7.2}%)`, width: `${item.width}%`, height: `${item.height}%`,
    transform: 'translate(-50%, -50%)',
  }
}
function displayStyle(item: SlideElementData) {
  const dimensions = item.dimensions ?? { x: item.scale ?? 1, y: item.scale ?? 1 }
  return {
    // Authored offsets are slide pixels. Position percentages scale correctly
    // with Slidev's rendered canvas; the editor owns the CSS translate thereafter.
    translate: '0px 0px',
    scale: `${dimensions.x} ${dimensions.y}`,
    rotate: `${item.rotation ?? 0}deg`,
  }
}
</script>

<template>
  <div class="slide-elements">
    <template v-for="item in elements" :key="item.id">
      <div v-if="item.type === 'text'" class="slide-element-position" :style="positionStyle(item)">
        <div v-editable-text="item.text" class="slide-element slide-element-text body-prose" :data-visual-id="item.id" :data-visual-element-type="item.type" :data-visual-source-offset-x="item.offset?.x ?? 0" :data-visual-source-offset-y="item.offset?.y ?? 0" :class="{ editable: editorAllowed }" :style="displayStyle(item)" role="textbox" aria-label="Slide text element" />
      </div>
      <div v-else class="slide-element slide-element-image" :data-visual-id="item.id" :data-visual-element-type="item.type" :data-visual-source-offset-x="item.offset?.x ?? 0" :data-visual-source-offset-y="item.offset?.y ?? 0" :class="{ editable: editorAllowed }" :style="{ ...positionStyle(item), ...displayStyle(item) }">
        <img :src="resolveAssetUrl(item.url)" :alt="item.alt || 'Slide image'" draggable="false">
      </div>
    </template>
  </div>
</template>

<style scoped>
.slide-elements { position: absolute; inset: 0; pointer-events: none; z-index: 10; }
.slide-element { position: absolute; transform-origin: center; pointer-events: none; }
.slide-element-position { position: absolute; transform-origin: center; pointer-events: none; }
.slide-element-position > .slide-element { position: relative; width: 100%; height: 100%; }
.slide-element img { width: 100%; height: 100%; object-fit: contain; pointer-events: none; }
.slide-element.editable { cursor: move; pointer-events: auto; }
.slide-element[data-visual-id] { outline: none; }
.slide-element-text { line-height: 1.5rem; white-space: pre-wrap; }
</style>
