<script setup lang="ts">
import { computed } from 'vue'

/** Words sized by how often they were given, drawn from data only. Newest words fade in. */
const props = withDefaults(defineProps<{ words: { word: string; count: number }[]; max?: number }>(), { max: 40 })

const shown = computed(() => {
  const words = props.words.slice(0, props.max)
  const top = Math.max(1, ...words.map(w => w.count))
  // Biggest words in the middle, smaller ones around them.
  const sized = words.map((w, i) => ({ ...w, size: 1 + 2.4 * Math.sqrt(w.count / top), tone: i % 3 }))
  const middle: typeof sized = []
  sized.forEach((w, i) => (i % 2 ? middle.push(w) : middle.unshift(w)))
  return middle
})
</script>

<template>
  <TransitionGroup tag="div" name="word" class="word-cloud">
    <span
      v-for="w in shown"
      :key="w.word"
      class="word-item"
      :class="`word-tone-${w.tone}`"
      :style="{ fontSize: `${w.size}rem` }"
    >{{ w.word }}</span>
  </TransitionGroup>
</template>

<style scoped>
.word-cloud { display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 0.4rem 1.2rem; }
.word-item { font-family: var(--prezzi-font-display); font-weight: 600; line-height: 1.1; transition: font-size 0.6s ease; }
.word-tone-0 { color: var(--prezzi-accent); }
.word-tone-1 { color: var(--prezzi-fg); }
.word-tone-2 { color: var(--prezzi-subtitle, var(--prezzi-muted)); }
.word-enter-from { opacity: 0; transform: scale(0.6); }
.word-enter-active { transition: opacity 0.5s, transform 0.5s cubic-bezier(0.22, 1, 0.36, 1); }
.word-move { transition: transform 0.5s ease; }
</style>
