<script setup lang="ts">
import SyvLogo from 'slidev-theme-syv/components/SyvLogo.vue'
import { fieldHtml, fieldText } from 'slidev-theme-syv/setup/visual-inline'
import BlockError from '../components/BlockError.vue'
import { validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

const props = defineProps<{
  chip?: string
  title?: string
  subtitle?: string
}>()

const validationError =
  validateMaxLength('cover-classic', 'chip', props.chip && fieldText(props.chip), fieldMax('cover-classic', 'chip')) ??
  validateMaxLength('cover-classic', 'title', props.title && fieldText(props.title), fieldMax('cover-classic', 'title')) ??
  validateMaxLength('cover-classic', 'subtitle', props.subtitle && fieldText(props.subtitle), fieldMax('cover-classic', 'subtitle'))

function positionStyle(offset?: { x: number, y: number }, scale: number | { x: number, y: number } = 1, rotate = 0, width?: number | { value: number }) {
  const value = typeof scale === 'number' ? String(scale) : `${scale.x} ${scale.y}`
  const cssWidth = typeof width === 'number' ? width : width?.value
  return { ...(offset && { translate: `${offset.x}px ${offset.y}px` }), scale: scale === 1 ? undefined : value, rotate: rotate ? `${rotate}deg` : undefined, width: cssWidth ? `${cssWidth}px` : undefined }
}
</script>

<template>
  <div class="slidev-layout cover-classic">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="cover-classic-grid">
      <!-- Only escaped text and the inline formatting tags (slidev-theme-syv/setup/visual-inline.ts) reach v-html. -->
      <!-- eslint-disable vue/no-v-html -->
      <div class="cover-classic-left">
        <div v-if="$frontmatter.chip" class="chip-tag cover-classic-chip" :style="positionStyle($frontmatter.visualPos?.chip, $frontmatter.visualScale?.chip, $frontmatter.visualRotate?.chip, $frontmatter.visualWidth?.chip)" v-html="fieldHtml($frontmatter.chip)" />
        <h1 class="cover-classic-title" :style="positionStyle($frontmatter.visualPos?.title, $frontmatter.visualScale?.title, $frontmatter.visualRotate?.title, $frontmatter.visualWidth?.title)" v-html="fieldHtml($frontmatter.title)" />
        <div v-if="$frontmatter.subtitle" class="cover-classic-sub" :style="positionStyle($frontmatter.visualPos?.subtitle, $frontmatter.visualScale?.subtitle, $frontmatter.visualRotate?.subtitle, $frontmatter.visualWidth?.subtitle)" v-html="fieldHtml($frontmatter.subtitle)" />
      </div>
      <div class="cover-classic-right">
        <SyvLogo class="cover-classic-logo" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.cover-classic {
  padding: 0;
}
.cover-classic-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  height: 100%;
  padding: 0 5rem;
  gap: 4rem;
}
.cover-classic-right {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cover-classic-chip {
  margin-bottom: 1.1rem;
}
.cover-classic-title {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 3.5rem;
  line-height: 0.98;
  letter-spacing: -0.015em;
  margin: 0 0 1rem;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.cover-classic-sub {
  font-family: var(--font-body);
  font-size: 1rem;
  color: var(--subtitle);
}
/* Both brand assets are trimmed to the same aspect, so a plain height
   renders identically under either preset. */
.cover-classic-logo {
  height: 8rem;
  width: auto;
}
</style>
