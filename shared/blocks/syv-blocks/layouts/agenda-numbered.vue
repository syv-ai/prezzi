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
    <div class="agenda-numbered-list">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="editorial-row agenda-numbered-row"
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
