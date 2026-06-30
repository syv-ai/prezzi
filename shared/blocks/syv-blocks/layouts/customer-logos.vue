<script setup lang="ts">
import { ref, computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import SyvCustomerLogo from 'slidev-theme-syv/components/SyvCustomerLogo.vue'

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
    <div class="logos-wrap">
      <div class="logos-grid">
        <div
          v-for="cell in cells"
          :key="cell.key"
          class="logos-cell"
          :class="{ 'is-active': cell.key === activeKey }"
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
      <div class="logos-panel">
        <div class="logos-panel-eb">Projekt</div>
        <div class="logos-panel-title">{{ active?.title || active?.label }}</div>
        <div class="logos-panel-body">{{ active?.body }}</div>
      </div>
    </div>
  </SlideFrame>
</template>

<style scoped>
.logos-wrap {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 16rem;
  gap: 2rem;
  align-items: center;
}
.logos-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: 0;
  border: 1px solid var(--rule);
}
.logos-cell {
  aspect-ratio: 5 / 3;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.8rem;
  cursor: pointer;
  border-right: 1px solid var(--rule);
  border-bottom: 1px solid var(--rule);
  transition: background 0.15s ease;
}
.logos-cell:nth-child(5n) { border-right: 0; }
.logos-cell:nth-last-child(-n + 5) { border-bottom: 0; }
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
</style>
