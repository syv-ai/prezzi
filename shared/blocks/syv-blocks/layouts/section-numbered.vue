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

<style scoped>
.section-numbered-content {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.section-numbered-marker {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 6rem;
  line-height: 1;
  letter-spacing: 0.04em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
  margin-bottom: 2rem;
}
.section-numbered-title {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 3.5rem;
  line-height: 1;
  letter-spacing: -0.01em;
  margin: 0;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.section-numbered-sub {
  font-family: var(--font-body);
  font-size: 1rem;
  color: var(--subtitle);
  margin-top: 1.2rem;
}
</style>
