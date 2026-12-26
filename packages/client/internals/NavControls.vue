<script setup lang="ts">
import { onClickOutside } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'
import CustomNavControls from '#slidev/custom-nav-controls'
import { useDrawings } from '../composables/useDrawings'
import { useNav } from '../composables/useNav'
import { configs } from '../env'
import { isColorSchemaConfigured, isDark, toggleDark } from '../logic/dark'
import { activeElement, breakpoints, cursorStyle, fullscreen, hasViewerCssFilter, presenterLayout, showEditor, showInfoDialog, showPresenterCursor, toggleOverview, togglePresenterCursor, togglePresenterLayout } from '../state'
import { downloadPDF } from '../utils'
import IconButton from './IconButton.vue'
import MenuButton from './MenuButton.vue'
import Settings from './Settings.vue'
import SyncControls from './SyncControls.vue'

const props = defineProps({
  persist: {
    default: false,
  },
})

const {
  currentSlideNo,
  hasNext,
  hasPrev,
  isEmbedded,
  isPresenter,
  isPresenterAvailable,
  next,
  prev,
  total,
  enterPresenter,
  exitPresenter,
} = useNav()
const { drawingEnabled } = useDrawings()

const md = breakpoints.smaller('md')
const { isFullscreen, toggle: toggleFullscreen } = fullscreen
function onFullscreenClick(event: MouseEvent) {
  toggleFullscreen()
  ;(event.currentTarget as HTMLElement).blur()
}

const more = ref<HTMLElement>()
const moreOpen = ref(false)
onClickOutside(more, () => moreOpen.value = false)

const root = ref<HTMLDivElement>()
function onMouseLeave() {
  if (root.value && activeElement.value && root.value.contains(activeElement.value))
    activeElement.value.blur()
}

const tooltip = shallowRef<{ target: HTMLElement, label: string, left: number, bottom: number }>()

function hideTooltip(event?: PointerEvent) {
  const tip = tooltip.value
  if (!tip || (event?.relatedTarget instanceof Node && tip.target.contains(event.relatedTarget)))
    return
  if (!tip.target.hasAttribute('title'))
    tip.target.title = tip.label
  tooltip.value = undefined
}

function showTooltip(event: PointerEvent | FocusEvent) {
  const target = event.target as HTMLElement
  const button = target.closest<HTMLElement>('.slidev-icon-btn, [role="status"]')
    ?? target.querySelector<HTMLElement>(':scope > .slidev-icon-btn')
  if (!button?.title || (event.type === 'focusin' && !target.matches(':focus-visible')))
    return
  hideTooltip()
  const rect = button.getBoundingClientRect()
  tooltip.value = {
    target: button,
    label: button.title,
    left: rect.left + rect.width / 2,
    bottom: window.innerHeight - rect.top + 6,
  }
  button.removeAttribute('title')
}

watch([isFullscreen, moreOpen], () => hideTooltip())

const barStyle = computed(() => props.persist
  ? 'text-$slidev-controls-foreground bg-transparent'
  : 'rounded-md bg-main shadow-xl border border-main')

const RecordingControls = shallowRef<any>()
if (__SLIDEV_FEATURE_RECORD__)
  import('./RecordingControls.vue').then(v => RecordingControls.value = v.default)
</script>

