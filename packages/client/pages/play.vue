<script setup lang="ts">
import { useStyleTag } from '@vueuse/core'
import { computed, ref, shallowRef } from 'vue'
import { useDrawings } from '../composables/useDrawings'
import { useHideCursorIdle } from '../composables/useHideCursorIdle'
import { useNav } from '../composables/useNav'
import { useSwipeControls } from '../composables/useSwipeControls'
import { useWakeLock } from '../composables/useWakeLock'
import Controls from '../internals/Controls.vue'
import LaserPointer from '../internals/LaserPointer.vue'
import NavControls from '../internals/NavControls.vue'
import PresenterMouse from '../internals/PresenterMouse.vue'
import SlideContainer from '../internals/SlideContainer.vue'
import SlidesShow from '../internals/SlidesShow.vue'
import { onContextMenu } from '../logic/contextMenu'
import { registerShortcuts } from '../logic/shortcuts'
import { editorHeight, editorWidth, fullscreen, isEditorVertical, isScreenVertical, navPinned, showEditor, viewerCssFilter, viewerCssFilterDefaults } from '../state'

const { next, prev, isPrintMode, isPlaying, isEmbedded } = useNav()
const { isDrawing } = useDrawings()

const root = ref<HTMLDivElement>()
function onClick(e: MouseEvent) {
  if (showEditor.value)
    return

  if (e.button === 0 && (e.target as HTMLElement)?.id === 'slide-container') {
    // click right to next, left to previous
    if ((e.pageX / window.innerWidth) > 0.5)
      next()
    else
      prev()
  }
}

useSwipeControls(root)
registerShortcuts()
if (__SLIDEV_FEATURE_WAKE_LOCK__)
  useWakeLock()
useHideCursorIdle(computed(() => isPlaying.value && !isEmbedded.value && !showEditor.value))

if (import.meta.hot) {
  useStyleTag(computed(() => showEditor.value
    ? `
    vite-error-overlay {
      --width: calc(100vw - ${isEditorVertical.value ? 0 : editorWidth.value}px);
      --height: calc(100vh - ${isEditorVertical.value ? editorHeight.value : 0}px);
      position: fixed;
      left: 0;
      top: 0;
      width: calc(var(--width) / var(--slidev-slide-scale));
      height: calc(var(--height) / var(--slidev-slide-scale));
      transform-origin: top left;
      transform: scale(var(--slidev-slide-scale));
    }`
    : '',
  ))
}

const persistNav = computed(() => isScreenVertical.value || showEditor.value)

const SideEditor = shallowRef<any>()
if (__DEV__ && __SLIDEV_FEATURE_EDITOR__)
  import('../internals/SideEditor.vue').then(v => SideEditor.value = v.default)

const contentStyle = computed(() => {
  let filter = ''

  if (viewerCssFilter.value.brightness !== viewerCssFilterDefaults.brightness)
    filter += `brightness(${viewerCssFilter.value.brightness}) `
  if (viewerCssFilter.value.contrast !== viewerCssFilterDefaults.contrast)
    filter += `contrast(${viewerCssFilter.value.contrast}) `
  if (viewerCssFilter.value.sepia !== viewerCssFilterDefaults.sepia)
    filter += `sepia(${viewerCssFilter.value.sepia}) `
  if (viewerCssFilter.value.hueRotate !== viewerCssFilterDefaults.hueRotate)
    filter += `hue-rotate(${viewerCssFilter.value.hueRotate}deg) `
  if (viewerCssFilter.value.invert)
    filter += 'invert(1) '

  return {
    filter,
  }
})
</script>

<template>
  <div
    id="page-root" ref="root" class="grid"
    :class="isEditorVertical ? 'grid-rows-[1fr_max-content]' : 'grid-cols-[1fr_max-content]'"
  >
    <SlideContainer
      :style="{ background: 'var(--slidev-slide-container-background, black)' }"
      is-main
      :content-style="contentStyle"
      @pointerdown="onClick"
      @contextmenu="onContextMenu"
    >
      <template #default>
        <SlidesShow render-context="slide" />
        <PresenterMouse />
        <LaserPointer />
      </template>
      <template #controls>
        <!-- The nav slides up from the bottom edge on hover, focus or when pinned. -->
        <div
          v-if="!isPrintMode"
          class="slidev-nav-dock absolute bottom-0 left-0 right-0 flex justify-center pointer-events-none"
          :class="[
            persistNav ? 'is-persistent' : 'px-2 pt-2 pb-4',
            navPinned ? 'is-pinned' : '',
            fullscreen.isFullscreen ? 'is-fullscreen' : '',
          ]"
        >
          <div v-if="!persistNav" class="slidev-nav-hover-zone" :class="isDrawing ? '' : 'pointer-events-auto'" />
          <NavControls class="slidev-nav-slider" :class="isDrawing ? '' : 'pointer-events-auto'" :persist="persistNav" />
        </div>
      </template>
    </SlideContainer>
    <SideEditor v-if="SideEditor && showEditor" :resize="true" />
  </div>
  <Controls v-if="!isPrintMode" />
  <div id="twoslash-container" />
</template>

<style>
.slidev-nav-slider {
  transform: translateY(calc(100% + 2rem));
  transition: transform 0.28s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.slidev-nav-dock:not(.is-fullscreen):hover .slidev-nav-slider,
.slidev-nav-dock:not(.is-fullscreen):focus-within .slidev-nav-slider,
.slidev-nav-dock:not(.is-fullscreen).is-pinned .slidev-nav-slider,
.slidev-nav-dock:not(.is-fullscreen).is-persistent .slidev-nav-slider {
  transform: none;
}
.slidev-nav-dock.is-fullscreen {
  display: none;
}
/* A strip along the bottom edge that calls the hidden nav up. */
.slidev-nav-hover-zone {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: min(60rem, 100%);
  height: 1.5rem;
  transform: translateX(-50%);
}
@media (prefers-reduced-motion: reduce) {
  .slidev-nav-slider { transition: none; }
}
</style>
