<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import BlockError from '../components/BlockError.vue'
import { validateMaxCount } from '../utils/assert-count'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  prose?: string
  image?: string
  stats?: Array<{ value: string; caption?: string }>
  outcomes?: string[]
}>()

const outcomeCount = props.outcomes?.length ?? 0
const statCount = props.stats?.length ?? 0
const validationError =
  validateMaxCount('case-card', 'outcomes', outcomeCount, 12) ??
  validateMaxCount('case-card', 'stats', statCount, 3, 'Move larger stat sets to a stat-grid slide.')

// Aside column: image, stats and outcomes stack right of the prose, in
// that order. With none of them, the prose sits alone at reading width.
const hasAside = computed(() => Boolean(props.image || statCount || outcomeCount))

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
      <div v-if="$frontmatter.eyebrow" class="frame-eyebrow">{{ $frontmatter.eyebrow }}</div>
      <h2 class="case-card-title">{{ $frontmatter.title }}</h2>
      <div class="case-card-grid" :class="{ 'has-aside': hasAside }">
        <div class="body-prose case-card-prose" v-html="$frontmatter.prose" />
        <div v-if="hasAside" class="case-card-aside">
          <img
            v-if="$frontmatter.image"
            :src="$frontmatter.image"
            class="case-card-img"
            alt=""
          />
          <div v-if="statCount" class="case-card-stats">
            <div v-for="(stat, i) in $frontmatter.stats" :key="i" class="case-card-stat">
              <div class="case-card-stat-num">{{ stat.value }}</div>
              <div v-if="stat.caption" class="case-card-stat-cap">{{ stat.caption }}</div>
            </div>
          </div>
          <div v-if="outcomeCount" class="case-card-checks" :style="{ '--cols': outcomesCols }">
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
    </div>
  </SlideFrame>
</template>

<style scoped>
.case-card {
  width: 100%;
  max-height: 100%;
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.case-card-title {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 2.25rem;
  line-height: 1.1;
  letter-spacing: -0.01em;
  margin: 0 0 3rem;
  color: var(--fg);
  font-variation-settings: var(--display-variation);
}
.case-card-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  /* Definite row so the aside can cap and shrink instead of overflowing
     the slide when image + stats + outcomes stack up. */
  grid-template-rows: minmax(0, 1fr);
  min-height: 0;
  gap: 3rem;
  align-items: center;
}
.case-card-grid.has-aside {
  grid-template-columns: 1.3fr 1fr;
}
.case-card-prose {
  max-width: 62ch;
}
.case-card-aside {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 2rem;
  min-height: 0;
  max-height: 100%;
}
.case-card-img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
  border: 1px solid var(--rule);
  /* The image yields height first when the aside is tight. */
  flex: 0 1 auto;
  min-height: 0;
}
.case-card-stats {
  display: flex;
  gap: 2.5rem;
}
.case-card-stat-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 2.6rem;
  line-height: 1;
  letter-spacing: -0.01em;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
}
.case-card-stat-cap {
  font-family: var(--font-body);
  font-size: 0.85rem;
  line-height: 1.35;
  margin-top: 0.4rem;
  color: var(--muted);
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
