<script setup lang="ts">
import { useSlots } from 'vue'
import SyvLogo from '../components/SyvLogo.vue'
import { hasSlotContent } from '../setup/slot-content'
import { fieldHtml } from '../setup/visual-inline'

const slots = useSlots()
// Read on each render, not cached: the slot is not reactive and changes with the slide's body.
const hasBody = () => hasSlotContent(slots.default?.())

function positionStyle(offset?: { x: number; y: number }, scale: number | { x: number; y: number } = 1, rotate = 0, width?: number | { value: number }) {
  const value = typeof scale === 'number' ? String(scale) : `${scale.x} ${scale.y}`
  const cssWidth = typeof width === 'number' ? width : width?.value
  return { ...(offset && { translate: `${offset.x}px ${offset.y}px` }), scale: scale === 1 ? undefined : value, rotate: rotate ? `${rotate}deg` : undefined, width: cssWidth ? `${cssWidth}px` : undefined }
}

</script>

<template>
  <div class="slidev-layout cover w-full h-full bg-[var(--bg)] text-[var(--fg)]">
    <div class="h-full grid grid-cols-[1fr_auto] items-center gap-16 px-20">
      <div>
        <!-- Slide content replaces the title, as Slidev's cover does; a body of only comments does not. -->
        <h1
          v-if="hasBody()"
          class="syv-cover-title text-9xl font-light leading-[0.95] tracking-tight"
          style="color: var(--fg); font-family: var(--font-display); font-variation-settings: var(--display-variation);"
          :style="positionStyle($frontmatter.visualPos?.title, $frontmatter.visualScale?.title, $frontmatter.visualRotate?.title, $frontmatter.visualWidth?.title)"
        >
          <slot />
        </h1>
        <!-- Only escaped text and the inline formatting tags (setup/visual-inline.ts) reach v-html. -->
        <!-- eslint-disable-next-line vue/no-v-html -->
        <h1
          v-else
          class="syv-cover-title text-9xl font-light leading-[0.95] tracking-tight"
          style="color: var(--fg); font-family: var(--font-display); font-variation-settings: var(--display-variation);"
          :style="positionStyle($frontmatter.visualPos?.title, $frontmatter.visualScale?.title, $frontmatter.visualRotate?.title, $frontmatter.visualWidth?.title)"
          v-html="fieldHtml($frontmatter.title)"
        />
        <!-- eslint-disable-next-line vue/no-v-html -->
        <div
          v-if="$frontmatter.subtitle"
          class="syv-cover-subtitle mt-6 text-3xl font-light"
          style="color: var(--subtitle); font-family: var(--font-display);"
          :style="positionStyle($frontmatter.visualPos?.subtitle, $frontmatter.visualScale?.subtitle, $frontmatter.visualRotate?.subtitle, $frontmatter.visualWidth?.subtitle)"
          v-html="fieldHtml($frontmatter.subtitle)"
        />
      </div>
      <div class="flex justify-end items-center">
        <SyvLogo class="h-40 mr-30 w-auto" />
      </div>
    </div>
  </div>
</template>
