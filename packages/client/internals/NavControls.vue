<script setup lang="ts">
import { computed, ref, shallowRef } from 'vue'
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

const root = ref<HTMLDivElement>()
function onMouseLeave() {
  if (root.value && activeElement.value && root.value.contains(activeElement.value))
    activeElement.value.blur()
}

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
      class="slidev-nav-bar flex flex-wrap-reverse justify-center items-center text-xl gap-0.5 p-1 lg:p-2"
      :class="barStyle"
      @mouseleave="onMouseLeave"
    >
      <IconButton v-if="!isEmbedded" :title="isFullscreen ? 'Close fullscreen' : 'Enter fullscreen'" @click="onFullscreenClick">
        <div v-if="isFullscreen" class="i-carbon:minimize" />
        <div v-else class="i-carbon:maximize" />
      </IconButton>
      <IconButton :disabled="!hasPrev" title="Go to previous slide" @click="prev">
        <div class="i-carbon:arrow-left" />
      </IconButton>
      <IconButton :disabled="!hasNext" title="Go to next slide" @click="next">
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
        v-if="__DEV__ && __SLIDEV_FEATURE_EDITOR__ && !isEmbedded"
        :title="showEditor ? 'Hide editor' : 'Show editor'"
        class="lt-md:hidden"
        @click="showEditor = !showEditor"
      >
        <div class="i-carbon:text-annotation-toggle" />
      </IconButton>
      <IconButton
        v-if="!isPresenter && configs.download && !__DEV__"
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
          :title="cursorStyle === 'laser' ? (showPresenterCursor ? 'Disable laser pointer' : 'Enable laser pointer') : (showPresenterCursor ? 'Hide presenter cursor' : 'Show presenter cursor')"
          :active="showPresenterCursor"
          @click="togglePresenterCursor()"
        >
          <div :class="showPresenterCursor ? 'i-carbon-magic-wand-filled' : 'i-carbon-magic-wand'" />
        </IconButton>
        <IconButton v-if="isPresenter" title="Toggle Presenter Layout" @click="togglePresenterLayout">
          <div class="i-carbon:template" />
          {{ presenterLayout }}
        </IconButton>
        <IconButton v-if="isPresenter" title="Play Mode" @click="exitPresenter">
          <div class="i-carbon:presentation-file" />
        </IconButton>
        <IconButton v-if="__SLIDEV_FEATURE_PRESENTER__ && isPresenterAvailable" title="Presenter Mode" @click="enterPresenter">
          <div class="i-carbon:user-speaker" />
        </IconButton>

        <MenuButton>
          <template #button="{ value }">
            <IconButton title="More" :active="value">
              <div class="i-carbon:overflow-menu-horizontal" />
            </IconButton>
          </template>
          <template #menu>
            <div class="flex flex-col items-stretch p-1">
              <RecordingControls v-if="!isPresenter && !md && RecordingControls" />
              <IconButton
                v-if="__SLIDEV_FEATURE_DRAWINGS__ && (!configs.drawings.presenterOnly || isPresenter)"
                :title="drawingEnabled ? 'Hide drawing toolbar' : 'Show drawing toolbar'"
                @click="drawingEnabled = !drawingEnabled"
              >
                <div class="i-carbon:pen" />
                Drawing
              </IconButton>
              <IconButton
                v-if="!isColorSchemaConfigured"
                :title="isDark ? 'Switch to light mode theme' : 'Switch to dark mode theme'"
                @click="toggleDark()"
              >
                <div :class="isDark ? 'i-carbon-moon' : 'i-carbon-sun'" />
                Theme
              </IconButton>
              <SyncControls v-if="__SLIDEV_FEATURE_PRESENTER__" />
              <MenuButton>
                <template #button="{ value }">
                  <IconButton title="Settings" :active="value">
                    <div class="i-carbon:settings-adjust" />
                    Settings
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
                Info
              </IconButton>
            </div>
          </template>
        </MenuButton>
      </template>

      <CustomNavControls />
    </div>
  </nav>
</template>
