<script setup lang="ts">
import { ref, computed } from 'vue'
import SlideFrame from 'slidev-theme-syv/components/SlideFrame.vue'
import SyvCustomerLogo from 'slidev-theme-syv/components/SyvCustomerLogo.vue'
import BlockError from '../components/BlockError.vue'
import { validateEachMaxLength, validateFrameText, validateMaxCount } from '../utils/assert-count'
import { itemMax } from '../editor/schema'

defineOptions({ inheritAttrs: false })

type Cell = {
  key: string
  label: string
  logo?: string
  title?: string
  body: string
}

const props = defineProps<{
  title?: string
  subtitle?: string
  eyebrow?: string
  source?: string
  focus?: string
  cells?: Cell[]
}>()

const MAX_CELLS = 20
const validationError =
  validateMaxCount(
    'customer-logos',
    'cells',
    props.cells?.length ?? 0,
    MAX_CELLS,
    `At most ${MAX_CELLS} cells fit while keeping logos readable. Split across slides.`,
  ) ??
  validateFrameText('customer-logos', props) ??
  validateEachMaxLength('customer-logos', 'cells.label', props.cells?.map(c => c.label), itemMax('customer-logos', 'cells', 'label')) ??
  validateEachMaxLength('customer-logos', 'cells.title', props.cells?.map(c => c.title), itemMax('customer-logos', 'cells', 'title')) ??
  validateEachMaxLength('customer-logos', 'cells.body', props.cells?.map(c => c.body), itemMax('customer-logos', 'cells', 'body'))

const cells = computed<Cell[]>(() => props.cells ?? [])
const initialKey = computed(() => props.focus || cells.value[0]?.key || '')
const activeKey = ref(initialKey.value)
const active = computed<Cell | undefined>(() =>
  cells.value.find(c => c.key === activeKey.value)
)

// Adaptive grid layout. Pick (cols, rows) that maximises cell size while
// keeping the grid as close to a square as the wrap area allows. The wrap
// gives the grid ~2/3 of the slide content width and the full content
// height (≈ 14:10), so the algorithm tries every column count and picks
// the one with the largest min(W/cols, H/rows). Ties break on the count
// with the fewest empty cells in the last row.
const layout = computed(() => {
  const n = cells.value.length
  if (n === 0) return { cols: 1, rows: 1 }
  const W = 14
  const H = 10
  let best = { cols: 1, rows: n, size: 0, empty: Number.POSITIVE_INFINITY }
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols)
    const size = Math.min(W / cols, H / rows)
    const empty = cols * rows - n
    if (size > best.size || (size === best.size && empty < best.empty)) {
      best = { cols, rows, size, empty }
    }
  }
  return best
})

// Each cell owns its right + bottom border; first row/column add top and
// left. The outline follows the content, so a partial last row ends the
// frame at the last real cell — trailing empty grid space draws nothing.
const isFirstCol = (i: number) => i % layout.value.cols === 0
const isFirstRow = (i: number) => i < layout.value.cols
</script>

<template>
  <SlideFrame
    :title="$frontmatter.title"
    :source="$frontmatter.source"
  >
    <BlockError v-if="validationError" :message="validationError" />
    <div v-else class="frame-fill logos-wrap">
      <div
        class="logos-grid"
        :style="{ '--cols': layout.cols, '--rows': layout.rows }"
      >
        <div
          v-for="(cell, i) in cells"
          :key="cell.key"
          class="logos-cell"
          :class="{
            'is-active': cell.key === activeKey,
            'is-first-col': isFirstCol(i),
            'is-first-row': isFirstRow(i),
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
          <div class="eyebrow accent logos-panel-eb">Projekt</div>
          <div class="logos-panel-title">{{ active?.title || active?.label }}</div>
          <div class="logos-panel-body">{{ active?.body }}</div>
        </div>
      </Transition>
    </div>
  </SlideFrame>
</template>

<style scoped>
.logos-wrap {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  /* Definite row so the grid's max-height: 100% has something to resolve
     against — an auto row would grow with the aspect-ratio box instead
     of capping it. */
  grid-template-rows: minmax(0, 100%);
  gap: 2.5rem;
  align-items: center;
}
.logos-grid {
  display: grid;
  grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
  grid-template-rows: repeat(var(--rows), minmax(0, 1fr));
  /* The grid scales to the largest size that fits both axes while
     maintaining cols/rows aspect — cells stay square automatically.
     place-self keeps width/height auto (no stretch) so the aspect box
     resolves inside BOTH max constraints instead of overflowing. */
  aspect-ratio: calc(var(--cols)) / calc(var(--rows));
  max-width: 100%;
  max-height: 100%;
  place-self: center;
}
.logos-cell {
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0.8rem;
  cursor: pointer;
  border-right: 1px solid var(--rule);
  border-bottom: 1px solid var(--rule);
  transition: background 0.25s ease;
}
.logos-cell.is-first-col { border-left: 1px solid var(--rule); }
.logos-cell.is-first-row { border-top: 1px solid var(--rule); }
.logos-cell:hover { background: var(--accent-soft); }
.logos-cell.is-active { background: var(--accent-soft); }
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
