<script setup lang="ts">
import SyvLogo from 'slidev-theme-syv/components/SyvLogo.vue'
import { fieldHtml, fieldStyle, fieldText } from '@prezzi/core/layout'
import BlockError from '../components/BlockError.vue'
import { validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../utils/schema'

const props = defineProps<{
  chip?: string
  title?: string
  subtitle?: string
}>()

const validationError =
  validateMaxLength('cover-classic', 'chip', props.chip && fieldText(props.chip), fieldMax('cover-classic', 'chip')) ??
  validateMaxLength('cover-classic', 'title', props.title && fieldText(props.title), fieldMax('cover-classic', 'title')) ??
  validateMaxLength('cover-classic', 'subtitle', props.subtitle && fieldText(props.subtitle), fieldMax('cover-classic', 'subtitle'))

</script>

<template>
  <div class="slidev-layout cover-classic">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="cover-classic-grid">
      <!-- fieldHtml lets only escaped text and the inline formatting tags reach v-html. -->
      <!-- eslint-disable vue/no-v-html -->
      <div class="cover-classic-left">
        <div v-if="$frontmatter.chip" class="chip-tag cover-classic-chip" data-frontmatter="chip" :style="fieldStyle($frontmatter, 'chip')" v-html="fieldHtml($frontmatter.chip)" />
        <h1 class="cover-classic-title" data-frontmatter="title" :style="fieldStyle($frontmatter, 'title')" v-html="fieldHtml($frontmatter.title)" />
        <div v-if="$frontmatter.subtitle" class="cover-classic-sub" data-frontmatter="subtitle" :style="fieldStyle($frontmatter, 'subtitle')" v-html="fieldHtml($frontmatter.subtitle)" />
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
