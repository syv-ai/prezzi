<script setup lang="ts">
import { ref, computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import SyvCustomerLogo from 'slidev-theme-syv/components/SyvCustomerLogo.vue'
import BlockError from '../components/BlockError.vue'
import { validateMaxCount } from '../utils/assert-count'

defineOptions({ inheritAttrs: false })

type Cell = {
  key: string
  label: string
  logo?: string
  title?: string
  body: string
}

const props = defineProps<{
  focus?: string
  cells?: Cell[]
}>()

const COLS = 5

const validationError = validateMaxCount(
  'customer-logos',
  'cells',
  props.cells?.length ?? 0,
  20,
  `At most ${COLS * 4} cells fit in a 5-column grid. Split across slides.`,
)

const cells = computed<Cell[]>(() => props.cells ?? [])
const initialKey = computed(() => props.focus || cells.value[0]?.key || '')
const activeKey = ref(initialKey.value)
const active = computed<Cell | undefined>(() =>
  cells.value.find(c => c.key === activeKey.value)
)
const lastRowStart = computed(() => {
  const total = cells.value.length
  return total === 0 ? 0 : Math.floor((total - 1) / COLS) * COLS
})
const isLastCol = (i: number) => (i + 1) % COLS === 0 || i === cells.value.length - 1
const isLastRow = (i: number) => i >= lastRowStart.value
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="logos-wrap">
      <div class="logos-grid">
        <div
          v-for="(cell, i) in cells"
          :key="cell.key"
          class="logos-cell"
          :class="{
            'is-active': cell.key === activeKey,
            'is-last-col': isLastCol(i),
            'is-last-row': isLastRow(i),
          }"
          @click="activeKey = cell.key"
        >
          <SyvCustomerLogo
            v-if="cell.logo"
            :name="cell.logo"
            class="logos-cell-img"
          />
          <span v-else class="logos-cell-text">{{ cell.label }}</span>
        </div>
      </div>
      <Transition name="fade" mode="out-in">
        <div :key="active?.key" class="logos-panel">
          <div class="logos-panel-eb">Projekt</div>
          <div class="logos-panel-title">{{ active?.title || active?.label }}</div>
          <div class="logos-panel-body">{{ active?.body }}</div>
        </div>
      </Transition>
    </div>
  </SlideFrame>
</template>

<style scoped>
.logos-wrap {
  width: 100%;
  display: grid;
  grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr);
  gap: 2.5rem;
  align-items: center;
}
.logos-grid {
  width: 100%;
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0;
  border: 1px solid var(--rule);
}
.logos-cell {
  aspect-ratio: 1 / 1;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.8rem;
  cursor: pointer;
  border-right: 1px solid var(--rule);
  border-bottom: 1px solid var(--rule);
  transition: background 0.25s ease;
}
.logos-cell.is-last-col { border-right: 0; }
.logos-cell.is-last-row { border-bottom: 0; }
.logos-cell:hover {
  background: var(--accent-soft);
}
.logos-cell.is-active {
  background: var(--accent-soft);
}
.logos-cell-img {
  max-width: 80%;
  max-height: 60%;
  object-fit: contain;
  filter: var(--embed-filter);
}
.logos-cell-text {
  font-family: var(--font-body);
  font-size: 0.85rem;
  color: var(--muted);
  text-align: center;
  transition: color 0.25s ease;
}
.logos-cell.is-active .logos-cell-text {
  color: var(--accent);
  font-weight: 500;
}
.logos-panel {
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding-left: 1rem;
}
.logos-panel-eb {
  font-family: var(--font-body);
  text-transform: uppercase;
  letter-spacing: 0.14em;
  font-size: 0.7rem;
  color: var(--accent);
  font-weight: 500;
  margin-bottom: 0.6rem;
}
.logos-panel-title {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.4rem;
  line-height: 1.15;
  color: var(--fg);
  margin-bottom: 0.6rem;
}
.logos-panel-body {
  font-family: var(--font-body);
  font-size: 0.9rem;
  line-height: 1.5;
  color: var(--fg);
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
