<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateEachMaxLength, validateFrameText, validateRangeCount } from '../utils/assert-count'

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
    4,
    'Split into multiple stat-grid slides.',
  ) ??
  validateFrameText('stat-grid', props) ??
  validateEachMaxLength('stat-grid', 'stats.value', props.stats?.map(s => s.value), 8) ??
  // The single-stat hero has room for a longer caption than the 2-4 grid.
  validateEachMaxLength('stat-grid', 'stats.caption', props.stats?.map(s => s.caption), statCount === 1 ? 200 : 120)

const count = computed(() => statCount)
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="stat-grid" :data-count="count">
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
.stat-grid {
  width: 100%;
  display: grid;
  gap: 2.5rem;
  align-items: start;
  text-align: center;
}
.stat-grid[data-count="1"] { grid-template-columns: 1fr; }
.stat-grid[data-count="2"] { grid-template-columns: repeat(2, 1fr); }
.stat-grid[data-count="3"] { grid-template-columns: repeat(3, 1fr); }
.stat-grid[data-count="4"] { grid-template-columns: repeat(4, 1fr); }

.stat-grid-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
}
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
.stat-grid[data-count="1"] .stat-grid-num { font-size: 8rem; line-height: 0.9; }
.stat-grid[data-count="3"] .stat-grid-num { font-size: 4rem; }
.stat-grid[data-count="4"] .stat-grid-num { font-size: 3.25rem; }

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
.stat-grid[data-count="1"] .stat-grid-cap {
  font-size: 1rem;
  line-height: 1.45;
  margin-top: 1.5rem;
  max-width: min(28ch, 40%);
}
</style>