<template>
  <nav ref="root" class="flex flex-col">
    <div
      class="slidev-nav-bar relative flex flex-wrap-reverse justify-center items-center text-xl gap-0.5 p-1 lg:p-2"
      :class="barStyle"
      @mouseleave="onMouseLeave"
      @pointerover="showTooltip"
      @pointerout="hideTooltip"
      @focusin="showTooltip"
      @focusout="hideTooltip()"
      @click.capture="hideTooltip()"
      @keydown.esc="hideTooltip()"
    >
      <IconButton v-if="!isEmbedded" :title="isFullscreen ? 'Close fullscreen' : 'Enter fullscreen'" @click="onFullscreenClick">
        <div v-if="isFullscreen" class="i-carbon:minimize" />
        <div v-else class="i-carbon:maximize" />
      </IconButton>
      <IconButton :disabled="!hasPrev" :aria-disabled="!hasPrev" title="Go to previous slide" @click="hasPrev && prev()">
        <div class="i-carbon:arrow-left" />
      </IconButton>
      <IconButton :disabled="!hasNext" :aria-disabled="!hasNext" title="Go to next slide" @click="hasNext && next()">
        <div class="i-carbon:arrow-right" />
      </IconButton>
      <div class="px2 my-auto">
        <span class="text-lg">{{ currentSlideNo }}</span>
        <span class="opacity-50 text-sm"> / {{ total }}</span>
      </div>
      <IconButton v-if="!isEmbedded" title="Show slide overview" @click="toggleOverview()">
        <div class="i-carbon:apps" />
      </IconButton>
      <IconButton
        v-if="configs.download && !__DEV__"
        title="Download as PDF"
        @click="downloadPDF"
      >
        <div class="i-carbon:download" />
      </IconButton>
      <IconButton
        v-if="__SLIDEV_FEATURE_BROWSER_EXPORTER__ && !isEmbedded && !isPresenter"
        title="Browser Exporter" to="/export"
      >
        <div class="i-carbon:document-pdf" />
      </IconButton>

      <template v-if="!isEmbedded">
        <IconButton
          v-if="isPresenter"
          :title="cursorStyle === 'laser'
            ? (showPresenterCursor ? 'Disable laser pointer' : 'Enable laser pointer')
            : (showPresenterCursor ? 'Hide presenter cursor' : 'Show presenter cursor')"
          :active="showPresenterCursor"
          @click="togglePresenterCursor()"
        >
          <template v-if="cursorStyle === 'laser'">
            <div v-if="showPresenterCursor" class="i-carbon-magic-wand-filled color-red-600 dark:color-red-400" />
            <div v-else class="i-carbon-magic-wand" />
          </template>
          <template v-else>
            <div v-if="showPresenterCursor" class="i-ph-cursor-fill" />
            <div v-else class="i-ph-cursor-duotone" />
          </template>
        </IconButton>
        <IconButton v-if="isPresenter" title="Play Mode" @click="exitPresenter">
          <div class="i-carbon:presentation-file" />
        </IconButton>
        <IconButton v-if="__SLIDEV_FEATURE_PRESENTER__ && isPresenterAvailable" title="Presenter Mode" @click="enterPresenter">
          <div class="i-carbon:user-speaker" />
        </IconButton>
        <IconButton v-if="isPresenter" title="Toggle Presenter Layout" class="aspect-ratio-initial flex items-center" @click="togglePresenterLayout">
          <div class="i-carbon:template" />
          {{ presenterLayout }}
        </IconButton>
        <div ref="more" class="flex" @keydown.esc="moreOpen = false">
          <IconButton title="More" :active="moreOpen" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen">
            <div class="i-carbon:overflow-menu-horizontal" />
          </IconButton>
          <div id="slidev-more-tools" v-show="moreOpen" class="slidev-more absolute bottom-full left-1/2 -translate-x-1/2 flex bg-main text-main border border-main rounded-md shadow-xl p-1 z-menu">
            <IconButton
              v-if="__DEV__ && __SLIDEV_FEATURE_EDITOR__"
              :title="showEditor ? 'Hide editor' : 'Show editor'"
              class="lt-md:hidden"
              @click="showEditor = !showEditor"
            >
              <div class="i-carbon:text-annotation-toggle" />
            </IconButton>
            <RecordingControls v-if="!isPresenter && !md && RecordingControls" />
            <IconButton
              v-if="__SLIDEV_FEATURE_DRAWINGS__ && (!configs.drawings.presenterOnly || isPresenter)"
              :title="drawingEnabled ? 'Hide drawing toolbar' : 'Show drawing toolbar'"
              @click="drawingEnabled = !drawingEnabled"
            >
              <div class="i-carbon:pen" />
            </IconButton>
            <IconButton
              v-if="!isColorSchemaConfigured"
              :title="isDark ? 'Switch to light mode theme' : 'Switch to dark mode theme'"
              @click="toggleDark()"
            >
              <div :class="isDark ? 'i-carbon-moon' : 'i-carbon-sun'" />
            </IconButton>
            <SyncControls v-if="__SLIDEV_FEATURE_PRESENTER__" />
            <MenuButton>
              <template #button="{ value }">
                <IconButton title="Settings" as="span" :active="value">
                  <div class="i-carbon:settings-adjust" />
                  <div v-if="hasViewerCssFilter" w-2 h-2 bg-primary rounded-full />
                </IconButton>
              </template>
              <template #menu><Settings /></template>
            </MenuButton>
            <IconButton
              v-if="!isPresenter && configs.info"
              title="Show info"
              @click="showInfoDialog = !showInfoDialog"
            >
              <div class="i-carbon:information" />
            </IconButton>
          </div>
        </div>
      </template>

      <CustomNavControls />
    </div>
    <Teleport to="body">
      <div v-if="tooltip" role="tooltip" class="slidev-nav-tooltip" :style="{ '--anchor': tooltip.left + 'px', bottom: tooltip.bottom + 'px' }">
        {{ tooltip.label }}
      </div>
    </Teleport>
  </nav>
</template>

<style scoped>
.slidev-more {
  width: max-content;
  max-width: 95vw;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
}
.slidev-more > :deep(.flex.relative) {
  position: static;
}
.slidev-more > :deep(.flex.relative > .z-menu) {
  bottom: 100%;
  left: 50%;
  transform: translateX(-50%);
  max-width: 95vw;
  max-height: 65vh;
  overflow: auto;
}
.slidev-nav-bar :deep(.slidev-icon-btn:is(:disabled, [aria-disabled="true"])) {
  pointer-events: auto;
  cursor: default;
}
.slidev-nav-tooltip {
  position: fixed;
  pointer-events: none;
  left: var(--anchor);
  transform: translateX(clamp(calc(0.5rem - var(--anchor)), -50%, calc(100vw - var(--anchor) - 100% - 0.5rem)));
  width: max-content;
  max-width: min(15rem, 80vw);
  white-space: normal;
  text-align: center;
  padding: 0.3rem 0.5rem;
  background: #222;
  color: white;
  border-radius: 0.3rem;
  font-size: 0.8rem;
  z-index: 10000;
}
</style>
