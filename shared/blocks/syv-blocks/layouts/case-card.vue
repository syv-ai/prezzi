<script setup lang="ts">
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <div class="case-card-grid">
      <div class="case-card-prose" v-html="$frontmatter.prose" />
      <div class="case-card-checks">
        <div
          v-for="(outcome, i) in $frontmatter.outcomes"
          :key="i"
          class="case-card-check"
        >
          <span class="case-card-mark">✓</span>{{ outcome }}
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.case-card-grid {
  width: 100%;
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 3rem;
  align-items: start;
}
.case-card-prose {
  font-family: var(--font-body);
  font-size: 1.05rem;
  line-height: 1.55;
  color: var(--fg);
}
.case-card-checks {
  display: flex;
  flex-direction: column;
  gap: 0.7rem;
}
.case-card-check {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.4;
  color: var(--fg);
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
}
.case-card-mark {
  color: var(--accent);
  font-weight: 600;
  flex-shrink: 0;
}
</style>
