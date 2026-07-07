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
  numbered?: boolean
  items?: Array<{ marker?: string; title: string; body?: string }>
  columns?: number
}>()

const itemCount = props.items?.length ?? 0
const validationError =
  validateMaxCount('agenda', 'items', itemCount, 15) ??
  validateFrameText('agenda', props) ??
  validateEachMaxLength('agenda', 'items.marker', props.items?.map(i => i.marker), itemMax('agenda', 'items', 'marker')) ??
  validateEachMaxLength('agenda', 'items.title', props.items?.map(i => i.title), itemMax('agenda', 'items', 'title')) ??
  validateEachMaxLength('agenda', 'items.body', props.items?.map(i => i.body), itemMax('agenda', 'items', 'body'))

const cols = computed(() => {
  if (props.columns) return props.columns
  // At most five items per column, up to three columns.
  return Math.min(3, Math.ceil(itemCount / 5)) || 1
})
const rowPad = computed(() => rowPadding(itemCount, cols.value))

function pad(n: number): string {
  return String(n).padStart(2, '0')
}
// The left marker: auto sequence numerals when `numbered`, otherwise the
// author's per-item marker (a time, a range, a letter). An empty marker
// makes the row collapse to a single full-width column.
function markerFor(item: { marker?: string }, i: number, numbered?: boolean): string {
  return numbered ? pad(i + 1) : (item.marker ?? '')
}
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="frame-fill agenda-list" :style="{ '--cols': cols, '--row-pad': rowPad }">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="agenda-row"
        :class="{ 'no-marker': !markerFor(item, i, $frontmatter.numbered) }"
      >
        <div v-if="markerFor(item, i, $frontmatter.numbered)" class="agenda-marker">{{ markerFor(item, i, $frontmatter.numbered) }}</div>
        <div>
          <div class="row-title">{{ item.title }}</div>
          <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.agenda-list {
  width: 100%;
  columns: var(--cols, 1);
  column-gap: 3rem;
}
.agenda-row {
  break-inside: avoid;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1.75rem;
  align-items: center;
  padding: var(--row-pad, 0.6rem) 0;
}
.agenda-row.no-marker {
  grid-template-columns: 1fr;
  gap: 0;
}
.agenda-marker {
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
