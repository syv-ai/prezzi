<script setup lang="ts">
import { useEventListener } from '@vueuse/core'
import { computed, inject, ref, watchEffect } from 'vue'
import { createFixedClicks } from '../composables/useClicks'
import { useNav } from '../composables/useNav'
import { CLICKS_MAX, injectionSlideReorder } from '../constants'
import { pathPrefix, slideAspect } from '../env'
import { currentOverviewPage, overviewRowCount } from '../logic/overview'
import { isScreenshotSupported } from '../logic/screenshot'
import { snapshotManager } from '../logic/snapshot'
import { breakpoints, showOverview, windowSize } from '../state'
import DrawingPreview from './DrawingPreview.vue'
import IconButton from './IconButton.vue'
import SlideContainer from './SlideContainer.vue'
import SlideWrapper from './SlideWrapper.vue'

const nav = useNav()
const { currentSlideNo, go: goSlide, slides } = nav

function close() {
  showOverview.value = false
}

function go(page: number) {
  goSlide(page)
  close()
}

function focus(page: number) {
  if (page === currentOverviewPage.value)
    return true
  return false
}

const xs = breakpoints.smaller('xs')
const sm = breakpoints.smaller('sm')

const padding = 4 * 16 * 2
const gap = 2 * 16
const cardWidth = computed(() => {
  if (xs.value)
    return windowSize.width.value - padding
  else if (sm.value)
    return (windowSize.width.value - padding - gap) / 2
  return 300
})

const rowCount = computed(() => {
  return Math.floor((windowSize.width.value - padding) / (cardWidth.value + gap))
})

const keyboardBuffer = ref<string>('')

// Drag and drop reordering, when an addon provides it. `marker` is where the dragged
// slide would land: before or after the card under the pointer.
const reorder = inject(injectionSlideReorder, undefined)
const dragged = ref<number>()
const marker = ref<{ no: number, side: 'before' | 'after' }>()
const append = computed(() => reorder?.append?.())
async function appendSlide() {
  if (await append.value?.run())
    close()
}

const landing = computed(() => {
  if (!dragged.value || !marker.value)
    return undefined
  const gap = marker.value.no + (marker.value.side === 'after' ? 1 : 0)
  return gap > dragged.value ? gap - 1 : gap
})

function onDragStart(e: DragEvent, no: number) {
  if (!reorder?.canMove(no))
    return
  dragged.value = no
  e.dataTransfer!.effectAllowed = 'move'
  e.dataTransfer!.setData('text/plain', String(no))
}

function onDragOver(e: DragEvent) {
  const from = dragged.value
  const card = (e.target as Element | null)?.closest<HTMLElement>('[data-overview-no]')
  if (!from || !reorder)
    return
  if (card) {
    const no = Number(card.dataset.overviewNo)
    const rect = card.getBoundingClientRect()
    marker.value = { no, side: e.clientX < rect.left + cardWidth.value / 2 ? 'before' : 'after' }
    if (landing.value === from || !reorder.canDrop(from, landing.value!))
      marker.value = undefined
  }
  if (marker.value) {
    e.preventDefault()
    e.dataTransfer!.dropEffect = 'move'
  }
}

function onDrop(e: DragEvent) {
  const from = dragged.value
  const to = landing.value
  onDragEnd()
  if (!from || !to || !reorder || !reorder.canDrop(from, to))
    return
  e.preventDefault()
  reorder.move(from, to)
}

function onDragEnd() {
  dragged.value = undefined
  marker.value = undefined
}

async function captureSlidesOverview() {
  showOverview.value = false
  await snapshotManager.startCapturing(nav)
  showOverview.value = true
}

useEventListener('keypress', (e) => {
  if (!showOverview.value) {
    keyboardBuffer.value = ''
    return
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    if (keyboardBuffer.value) {
      go(+keyboardBuffer.value)
      keyboardBuffer.value = ''
    }
    else {
      go(currentOverviewPage.value)
    }
    return
  }
  const num = Number.parseInt(e.key.replace(/\D/g, ''))
  if (Number.isNaN(num)) {
    keyboardBuffer.value = ''
    return
  }
  if (!keyboardBuffer.value && num === 0)
    return

  keyboardBuffer.value += String(num)

  // beyond the number of slides, reset
  if (+keyboardBuffer.value > slides.value.length) {
    keyboardBuffer.value = ''
    return
  }

  const extactMatch = slides.value.findIndex(i => `/${i.no}` === keyboardBuffer.value)
  if (extactMatch !== -1)
    currentOverviewPage.value = extactMatch + 1

  // When the input number is the largest at the number of digits, we go to that page directly.
  if (+keyboardBuffer.value * 10 > slides.value.length) {
    go(+keyboardBuffer.value)
    keyboardBuffer.value = ''
  }
})

