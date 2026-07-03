<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
  <SlideFrame :source="$frontmatter.source">
    <div class="stat-hero-content">
      <div class="stat-hero-num">{{ $frontmatter.value }}</div>
      <div class="stat-hero-caption" v-html="$frontmatter.caption" />
    </div>
  </SlideFrame>
</template>

<style scoped>
.stat-hero-content {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}
.stat-hero-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 8rem;
  line-height: 0.9;
  letter-spacing: -0.02em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
}
.stat-hero-caption {
  font-family: var(--font-body);
  font-size: 1rem;
  line-height: 1.45;
  margin-top: 1.5rem;
  /* Caption should visually track the width of the number above it. */
  max-width: min(28ch, 40%);
  color: var(--fg);
}
</style>
