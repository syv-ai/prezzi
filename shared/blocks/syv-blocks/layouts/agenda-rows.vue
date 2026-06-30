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
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <div class="agenda-rows-list" :style="{ '--cols': cols }">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="agenda-row"
      >
        <div class="agenda-bullet" />
        <div>
          <div class="row-title">{{ item.title }}</div>
          <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.agenda-rows-list {
  width: 100%;
  columns: var(--cols, 1);
  column-gap: 3rem;
}
.agenda-row {
  break-inside: avoid;
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1.1rem;
  align-items: baseline;
  padding: 0.6rem 0;
}
.agenda-bullet {
  width: 1.25rem;
  height: 1.25rem;
  background: var(--accent);
  border-radius: 50%;
  align-self: start;
  margin-top: 0.55rem;
}
</style>