watchEffect(() => {
  // Watch currentPage, make sure every time we open overview,
  // we focus on the right page.
  currentOverviewPage.value = currentSlideNo.value
  // Watch rowCount, make sure up and down shortcut work correctly.
  overviewRowCount.value = rowCount.value
})
</script>

<template>
  <Transition
    enter-active-class="duration-150 ease-out"
    enter-from-class="opacity-0 scale-102 !backdrop-blur-0px"
    leave-active-class="duration-200 ease-in"
    leave-to-class="opacity-0 scale-102 !backdrop-blur-0px"
  >
    <div
      v-if="showOverview"
      class="fixed left-0 right-0 top-0 h-[calc(var(--vh,1vh)*100)] z-modal bg-main !bg-opacity-75 p-16 py-20 overflow-y-auto backdrop-blur-5px select-none"
      @click="close"
    >
      <div
        class="grid gap-y-4 gap-x-8 w-full"
        :style="`grid-template-columns: repeat(auto-fit,minmax(${cardWidth}px,1fr))`"
        @dragover="onDragOver"
        @drop="onDrop"
      >
        <div
          v-for="(route, idx) of slides"
          :key="route.no"
          class="relative"
          :class="dragged === route.no ? 'opacity-40' : ''"
          :data-overview-no="route.no"
          :draggable="reorder?.canMove(route.no) ? 'true' : undefined"
          @dragstart="onDragStart($event, route.no)"
          @dragend="onDragEnd"
        >
          <div
            v-if="marker?.no === route.no"
            class="absolute top-0 bottom-0 w-1 rounded bg-primary pointer-events-none"
            :style="`left: ${marker.side === 'before' ? -gap / 2 - 2 : cardWidth + gap / 2 - 2}px`"
          />
          <div
            class="inline-block border rounded overflow-hidden bg-main hover:border-primary transition"
            :class="(focus(idx + 1) || currentOverviewPage === idx + 1) ? 'border-primary' : 'border-main'"
            @click="go(route.no)"
          >
            <SlideContainer
              :key="route.no"
              :no="route.no"
              :use-snapshot="true"
              :width="cardWidth"
              class="pointer-events-none"
            >
              <SlideWrapper
                :clicks-context="createFixedClicks(route, CLICKS_MAX)"
                :route="route"
                render-context="overview"
              />
              <DrawingPreview :page="route.no" />
            </SlideContainer>
          </div>
          <div
            class="absolute top-0"
            :style="`left: ${cardWidth + 5}px`"
          >
            <template v-if="keyboardBuffer && String(idx + 1).startsWith(keyboardBuffer)">
              <span class="text-green font-bold">{{ keyboardBuffer }}</span>
              <span class="opacity-50">{{ String(idx + 1).slice(keyboardBuffer.length) }}</span>
            </template>
            <span v-else class="opacity-50">
              {{ idx + 1 }}
            </span>
          </div>
        </div>
        <button
          v-if="append"
          type="button"
          class="group relative inline-flex items-center justify-center self-start border-2 border-dashed border-current rounded opacity-50 hover:opacity-100 focus-visible:opacity-100 hover:border-primary focus-visible:border-primary transition"
          :style="{ width: cardWidth + 'px', height: cardWidth / slideAspect + 'px' }"
          :aria-label="append.label"
          @dragover.stop="marker = undefined"
          @keydown.enter.stop
          @keydown.space.stop
          @keypress.stop
          @click.stop="appendSlide"
        >
          <div class="i-carbon:add text-4xl" aria-hidden="true" />
          <span aria-hidden="true" class="absolute bottom-2 bg-main rounded px-2 py-1 text-sm shadow opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100">{{ append.label }}</span>
        </button>
      </div>
    </div>
  </Transition>
  <div
    v-show="showOverview"
    class="fixed top-4 right-4 z-modal text-gray-400 flex flex-col items-center gap-2"
  >
    <IconButton title="Close" class="text-2xl" @click="close">
      <div class="i-carbon:close" />
    </IconButton>
    <IconButton
      v-if="__SLIDEV_FEATURE_PRESENTER__"
      as="a"
      title="Slides Overview"
      target="_blank"
      :href="`${pathPrefix}overview`"
      tab-index="-1"
      class="text-2xl"
    >
      <div class="i-carbon:list-boxes" />
    </IconButton>
    <IconButton
      v-if="__DEV__ && isScreenshotSupported"
      title="Capture slides as images"
      class="text-2xl"
      @click="captureSlidesOverview"
    >
      <div class="i-carbon:drop-photo" />
    </IconButton>
  </div>
</template>
