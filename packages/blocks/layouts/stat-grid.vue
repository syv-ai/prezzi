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
  stats?: Array<{ value: string; caption: string }>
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
        <div class="stat-grid-cap" v-html="stat.caption" />
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
/* Flex wrap (not grid) so a partial second row centers itself under a
   full first row instead of pinning left. Cell width is derived from the
   column count so N cells fill one row with the same gap. */
.stat-grid {
  --col-gap: 2.5rem;
  width: 100%;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: flex-start;
  gap: 2.75rem var(--col-gap);
  text-align: center;
}
.stat-grid-cell {
  flex: 0 0 auto;
  display: flex;
  flex-direction: column;
  align-items: center;
}
.stat-grid[data-cols="1"] .stat-grid-cell { width: 100%; }
.stat-grid[data-cols="2"] .stat-grid-cell { width: calc((100% - var(--col-gap)) / 2); }
.stat-grid[data-cols="3"] .stat-grid-cell { width: calc((100% - 2 * var(--col-gap)) / 3); }
.stat-grid[data-cols="4"] .stat-grid-cell { width: calc((100% - 3 * var(--col-gap)) / 4); }

.stat-grid-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 5rem;
  line-height: 0.95;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
}
.stat-grid[data-cols="1"] .stat-grid-num { font-size: 8rem; line-height: 0.9; }
.stat-grid[data-cols="3"] .stat-grid-num { font-size: 4rem; }
.stat-grid[data-cols="4"] .stat-grid-num { font-size: 3.25rem; }

.stat-grid-cap {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.4;
  margin-top: 0.9rem;
  max-width: 72%;
  color: var(--fg);
}
/* Single stat is the hero composition: bigger caption tracking the
   number's width. */
.stat-grid[data-cols="1"] .stat-grid-cap {
  font-size: 1rem;
  line-height: 1.45;
  margin-top: 1.5rem;
  max-width: min(28ch, 40%);
}
</style>
