<script setup lang="ts">
// 10x demand in a 1x ecosystem: ten lanes of AI-made requests stream in from
// the left and converge on one narrow gate; only one lane leaves it, and a
// queue builds in front of it. Dots move along the lanes on loop, and the
// queue keeps growing: a few dots sit blocked at first, then the pile spreads
// back up the funnel, one dot at a time, for about 20 seconds. The two labels
// under it are written in the slide, so they can be edited there.
const lanes = Array.from({ length: 10 }, (_, i) => 20 + i * 26)
const gateY = 137
// The pile, nearest the gate first: column c behind the gate holds more dots
// the further back it is, so it widens like the funnel.
const queue: { x: number; y: number; k: number }[] = []
for (let c = 0; c < 16; c++) {
  const n = 2 + Math.floor(c * 0.75)
  for (let r = 0; r < n; r++) queue.push({ x: 292 - c * 9.5, y: gateY + (r - (n - 1) / 2) * 9.5 + (c % 2 ? 2 : -2), k: 0 })
}
queue.forEach((q, k) => { q.k = k })
</script>

<template>
  <div class="tx">
    <svg viewBox="0 0 560 280" class="tx-svg" aria-hidden="true">
      <path v-for="(y, i) in lanes" :id="`tx-lane-${i}`" :key="i" :d="`M0,${y} C150,${y} 200,${gateY} 300,${gateY}`" class="tx-lane" />
      <path id="tx-out" d="M330,137 H560" class="tx-out" />
      <rect x="300" y="117" width="30" height="40" rx="4" class="tx-gate" />
      <circle v-for="(y, i) in lanes" :key="`d${i}`" r="4" class="tx-dot">
        <animateMotion :dur="`${2.4 + (i % 3) * 0.5}s`" :begin="`${(i * 0.23).toFixed(2)}s`" repeatCount="indefinite">
          <mpath :href="`#tx-lane-${i}`" />
        </animateMotion>
      </circle>
      <circle r="5" class="tx-dot is-out">
        <animateMotion dur="2.6s" begin="0.4s" repeatCount="indefinite"><mpath href="#tx-out" /></animateMotion>
      </circle>
      <circle v-for="q in queue" :key="`q${q.k}`" :cx="q.x" :cy="q.y" r="4" class="tx-q" :style="{ '--q': q.k }" />
    </svg>
    <div class="tx-labels"><slot /></div>
  </div>
</template>

<style scoped>
.tx { width: 100%; max-width: 60rem; display: flex; flex-direction: column; gap: 1rem; }
.tx-svg { width: 100%; overflow: visible; }
.tx-lane { fill: none; stroke: var(--rule); stroke-width: 1.5; }
.tx-out { fill: none; stroke: var(--accent); stroke-width: 2.5; }
.tx-gate { fill: var(--accent); }
.tx-dot { fill: var(--subtitle); }
.tx-dot.is-out { fill: var(--accent); }
.tx-q { fill: var(--fg); opacity: 0; animation: tx-q 0.4s ease calc(1s + var(--q) * 0.17s) forwards; }
.tx-labels { display: flex; justify-content: space-between; font-family: var(--font-mono); font-size: 0.85rem; letter-spacing: 0.12em; text-transform: uppercase; color: var(--muted); }
.tx-labels :slotted(.is-accent) { color: var(--accent); }
@keyframes tx-q { to { opacity: 0.85; } }
@media (prefers-reduced-motion: reduce) { .tx-q { animation: none; opacity: 0.85; } }
</style>
