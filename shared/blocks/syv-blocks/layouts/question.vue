<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateFrameText, validateMaxLength } from '../utils/assert-count'
import { fieldMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  eyebrow?: string
  question?: string
  hint?: string
}>()

const validationError =
  validateFrameText('question', props) ??
  validateMaxLength('question', 'question', props.question, fieldMax('question', 'question')) ??
  validateMaxLength('question', 'hint', props.hint, fieldMax('question', 'hint'))
</script>

<template>
  <SlideFrame :eyebrow="$frontmatter.eyebrow">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="question-content">
      <h2 class="question-text">{{ $frontmatter.question }}</h2>
      <div v-if="$frontmatter.hint" class="question-hint">{{ $frontmatter.hint }}</div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.question-content {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
}
.question-text {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 3.25rem;
  line-height: 1.1;
  letter-spacing: -0.005em;
  margin: 0;
  max-width: 92%;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.question-hint {
  font-family: var(--font-body);
  font-size: 0.95rem;
  margin-top: 1.5rem;
  color: var(--muted);
}
</style>
