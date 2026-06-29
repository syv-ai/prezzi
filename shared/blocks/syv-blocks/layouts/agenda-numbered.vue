<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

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
    <div class="agenda-numbered-list" :data-cols="$frontmatter.columns || 1">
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
  display: grid;
  gap: 1.5rem;
}
.agenda-numbered-list[data-cols="2"] {
  grid-template-columns: 1fr 1fr;
  column-gap: 3rem;
}
.agenda-numbered-row {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2rem;
  align-items: center;
}
.agenda-numbered-num {
  align-self: center;
}
</style>
