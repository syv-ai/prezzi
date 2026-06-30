<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <div class="stat-prose-grid">
      <div class="stat-prose-stat">
        <div class="stat-prose-num">{{ $frontmatter.value }}</div>
        <div class="stat-prose-cap">{{ $frontmatter.caption }}</div>
      </div>
      <div class="stat-prose-body" v-html="$frontmatter.prose" />
    </div>
  </SlideFrame>
</template>

<style scoped>
.stat-prose-grid {
  width: 100%;
  display: grid;
  grid-template-columns: 0.8fr 1fr;
  gap: 3rem;
  align-items: center;
}
.stat-prose-stat {
  display: flex;
  flex-direction: column;
}
.stat-prose-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 6rem;
  line-height: 0.95;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
}
.stat-prose-cap {
  font-family: var(--font-body);
  font-size: 0.9rem;
  line-height: 1.4;
  margin-top: 0.8rem;
  max-width: 70%;
  color: var(--muted);
}
.stat-prose-body {
  font-family: var(--font-body);
  font-size: 1.05rem;
  line-height: 1.55;
  color: var(--fg);
}
</style>
