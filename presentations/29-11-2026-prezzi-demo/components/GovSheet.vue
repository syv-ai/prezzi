<script setup lang="ts">
// A whole AI governance setup as one plain spreadsheet. The rows are typed in
// cell by cell, with the active cell outlined as it fills, slowly enough to run
// while the speaker talks. The rows are fictional: incidents, evaluation,
// change management, competences.
// The text is written in the slide, so it can be edited there: the file name and
// note (slot `bar`, a .gs-file and a .gs-note), then the rows (each a .gs-num and
// five .gs-cell; the header cells also .is-head, the typed text in a .gs-type,
// the type column also .is-type). The column letters and the empty rows are
// drawn here.
import { onBeforeUnmount, onMounted, ref } from 'vue'

const COLS = 5
const root = ref<HTMLElement>()
const rows = ref(5)
// Each typed cell's moment, in reading order.
const apply = () => {
  const el = root.value
  if (!el) return
  el.querySelectorAll<HTMLElement>('.gs-cell:not(.is-head):not(.is-empty)').forEach((c, k) => c.style.setProperty('--t', String(1.4 + k * 0.42)))
  rows.value = el.querySelectorAll('.gs-num').length
}
let mo: MutationObserver | undefined
onMounted(() => { apply(); mo = new MutationObserver(apply); mo.observe(root.value!, { childList: true, subtree: true }) })
onBeforeUnmount(() => mo?.disconnect())
</script>

<template>
  <div ref="root" class="gs">
    <div class="gs-bar"><slot name="bar" /></div>
    <div class="gs-grid" :style="{ '--n': COLS }">
      <div class="gs-corner" />
      <div v-for="i in COLS" :key="`l${i}`" class="gs-letter">{{ String.fromCharCode(64 + i) }}</div>
      <slot />
      <template v-for="k in 2" :key="`e${k}`">
        <div class="gs-num is-blank">{{ rows + k }}</div>
        <div v-for="i in COLS" :key="i" class="gs-cell is-empty" />
      </template>
    </div>
  </div>
</template>

<style scoped>
.gs { width: 100%; border-radius: 8px; overflow: hidden; background: var(--surface); box-shadow: 0 16px 36px rgba(0, 0, 0, 0.35); animation: gs-in 0.5s ease 0.2s both; }
.gs-bar { display: flex; justify-content: space-between; align-items: center; gap: 3rem; padding: 0.8rem 1.2rem; background: var(--surface-strong); }
:slotted(.gs-file) { font-family: var(--font-mono); font-size: 1rem; color: var(--fg); }
:slotted(.gs-note) { font-size: 0.9rem; color: var(--muted); }
.gs-grid { display: grid; grid-template-columns: 2.4rem repeat(var(--n), auto); font-size: 1.3rem; }
.gs-corner, .gs-letter, .gs-num, :slotted(.gs-num) { background: var(--surface-strong); color: var(--muted); font-family: var(--font-mono); font-size: 0.8rem; display: flex; align-items: center; justify-content: center; padding: 0.35rem; border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule); }
.gs-cell, :slotted(.gs-cell) { min-height: 2.9rem; padding: 0.75rem 1rem; border-right: 1px solid var(--rule); border-bottom: 1px solid var(--rule); color: var(--subtitle); white-space: nowrap; animation: gs-active 0.6s linear calc(var(--t, 0) * 1s) both; }
:slotted(.gs-cell.is-head) { color: var(--fg); font-weight: 600; background: var(--accent-soft); animation: gs-in 0.4s ease 0.6s both; }
:slotted(.gs-cell.is-type) { color: var(--accent); }
.gs-cell.is-empty { animation: none; }
/* Typing: the text is uncovered from the left while the cell is outlined. */
:slotted(.gs-type) { display: inline-block; clip-path: inset(0 100% 0 0); animation: gs-type 0.42s steps(14, end) calc(var(--t, 0) * 1s) forwards; }
@keyframes gs-type { to { clip-path: inset(0 0 0 0); } }
@keyframes gs-active { 0%, 100% { box-shadow: inset 0 0 0 0 transparent; } 1%, 90% { box-shadow: inset 0 0 0 2px var(--accent); } }
@keyframes gs-in { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .gs, :slotted(.gs-cell), :slotted(.gs-type) { animation: none; } :slotted(.gs-type) { clip-path: none; } }
</style>
