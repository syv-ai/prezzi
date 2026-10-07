<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  index?: number
  title?: string
  subtitle?: string
  source?: string
}>()

const validationError =
  validateMaxLength('section-numbered', 'title', props.title, fieldMax('section-numbered', 'title')) ??
  validateMaxLength('section-numbered', 'subtitle', props.subtitle, fieldMax('section-numbered', 'subtitle')) ??
  validateMaxLength('section-numbered', 'source', props.source, fieldMax('section-numbered', 'source'))

const marker = computed(() => {
  const n = Number(props.index ?? 0)
  return String(n).padStart(2, '0')
})
</script>

<template>
  <SlideFrame :source="$frontmatter.source">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="section-numbered-content">
      <div class="section-numbered-marker">{{ marker }}</div>
      <h1 class="section-numbered-title">{{ $frontmatter.title }}</h1>
      <div v-if="$frontmatter.subtitle" class="section-numbered-sub">{{ $frontmatter.subtitle }}</div>
    </div>
  </SlideFrame>
</template>
