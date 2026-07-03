<script setup lang="ts">
import SyvLogo from 'slidev-theme-syv/components/SyvLogo.vue'
</script>

<template>
  <div class="slidev-layout cover-classic">
    <div class="cover-classic-grid">
      <div class="cover-classic-left">
        <div v-if="$frontmatter.chip" class="chip-tag cover-classic-chip">{{ $frontmatter.chip }}</div>
        <h1 class="cover-classic-title">{{ $frontmatter.title }}</h1>
        <div v-if="$frontmatter.subtitle" class="cover-classic-sub">{{ $frontmatter.subtitle }}</div>
      </div>
      <div class="cover-classic-right">
        <SyvLogo class="cover-classic-logo" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.cover-classic {
  padding: 0;
}
.cover-classic-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  align-items: center;
  height: 100%;
  padding: 0 5rem;
  gap: 4rem;
}
.cover-classic-right {
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
}
.cover-classic-chip {
  margin-bottom: 1.1rem;
}
.cover-classic-title {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 3.5rem;
  line-height: 0.98;
  letter-spacing: -0.015em;
  margin: 0 0 1rem;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.cover-classic-sub {
  font-family: var(--font-body);
  font-size: 1rem;
  color: var(--subtitle);
}
/* The two brand assets have different aspect ratios (night wordmark is
   wide, paper mark is portrait) — a fixed height renders them at very
   different visual sizes. Box-fit instead: the logo maximises inside a
   bounded box and object-fit keeps its aspect, so both presets read at
   comparable scale. */
.cover-classic-logo {
  width: 60%;
  height: 55%;
}
</style>
