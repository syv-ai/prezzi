<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import { fieldHtml, fieldText } from 'slidev-theme-syv/setup/visual-inline'
import BlockError from '../components/BlockError.vue'
import { validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  marker?: string
  title?: string
  subtitle?: string
  source?: string
}>()

const validationError =
  validateMaxLength('section-letter', 'marker', props.marker, fieldMax('section-letter', 'marker')) ??
  validateMaxLength('section-letter', 'title', props.title && fieldText(props.title), fieldMax('section-letter', 'title')) ??
  validateMaxLength('section-letter', 'subtitle', props.subtitle && fieldText(props.subtitle), fieldMax('section-letter', 'subtitle')) ??
  validateMaxLength('section-letter', 'source', props.source, fieldMax('section-letter', 'source'))
</script>

<template>
  <SlideFrame :source="$frontmatter.source">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="section-letter-content">
      <div class="section-letter-marker">{{ $frontmatter.marker }}</div>
      <!-- A title or subtitle formatted on a cover keeps its formatting here. Only escaped text and
           the inline formatting tags (slidev-theme-syv/setup/visual-inline.ts) reach v-html. -->
      <!-- eslint-disable vue/no-v-html -->
      <h1 class="section-letter-title" v-html="fieldHtml($frontmatter.title)" />
      <div v-if="$frontmatter.subtitle" class="section-letter-sub" v-html="fieldHtml($frontmatter.subtitle)" />
      <!-- eslint-enable vue/no-v-html -->
    </div>
  </SlideFrame>
</template>
