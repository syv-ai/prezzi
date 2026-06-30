<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateMaxCount } from '../utils/assert-count'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  outcomes?: string[]
}>()

const outcomeCount = props.outcomes?.length ?? 0
const validationError = validateMaxCount('case-card', 'outcomes', outcomeCount, 12)

const outcomesCols = computed(() => {
  if (outcomeCount > 10) return 3
  if (outcomeCount > 5) return 2
  return 1
})
</script>

<template>
  <SlideFrame :source="$frontmatter.source">
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="case-card">
      <div v-if="$frontmatter.eyebrow" class="case-card-eyebrow">{{ $frontmatter.eyebrow }}</div>
      <h2 class="case-card-title">{{ $frontmatter.title }}</h2>
      <div class="case-card-grid">
        <div class="case-card-prose" v-html="$frontmatter.prose" />
        <div class="case-card-checks" :style="{ '--cols': outcomesCols }">
          <div
            v-for="(outcome, i) in $frontmatter.outcomes"
            :key="i"
            class="case-card-check"
          >
            <span class="case-card-mark">✓</span>{{ outcome }}
          </div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.case-card {
  width: 100%;
  display: flex;
  flex-direction: column;
}
.case-card-eyebrow {
  font-family: var(--font-body);
  text-transform: uppercase;
  letter-spacing: 0.16em;
  font-size: 0.78rem;
  font-weight: 500;
  color: var(--accent);
  margin-bottom: 0.7rem;
}
.case-card-title {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 2.25rem;
  line-height: 1.1;
  letter-spacing: -0.01em;
  margin: 0 0 2rem;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.case-card-grid {
  display: grid;
  grid-template-columns: 1.3fr 1fr;
  gap: 3rem;
  align-items: center;
}
.case-card-prose {
  font-family: var(--font-body);
  font-size: 1.05rem;
  line-height: 1.55;
  color: var(--fg);
}
.case-card-checks {
  columns: var(--cols, 1);
  column-gap: 1.8rem;
}
.case-card-check {
  break-inside: avoid;
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.4;
  color: var(--fg);
  display: flex;
  align-items: baseline;
  gap: 0.7rem;
  padding: 0.35rem 0;
}
.case-card-mark {
  color: var(--accent);
  font-weight: 600;
  flex-shrink: 0;
}
</style>
