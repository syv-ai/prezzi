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
  items?: Array<{ title: string; body?: string }>
  columns?: number
}>()

const itemCount = props.items?.length ?? 0
const validationError =
  validateMaxCount('agenda-numbered', 'items', itemCount, 15) ??
  validateFrameText('agenda-numbered', props) ??
  validateEachMaxLength('agenda-numbered', 'items.title', props.items?.map(i => i.title), itemMax('agenda-numbered', 'items', 'title')) ??
  validateEachMaxLength('agenda-numbered', 'items.body', props.items?.map(i => i.body), itemMax('agenda-numbered', 'items', 'body'))

const cols = computed(() => {
  if (props.columns) return props.columns
  // At most five items per column, up to three columns.
  return Math.min(3, Math.ceil(itemCount / 5)) || 1
})
const rowPad = computed(() => rowPadding(itemCount, cols.value))

function pad(n: number): string {
  return String(n).padStart(2, '0')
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
    <div v-else class="frame-fill agenda-numbered-list" :style="{ '--cols': cols, '--row-pad': rowPad }">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="agenda-numbered-row"
      >
        <div class="section-marker tabular agenda-numbered-num">{{ pad(i + 1) }}</div>
        <div>
          <div class="row-title">{{ item.title }}</div>
          <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.agenda-numbered-list {
  width: 100%;
  columns: var(--cols, 1);
  column-gap: 3rem;
}
.agenda-numbered-row {
  break-inside: avoid;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2rem;
  align-items: center;
  padding: var(--row-pad, 0.6rem) 0;
}
.agenda-numbered-num {
  align-self: center;
}
</style>
