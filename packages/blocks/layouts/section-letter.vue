<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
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
  validateMaxLength('section-letter', 'title', props.title, fieldMax('section-letter', 'title')) ??
  validateMaxLength('section-letter', 'subtitle', props.subtitle, fieldMax('section-letter', 'subtitle')) ??
  validateMaxLength('section-letter', 'source', props.source, fieldMax('section-letter', 'source'))
</script>

<template>
  <SlideFrame :source="$frontmatter.source">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="section-letter-content">
      <div class="section-letter-marker">{{ $frontmatter.marker }}</div>
      <h1 class="section-letter-title">{{ $frontmatter.title }}</h1>
      <div v-if="$frontmatter.subtitle" class="section-letter-sub">{{ $frontmatter.subtitle }}</div>
    </div>
  </SlideFrame>
</template>
