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
    <div class="agenda-rows-grid">
      <div
        v-for="(item, i) in $frontmatter.items"
        :key="i"
        class="editorial-row"
      >
        <div class="eyebrow">{{ item.eyebrow }}</div>
        <div class="row-title mt-1">{{ item.title }}</div>
        <div v-if="item.body" class="body-muted mt-2">{{ item.body }}</div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.agenda-rows-grid {
  width: 100%;
}
</style>
