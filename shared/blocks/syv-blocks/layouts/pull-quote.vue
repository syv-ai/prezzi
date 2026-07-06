<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateFrameText, validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  source?: string
  quote?: string
  attribution?: string
  role?: string
}>()

const validationError =
  validateFrameText('pull-quote', props) ??
  validateMaxLength('pull-quote', 'quote', props.quote, fieldMax('pull-quote', 'quote')) ??
  validateMaxLength('pull-quote', 'attribution', props.attribution, fieldMax('pull-quote', 'attribution')) ??
  validateMaxLength('pull-quote', 'role', props.role, fieldMax('pull-quote', 'role'))
</script>

<template>
  <SlideFrame :source="$frontmatter.source">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="pull-quote-content">
      <div class="pull-quote-mark">&ldquo;</div>
      <div class="pull-quote-text">{{ $frontmatter.quote }}</div>
      <div v-if="$frontmatter.attribution" class="pull-quote-attr-line">
        <span class="pull-quote-attr-bar" />
        <span class="pull-quote-attr-name">{{ $frontmatter.attribution }}</span>
      </div>
      <div v-if="$frontmatter.role" class="pull-quote-role">{{ $frontmatter.role }}</div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.pull-quote-content {
  width: 100%;
  max-width: 64ch;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.pull-quote-mark {
  font-family: var(--font-display);
  font-size: 5rem;
  line-height: 0.7;
  color: var(--accent);
  margin-bottom: 0.6rem;
  font-variation-settings: var(--display-variation);
}
.pull-quote-text {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 2.25rem;
  line-height: 1.18;
  letter-spacing: -0.005em;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.pull-quote-attr-line {
  display: flex;
  align-items: center;
  gap: 0.7rem;
  margin-top: 1.6rem;
}
.pull-quote-attr-bar {
  display: inline-block;
  width: 1.5rem;
  height: 2px;
  background: var(--accent);
}
.pull-quote-attr-name {
  font-family: var(--font-body);
  font-size: 0.95rem;
  color: var(--fg);
  font-weight: 500;
}
.pull-quote-role {
  font-family: var(--font-body);
  font-size: 0.85rem;
  color: var(--muted);
  margin-top: 0.3rem;
  margin-left: 2.2rem;
}
</style>
