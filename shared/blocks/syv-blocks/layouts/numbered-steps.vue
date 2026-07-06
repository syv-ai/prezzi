<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateEachMaxLength, validateFrameText, validateMaxCount } from '../utils/assert-count'
import { itemMax } from '../editor/schema'
import { rowPadding } from '../utils/list-density'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  steps?: Array<{ title: string; body?: string }>
}>()

const stepCount = props.steps?.length ?? 0
const validationError =
  validateMaxCount('numbered-steps', 'steps', stepCount, 12) ??
  validateFrameText('numbered-steps', props) ??
  validateEachMaxLength('numbered-steps', 'steps.title', props.steps?.map(s => s.title), itemMax('numbered-steps', 'steps', 'title')) ??
  validateEachMaxLength('numbered-steps', 'steps.body', props.steps?.map(s => s.body), itemMax('numbered-steps', 'steps', 'body'))

const cols = computed(() => {
  if (stepCount > 12) return 3
  if (stepCount > 6) return 2
  return 1
})
const rowPad = computed(() => rowPadding(stepCount, cols.value))
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="numbered-steps-list" :style="{ '--cols': cols, '--row-pad': rowPad }">
      <div
        v-for="(step, i) in $frontmatter.steps"
        :key="i"
        class="numbered-steps-row"
      >
        <div class="numbered-steps-num">{{ i + 1 }}</div>
        <div>
          <div class="numbered-steps-title">{{ step.title }}</div>
          <div v-if="step.body" class="numbered-steps-desc">{{ step.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.numbered-steps-list {
  width: 100%;
  columns: var(--cols, 1);
  column-gap: 3rem;
}
.numbered-steps-row {
  break-inside: avoid;
  display: grid;
  grid-template-columns: 3rem 1fr;
  gap: 1.6rem;
  align-items: center;
  padding: var(--row-pad, 0.6rem) 0;
}
.numbered-steps-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 2.2rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
  text-align: right;
}
.numbered-steps-title {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.4rem;
  line-height: 1.15;
  color: var(--fg);
}
.numbered-steps-desc {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.4;
  color: var(--muted);
  margin-top: 0.25rem;
}
</style>
