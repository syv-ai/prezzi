<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateEachMaxLength, validateFrameText, validateMaxCount } from '../utils/assert-count'
import { itemMax } from '../editor/schema'
import { rowPadding } from '../utils/list-density'

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  items?: Array<{ time: string; title: string; body?: string }>
  columns?: number
}>()

const itemCount = props.items?.length ?? 0
const validationError =
  validateMaxCount('agenda-time', 'items', itemCount, 15) ??
  validateFrameText('agenda-time', props) ??
  validateEachMaxLength('agenda-time', 'items.time', props.items?.map(i => i.time), itemMax('agenda-time', 'items', 'time')) ??
  validateEachMaxLength('agenda-time', 'items.title', props.items?.map(i => i.title), itemMax('agenda-time', 'items', 'title')) ??
  validateEachMaxLength('agenda-time', 'items.body', props.items?.map(i => i.body), itemMax('agenda-time', 'items', 'body'))

const cols = computed(() => {
  if (props.columns) return props.columns
  // At most five items per column, up to three columns.
  return Math.min(3, Math.ceil(itemCount / 5)) || 1
})
const rowPad = computed(() => rowPadding(itemCount, cols.value))
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="frame-fill agenda-time-list" :style="{ '--cols': cols, '--row-pad': rowPad }">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="agenda-time-row"
        :class="{ 'no-time': !item.time }"
      >
        <div v-if="item.time" class="agenda-time-cell">{{ item.time }}</div>
        <div>
          <div class="row-title">{{ item.title }}</div>
          <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.agenda-time-list {
  width: 100%;
  columns: var(--cols, 1);
  column-gap: 3rem;
}
.agenda-time-row {
  break-inside: avoid;
  display: grid;
  grid-template-columns: 8rem 1fr;
  gap: 1.75rem;
  align-items: center;
  padding: var(--row-pad, 0.6rem) 0;
}
.agenda-time-row.no-time {
  grid-template-columns: 1fr;
  gap: 0;
}
.agenda-time-cell {
  font-family: var(--font-display);
  font-variant-numeric: tabular-nums;
  font-size: 2.4rem;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
  align-self: center;
}
</style>
