<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateEachMaxLength, validateFrameText, validateRangeCount } from '../utils/assert-count'
import { itemMax, itemMaxAlt } from '../editor/schema'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  stats?: Array<{ value: string; label?: string; caption: string }>
}>()

const statCount = props.stats?.length ?? 0
const validationError =
  validateRangeCount(
    'stat-grid',
    'stats',
    statCount,
    1,
    8,
    'Beyond eight, split into multiple stat-grid slides.',
  ) ??
  validateFrameText('stat-grid', props) ??
  validateEachMaxLength('stat-grid', 'stats.value', props.stats?.map(s => s.value), itemMax('stat-grid', 'stats', 'value')) ??
  // The single-stat hero has room for a longer caption than the multi-stat grid.
  validateEachMaxLength('stat-grid', 'stats.caption', props.stats?.map(s => s.caption), statCount === 1 ? itemMaxAlt('stat-grid', 'stats', 'caption') : itemMax('stat-grid', 'stats', 'caption'))

const count = computed(() => statCount)
// Columns per row. 1-4 stay a single row; 5-8 wrap to two balanced rows
// (5-6 as three-wide, 7-8 as four-wide) so a partial second row never
// leaves a lone stat stranded. Flex + centering keeps partial rows centered.
const cols = computed(() => {
  if (statCount <= 4) return statCount
  if (statCount <= 6) return 3
  return 4
})
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="stat-grid" :data-cols="cols">
      <div
        v-for="(stat, i) in $frontmatter.stats"
        :key="i"
        class="stat-grid-cell"
      >
        <div class="stat-grid-num">{{ stat.value }}</div>
        <div v-if="stat.label" class="stat-grid-label">{{ stat.label }}</div>
        <div class="stat-grid-cap" v-html="stat.caption" />
      </div>
    </div>
  </SlideFrame>
</template>
