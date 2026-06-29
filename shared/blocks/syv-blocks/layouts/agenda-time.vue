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
    <div class="agenda-time-list" :data-cols="$frontmatter.columns || 1">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="agenda-time-row"
      >
        <div class="agenda-time-cell">{{ item.time }}</div>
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
  display: grid;
  gap: 1.5rem;
}
.agenda-time-list[data-cols="2"] {
  grid-template-columns: 1fr 1fr;
  column-gap: 3rem;
}
.agenda-time-row {
  display: grid;
  grid-template-columns: 8rem 1fr;
  gap: 1.75rem;
  align-items: center;
}
.agenda-time-cell {
  font-family: var(--font-display);
  font-variant-numeric: tabular-nums;
  font-size: 2.4rem;
  font-weight: 400;
  line-height: 1;
  letter-spacing: 0.02em;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
  align-self: center;
}
</style>
