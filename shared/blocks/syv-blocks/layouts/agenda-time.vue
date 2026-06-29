<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <div class="agenda-time-list">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="editorial-row agenda-time-row"
      >
        <div class="eyebrow tabular accent agenda-time-cell">{{ item.time }}</div>
        <div>
          <div class="row-title">{{ item.title }}</div>
          <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.agenda-time-list {
  width: 100%;
}
.agenda-time-row {
  display: grid;
  grid-template-columns: 5rem 1fr;
  gap: 2rem;
  align-items: center;
}
.agenda-time-cell {
  align-self: center;
}
</style>
