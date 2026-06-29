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
    <div class="agenda-rows-list" :data-cols="$frontmatter.columns || 1">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="agenda-row"
      >
        <div class="agenda-bullet">&bull;</div>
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
  display: grid;
  gap: 1.5rem;
}
.agenda-rows-list[data-cols="2"] {
  grid-template-columns: 1fr 1fr;
  column-gap: 3rem;
}
.agenda-row {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 1.1rem;
  align-items: baseline;
}
.agenda-bullet {
  color: var(--accent);
  font-family: var(--font-display);
  font-size: 3.5rem;
  line-height: 1;
  align-self: start;
  padding-top: 0;
  margin-top: -0.55rem;
}
</style>
