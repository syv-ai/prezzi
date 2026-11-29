<script setup lang="ts">
// "Which are made up?": real AI-governance terms, with seven plausible-sounding
// inventions hidden among them (`poke` marks the inventions). Each word drifts
// slowly and breathes between muted and bright on its own clocks, so no two
// pulse together.
// With `reveal`, the breathing stops and the inventions light up in the accent.
// The words are written in the slide (a .pk-word each, the inventions also
// .is-poke), so they can be edited there; their places are worked out here from
// their order and length.
import { onBeforeUnmount, onMounted, ref } from 'vue'

const props = withDefaults(defineProps<{ reveal?: boolean }>(), { reveal: false })
const root = ref<HTMLElement>()

// A 9 x 7 grid as the starting point, deterministic so every render looks the same.
const COLS = 9
const ROWS = 7
const rand = (i: number, k: number) => {
  const s = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return s - Math.floor(s)
}
// Scatter: every other row shifts half a column and each word wanders up to
// almost a full cell, so nothing lines up. Then a few relaxation passes push
// apart only the pairs whose estimated text boxes collide, leaving near-misses.
const BOX_W = 1120
const BOX_H = 496
const layout = (words: string[]) => {
const pos = words.map((w, i) => {
  const c = i % COLS
  const r = Math.floor(i / COLS) % ROWS
  const size = 0.95 + rand(i, 3) * 0.6
  const fx = (((c + 0.5 + (r % 2) * 0.5 + (rand(i, 1) - 0.5) * 0.85) % COLS) + COLS) % COLS / COLS
  return {
    x: (0.03 + fx * 0.94) * BOX_W,
    y: (r + 0.5 + (rand(i, 2) - 0.5) * 0.8) / ROWS * BOX_H,
    size,
    w: w.length * size * 16 * 0.62 + 14,
    h: size * 16 * 1.3,
  }
})
for (let pass = 0; pass < 200; pass++) {
  for (let a = 0; a < pos.length; a++) {
    for (let b = a + 1; b < pos.length; b++) {
      const A = pos[a]
      const B = pos[b]
      const ox = (A.w + B.w) / 2 - Math.abs(A.x - B.x)
      const oy = (A.h + B.h) / 2 - Math.abs(A.y - B.y)
      if (ox <= 0 || oy <= 0) continue
      // Separate along the axis that needs the smaller move.
      if (ox / (A.w + B.w) < oy / (A.h + B.h)) {
        const d = (ox / 2 + 1) * (A.x < B.x ? -1 : 1)
        A.x += d; B.x -= d
      } else {
        const d = (oy / 2 + 1) * (A.y < B.y ? -1 : 1)
        A.y += d; B.y -= d
      }
    }
  }
  for (const P of pos) {
    P.x = Math.min(BOX_W - P.w / 2, Math.max(P.w / 2, P.x))
    P.y = Math.min(BOX_H - P.h / 2, Math.max(P.h / 2, P.y))
  }
}

return pos
}
// Each word's place, size, glow and drift, set on the slide's elements.
const apply = () => {
  const els = Array.from(root.value?.querySelectorAll<HTMLElement>('.pk-word') ?? [])
  const pos = layout(els.map(el => el.textContent ?? ''))
  els.forEach((el, i) => {
    const st = el.style
    st.left = `${(pos[i].x / BOX_W * 100).toFixed(2)}%`
    st.top = `${(pos[i].y / BOX_H * 100).toFixed(2)}%`
    st.fontSize = `${pos[i].size}rem`
    st.setProperty('--o', (0.3 + rand(i, 4) * 0.35).toFixed(2))
    st.setProperty('--g', `${(5 + rand(i, 5) * 5).toFixed(1)}s`)
    st.setProperty('--d', `${(9 + rand(i, 6) * 5).toFixed(1)}s`)
    st.setProperty('--gd', `${(-rand(i, 7) * 10).toFixed(1)}s`)
    st.setProperty('--dd', `${(-rand(i, 8) * 14).toFixed(1)}s`)
  })
}
let mo: MutationObserver | undefined
onMounted(() => { apply(); mo = new MutationObserver(apply); mo.observe(root.value!, { childList: true, subtree: true, characterData: true }) })
onBeforeUnmount(() => mo?.disconnect())
</script>

<template>
  <div ref="root" class="pk" :class="{ 'is-revealed': props.reveal }"><slot /></div>
</template>

<style scoped>
.pk { position: relative; width: 100%; height: 31rem; }
/* Each word is one element: placed by left and top, centred with translate,
   drifting with transform and breathing with opacity. */
:slotted(.pk-word) {
  position: absolute; translate: -50% -50%; white-space: nowrap;
  font-family: var(--font-display); font-weight: 300; color: var(--fg); opacity: var(--o);
  animation: pk-glow var(--g) ease-in-out var(--gd) infinite alternate, pk-drift-0 var(--d) ease-in-out var(--dd) infinite alternate;
  transition: color 0.8s ease, opacity 0.8s ease;
}
:slotted(.pk-word:nth-child(3n + 2)) { animation-name: pk-glow, pk-drift-1; }
:slotted(.pk-word:nth-child(3n + 3)) { animation-name: pk-glow, pk-drift-2; }
@keyframes pk-glow { from { opacity: calc(var(--o) * 0.35); } to { opacity: min(calc(var(--o) * 1.7), 0.9); } }
@keyframes pk-drift-0 { from { transform: translate(0, 0); } to { transform: translate(12px, -8px); } }
@keyframes pk-drift-1 { from { transform: translate(0, 0); } to { transform: translate(-14px, 6px); } }
@keyframes pk-drift-2 { from { transform: translate(0, 0); } to { transform: translate(6px, 11px); } }

/* Revealed: the breathing stops, the drift goes on. */
.pk.is-revealed :slotted(.pk-word) { animation-name: none, pk-drift-0; opacity: 0.22; color: var(--muted); }
.pk.is-revealed :slotted(.pk-word:nth-child(3n + 2)) { animation-name: none, pk-drift-1; }
.pk.is-revealed :slotted(.pk-word:nth-child(3n + 3)) { animation-name: none, pk-drift-2; }
.pk.is-revealed :slotted(.pk-word.is-poke) { opacity: 1; color: var(--accent); font-weight: 500; }
@media (prefers-reduced-motion: reduce) { :slotted(.pk-word) { animation: none; } }
</style>
