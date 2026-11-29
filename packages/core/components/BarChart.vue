<script setup lang="ts">
import { computed } from 'vue'

/**
 * Horizontal bars for a list of values, drawn from data only. By default the
 * bars stack; with `rows` each bar sits at a given offset and height, so a
 * parent can lay bars behind text it renders itself (a poll's options).
 */
const props = withDefaults(defineProps<{
  values: number[]
  /** Indices drawn in the success colour (a quiz's correct answers). */
  highlight?: number[]
  /** Each bar's box in px, relative to the chart (behind a slot's rows). */
  rows?: { top: number; left: number; width: number; height: number }[]
  /** Show each value's share of the total after the bar. */
  showShare?: boolean
  /** What a full bar means: the largest value, or the total (a poll's bars then read as shares). */
  scale?: 'max' | 'total'
}>(), { highlight: () => [], rows: undefined, showShare: true, scale: 'max' })

const total = computed(() => props.values.reduce((a, b) => a + b, 0))
const max = computed(() => props.scale === 'total' ? Math.max(1, total.value) : Math.max(1, ...props.values))
const bars = computed(() => props.values.map((value, index) => ({
  value,
  width: `${(value / max.value) * 100}%`,
  share: total.value ? Math.round((value / total.value) * 100) : 0,
  highlight: props.highlight.includes(index),
  row: props.rows?.[index],
})))
</script>

<template>
  <div class="bar-chart" :class="{ 'bar-chart-overlay': !!rows }">
    <div
      v-for="(bar, index) in bars"
      :key="index"
      class="bar-row"
      :style="bar.row ? { top: `${bar.row.top}px`, left: `${bar.row.left}px`, width: `${bar.row.width}px`, height: `${bar.row.height}px` } : undefined"
    >
      <div class="bar-fill" :class="{ 'bar-highlight': bar.highlight }" :style="{ width: bar.width }" />
      <span class="bar-value">{{ bar.value }}<template v-if="showShare && total"> · {{ bar.share }}%</template></span>
    </div>
  </div>
</template>

<style scoped>
.bar-chart { display: flex; flex-direction: column; gap: 0.75rem; }
.bar-chart-overlay { position: absolute; inset: 0; pointer-events: none; }
.bar-chart-overlay .bar-row { position: absolute; min-height: 0; }
.bar-row { position: relative; display: flex; align-items: center; min-height: 2.6rem; }
.bar-fill {
  position: absolute; inset: 0 auto 0 0; min-width: 0.35rem;
  background: color-mix(in srgb, var(--prezzi-accent) 38%, transparent); border-radius: 0.7rem;
  transition: width 0.7s cubic-bezier(0.22, 1, 0.36, 1), background-color 0.4s;
}
.bar-highlight { background: color-mix(in srgb, #22c55e 40%, transparent); }
.bar-value {
  position: absolute; right: 1.3rem; font-family: var(--prezzi-font-display); font-weight: 600;
  font-variant-numeric: tabular-nums; color: var(--prezzi-fg); font-size: 1.15rem;
}
</style>
