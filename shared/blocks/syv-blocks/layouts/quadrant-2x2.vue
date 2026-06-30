<script setup lang="ts">
import { ref, computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'

defineOptions({ inheritAttrs: false })

type Cell = { key: string; label: string; title: string; body: string }

const props = defineProps<{
  axisX?: string
  axisY?: string
  focus?: string
  cells?: Cell[]
}>()

const cells = computed<Cell[]>(() => props.cells ?? [])
const initialKey = computed(() => props.focus || cells.value[0]?.key || '')
const activeKey = ref(initialKey.value)
const active = computed<Cell | undefined>(() =>
  cells.value.find(c => c.key === activeKey.value)
)
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :source="$frontmatter.source"
  >
    <div class="quadrant-wrap">
      <div class="quadrant-axis-y">{{ axisY }}</div>
      <div class="quadrant-grid">
        <div
          v-for="cell in cells"
          :key="cell.key"
          class="quadrant-cell"
          :class="{ 'is-active': cell.key === activeKey }"
          @click="activeKey = cell.key"
        >{{ cell.label }}</div>
      </div>
      <div class="quadrant-axis-x">{{ axisX }}</div>
      <div class="quadrant-panel">
        <div class="quadrant-panel-eb">Fokus</div>
        <div class="quadrant-panel-title">{{ active?.title }}</div>
        <div class="quadrant-panel-body">{{ active?.body }}</div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.quadrant-wrap {
  width: 100%;
  display: grid;
  grid-template-columns: 1.6rem 1fr 1fr 1.4fr;
  grid-template-rows: 1fr 1.6rem;
  gap: 0.8rem 1.2rem;
  align-items: stretch;
}
.quadrant-axis-y {
  grid-column: 1;
  grid-row: 1;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  font-family: var(--font-body);
  font-size: 0.75rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
}
.quadrant-grid {
  grid-column: 2 / span 2;
  grid-row: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  grid-template-rows: 1fr 1fr;
  gap: 0;
  border: 1px solid var(--rule);
}
.quadrant-cell {
  font-family: var(--font-body);
  font-size: 0.95rem;
  color: var(--muted);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 1rem;
  text-align: center;
  border-right: 1px solid var(--rule);
  border-bottom: 1px solid var(--rule);
  cursor: pointer;
  transition: background 0.15s ease, color 0.15s ease;
}
.quadrant-cell:nth-child(2) { border-right: 0; }
.quadrant-cell:nth-child(3),
.quadrant-cell:nth-child(4) { border-bottom: 0; }
.quadrant-cell:nth-child(4) { border-right: 0; }
.quadrant-cell:hover {
  color: var(--fg);
}
.quadrant-cell.is-active {
  background: var(--accent-soft);
  color: var(--accent);
  font-weight: 500;
}
.quadrant-axis-x {
  grid-column: 2 / span 2;
  grid-row: 2;
  font-family: var(--font-body);
  font-size: 0.75rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--muted);
  text-align: center;
}
.quadrant-panel {
  grid-column: 4;
  grid-row: 1;
  padding-left: 1rem;
  display: flex;
  flex-direction: column;
  justify-content: center;
}
.quadrant-panel-eb {
  font-family: var(--font-body);
  text-transform: uppercase;
  letter-spacing: 0.14em;
  font-size: 0.7rem;
  color: var(--accent);
  font-weight: 500;
  margin-bottom: 0.6rem;
}
.quadrant-panel-title {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.5rem;
  line-height: 1.15;
  color: var(--fg);
  margin-bottom: 0.6rem;
}
.quadrant-panel-body {
  font-family: var(--font-body);
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--fg);
}
</style>
