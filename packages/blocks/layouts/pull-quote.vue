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
