<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

const props = defineProps<{
  items?: Array<{ title: string; body?: string }>
  columns?: number
}>()

const cols = computed(() => {
  if (props.columns) return props.columns
  const n = props.items?.length ?? 0
  if (n > 12) return 3
  if (n > 6) return 2
  return 1
})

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
    <div class="agenda-numbered-list" :style="{ '--cols': cols }">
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
  padding: 0.6rem 0;
}
.agenda-numbered-num {
  align-self: center;
}
</style>
