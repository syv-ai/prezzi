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
  centered?: boolean
}>()

const validationError =
  validateFrameText('question', props) ??
  validateMaxLength('question', 'question', props.question, fieldMax('question', 'question')) ??
  validateMaxLength('question', 'hint', props.hint, fieldMax('question', 'hint'))
</script>

<template>
  <SlideFrame :eyebrow="$frontmatter.eyebrow">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="question-content" :class="{ 'is-centered': $frontmatter.centered }">
      <h2 class="question-text">{{ $frontmatter.question }}</h2>
      <div v-if="$frontmatter.hint" class="question-hint">{{ $frontmatter.hint }}</div>
    </div>
  </SlideFrame>
</template>
