<script setup lang="ts">
import { computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })

const props = defineProps<{
  steps?: Array<{ title: string; body?: string }>
}>()

const cols = computed(() => {
  const n = props.steps?.length ?? 0
  if (n > 12) return 3
  if (n > 6) return 2
  return 1
})
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :subtitle="$frontmatter.subtitle"
    :eyebrow="$frontmatter.eyebrow"
    :source="$frontmatter.source"
  >
    <div class="numbered-steps-list" :style="{ '--cols': cols }">
      <div
        v-for="(step, i) in $frontmatter.steps"
        :key="i"
        class="numbered-steps-row"
      >
        <div class="numbered-steps-num">{{ i + 1 }}</div>
        <div>
          <div class="numbered-steps-title">{{ step.title }}</div>
          <div v-if="step.body" class="numbered-steps-desc">{{ step.body }}</div>
        </div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.numbered-steps-list {
  width: 100%;
  columns: var(--cols, 1);
  column-gap: 3rem;
}
.numbered-steps-row {
  break-inside: avoid;
  display: grid;
  grid-template-columns: 3rem 1fr;
  gap: 1.6rem;
  align-items: center;
  padding: 0.6rem 0;
}
.numbered-steps-num {
  font-family: var(--font-display);
  font-weight: 300;
  font-size: 2.2rem;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  color: var(--accent);
  font-variation-settings: var(--display-variation);
  text-align: right;
}
.numbered-steps-title {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.4rem;
  line-height: 1.15;
  color: var(--fg);
}
.numbered-steps-desc {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.4;
  color: var(--muted);
  margin-top: 0.25rem;
}
</style>
