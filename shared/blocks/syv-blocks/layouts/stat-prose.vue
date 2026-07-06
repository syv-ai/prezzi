<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateFrameText, validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  value?: string
  caption?: string
  prose?: string
}>()

const validationError =
  validateFrameText('stat-prose', props) ??
  validateMaxLength('stat-prose', 'value', props.value, fieldMax('stat-prose', 'value')) ??
  validateMaxLength('stat-prose', 'caption', props.caption, fieldMax('stat-prose', 'caption')) ??
  validateMaxLength('stat-prose', 'prose', props.prose, fieldMax('stat-prose', 'prose'))
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="stat-prose-grid">
      <div class="stat-prose-stat">
        <div class="stat-prose-num">{{ $frontmatter.value }}</div>
        <div v-if="$frontmatter.caption" class="stat-prose-cap">{{ $frontmatter.caption }}</div>
      </div>
      <div class="body-prose" v-html="$frontmatter.prose" />
    </div>
  </SlideFrame>
</template>

<style scoped>
.stat-prose-grid {
  width: 100%;
  display: grid;
  grid-template-columns: 0.8fr 1fr;
  gap: 3rem;
  align-items: center;
}
.stat-prose-stat {
  display: flex;
  flex-direction: column;
}
.stat-prose-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 6rem;
  line-height: 0.95;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
}
.stat-prose-cap {
  font-family: var(--font-body);
  font-size: 0.9rem;
  line-height: 1.4;
  margin-top: 0.8rem;
  max-width: 70%;
  color: var(--muted);
}
</style>
