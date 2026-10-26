<script setup lang="ts">
/** Items ranked by value, drawn from data only; rows glide to their new place when the order changes. */
defineProps<{ items: { id: string; label: string; value: number }[]; selectable?: boolean; valueLabel?: string; compact?: boolean }>()
const emit = defineEmits<{ select: [id: string] }>()
</script>

<template>
  <TransitionGroup tag="ol" name="rank" class="ranked-list" :class="{ 'ranked-compact': compact }" :style="compact ? { '--ranked-rows': Math.ceil(items.length / 2) } : undefined">
    <li
      v-for="(item, index) in items"
      :key="item.id"
      class="ranked-row"
      :class="{ 'ranked-selectable': selectable }"
      @click="selectable && emit('select', item.id)"
    >
      <span class="ranked-place">{{ index + 1 }}</span>
      <span class="ranked-label">{{ item.label }}</span>
      <span class="ranked-value"><template v-if="valueLabel">{{ valueLabel }} </template>{{ item.value }}</span>
    </li>
  </TransitionGroup>
</template>

<style scoped>
.ranked-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 0.6rem; position: relative; }
.ranked-row {
  display: flex; align-items: center; gap: 1.2rem; padding: 0.8rem 1.3rem;
  background: var(--surface); border-radius: 0.7rem; font-size: 1.2rem; color: var(--fg);
  transition: background-color 0.3s ease;
}
.ranked-compact { display: grid; grid-template-columns: 1fr 1fr; grid-template-rows: repeat(var(--ranked-rows, 5), auto); grid-auto-flow: column; gap: 0.5rem 1.2rem; }
.ranked-compact .ranked-row { padding: 0.5rem 1.1rem; font-size: 1.05rem; }
.ranked-selectable { cursor: pointer; }
.ranked-selectable:hover { background: var(--surface-strong); }
.ranked-place { font-family: var(--font-display); font-weight: 600; color: var(--muted); min-width: 1.5rem; font-variant-numeric: tabular-nums; }
.ranked-label { flex: 1; overflow-wrap: anywhere; }
.ranked-value { font-family: var(--font-display); font-weight: 700; color: var(--accent); font-variant-numeric: tabular-nums; }
.rank-move { transition: transform 0.5s ease; }
.rank-enter-from { opacity: 0; transform: translateY(0.5rem); }
.rank-enter-active { transition: opacity 0.4s, transform 0.4s; }
.rank-leave-active { transition: opacity 0.3s; position: absolute; left: 0; right: 0; }
.rank-leave-to { opacity: 0; }
</style>
