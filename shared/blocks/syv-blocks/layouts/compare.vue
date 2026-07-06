<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateEachMaxLength, validateFrameText, validateRangeCount } from '../utils/assert-count'
import { itemMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  columns?: Array<{
    eyebrow: string
    title: string
    body: string
    accent?: boolean
  }>
}>()

const colCount = props.columns?.length ?? 0
const validationError =
  validateRangeCount(
    'compare',
    'columns',
    colCount,
    2,
    4,
    'Reduce to 2-4 columns or split across slides.',
  ) ??
  validateFrameText('compare', props) ??
  validateEachMaxLength('compare', 'columns.eyebrow', props.columns?.map(c => c.eyebrow), itemMax('compare', 'columns', 'eyebrow')) ??
  validateEachMaxLength('compare', 'columns.title', props.columns?.map(c => c.title), itemMax('compare', 'columns', 'title')) ??
  validateEachMaxLength('compare', 'columns.body', props.columns?.map(c => c.body), itemMax('compare', 'columns', 'body'))

const count = computed(() => colCount)
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="compare-grid" :data-count="count">
      <div
        v-for="(col, i) in $frontmatter.columns"
        :key="i"
        class="compare-col"
        :class="{ 'has-rule': i > 0 }"
      >
        <div class="eyebrow compare-eb" :class="{ accent: col.accent }">{{ col.eyebrow }}</div>
        <h3 class="compare-title">{{ col.title }}</h3>
        <div class="compare-body" v-html="col.body" />
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.compare-grid {
  width: 100%;
  display: grid;
  align-items: start;
}
.compare-grid[data-count="2"] { grid-template-columns: repeat(2, 1fr); }
.compare-grid[data-count="3"] { grid-template-columns: repeat(3, 1fr); }
.compare-grid[data-count="4"] { grid-template-columns: repeat(4, 1fr); }

.compare-col {
  padding: 0 1.6rem;
  display: flex;
  flex-direction: column;
}
.compare-col:first-child {
  padding-left: 0;
}
.compare-col:last-child {
  padding-right: 0;
}
.compare-col.has-rule {
  border-left: 1px solid var(--rule);
}
.compare-eb {
  margin-bottom: 0.6rem;
}
.compare-title {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.5rem;
  line-height: 1.15;
  margin: 0 0 0.8rem;
  color: var(--fg);
}
.compare-body {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--fg);
}
</style>
