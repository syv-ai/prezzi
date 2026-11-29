<script setup lang="ts">
import { computed } from 'vue'
import { audienceMode, audienceUi } from '../setup/audience-ui'

/** The quiz leaderboard for the session: points summed over every quiz question so far. The slot is its heading. */
const props = defineProps<{ top?: number | string }>()
const mode = computed(audienceMode)
const items = computed(() => (audienceUi.final?.leaderboard ?? audienceUi.snapshot?.leaderboard ?? [])
  .slice(0, Number(props.top ?? 10))
  .map((row, index) => ({ id: `${index}-${row.name}`, label: row.name, value: row.points })))
</script>

<template>
  <div class="audience-element audience-leaderboard">
    <div class="audience-slot"><slot /></div>
    <RankedList v-if="mode === 'live' || mode === 'final'" :items="items" :compact="items.length > 5" />
  </div>
</template>

<style scoped>
.audience-element { display: flex; flex-direction: column; gap: 1.6rem; }
.audience-slot :deep(h2) { font-family: var(--prezzi-font-display); font-weight: 300; font-size: 2.25rem; line-height: 1.2; margin: 0; color: var(--prezzi-fg); }
</style>
