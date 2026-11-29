<script setup lang="ts">
import { fieldHtml, fieldStyle, fieldText } from '@prezzi/core/layout'
import BlockError from '../components/BlockError.vue'
import { validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../utils/schema'

const props = defineProps<{
  chip?: string
  title?: string
  subtitle?: string
  author?: string
}>()

const validationError =
  validateMaxLength('cover-centered', 'chip', props.chip && fieldText(props.chip), fieldMax('cover-centered', 'chip')) ??
  validateMaxLength('cover-centered', 'title', props.title && fieldText(props.title), fieldMax('cover-centered', 'title')) ??
  validateMaxLength('cover-centered', 'subtitle', props.subtitle && fieldText(props.subtitle), fieldMax('cover-centered', 'subtitle')) ??
  validateMaxLength('cover-centered', 'author', props.author, fieldMax('cover-centered', 'author'))
</script>

<template>
  <div class="slidev-layout cover-centered">
    <BlockError v-if="validationError" :message="validationError" />
    <template v-else>
      <!-- fieldHtml lets only escaped text and the inline formatting tags reach v-html. -->
      <!-- eslint-disable vue/no-v-html -->
      <div class="cover-centered-stack">
        <div v-if="$frontmatter.chip" class="chip-tag cover-centered-chip" data-frontmatter="chip" :style="fieldStyle($frontmatter, 'chip')" v-html="fieldHtml($frontmatter.chip)" />
        <h1 class="cover-centered-title" data-frontmatter="title" :style="fieldStyle($frontmatter, 'title')" v-html="fieldHtml($frontmatter.title)" />
        <div v-if="$frontmatter.subtitle" class="cover-centered-sub" data-frontmatter="subtitle" :style="fieldStyle($frontmatter, 'subtitle')" v-html="fieldHtml($frontmatter.subtitle)" />
      </div>
      <!-- eslint-enable vue/no-v-html -->
      <div class="cover-centered-mark">
        Syv.ai<span v-if="$frontmatter.author"> · {{ $frontmatter.author }}</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.cover-centered {
  padding: 0;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  position: relative;
  text-align: center;
}
.cover-centered-stack {
  display: flex;
  flex-direction: column;
  align-items: center;
  max-width: 78%;
}
.cover-centered-chip {
  margin-bottom: 1.4rem;
}
.cover-centered-title {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 3.5rem;
  line-height: 1;
  letter-spacing: -0.015em;
  margin: 0 0 1.1rem;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.cover-centered-sub {
  font-family: var(--font-body);
  font-size: 1rem;
  color: var(--subtitle);
}
.cover-centered-mark {
  position: absolute;
  bottom: 2rem;
  left: 0;
  right: 0;
  text-align: center;
  font-family: var(--font-body);
  font-weight: 500;
  font-size: 0.8rem;
  letter-spacing: -0.005em;
  color: var(--fg);
}
</style>
