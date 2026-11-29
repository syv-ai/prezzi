<script setup lang="ts">
// The double standard, as two violins on one scale of quality with "Perfect"
// at the top, both on the same horizontal position so they overlap: people's
// work and the AI's, each a cloud of dots jittered as wide as its violin
// would be (the outline itself is not drawn), named at its median. The AI sits
// higher than the people, yet it is the gap up to "Perfect" it is judged on.
// Illustrative, not data (the study behind it is in the notes); the dots come
// from a fixed seed, so the picture is the same every time.
const TOP = 40
const BASE = 520
const CX = 290
const W = 175
const rand = (k: number) => { const v = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v) }
const gauss = (k: number) => Math.sqrt(-2 * Math.log(rand(k) + 1e-9)) * Math.cos(2 * Math.PI * rand(k + 5000))
const group = (mean: number, sd: number, seed: number) => {
  const half = (y: number) => W * Math.exp(-((y - mean) ** 2) / (2 * sd * sd))
  const dots = Array.from({ length: 90 }, (_, i) => {
    const y = Math.min(BASE - 6, Math.max(TOP + 24, mean + gauss(seed + i) * sd))
    return { x: CX + (rand(seed + i + 9000) * 2 - 1) * half(y) * 0.9, y, i }
  })
  const med = [...dots].map(d => d.y).sort((a, b) => a - b)[45]
  return { dots, med }
}
const groups = [
  { name: 'Human', ai: false, ...group(370, 55, 1) },
  { name: 'AI', ai: true, ...group(230, 45, 300) },
]
</script>

<template>
  <div class="ds">
    <svg viewBox="0 0 560 560" class="ds-svg" aria-hidden="true">
      <line x1="60" :y1="BASE" x2="60" :y2="TOP" pathLength="1" class="ds-axis" />
      <g class="ds-in" style="--d: 0.6">
        <text x="44" :y="TOP + 8" class="ds-name">Perfect</text>
      </g>
      <g :transform="`translate(30 ${(TOP + BASE) / 2 + 30}) rotate(-90)`">
        <text class="ds-cap ds-in" style="--d: 0.8">Quality</text>
      </g>
      <g v-for="(g, k) in groups" :key="g.name" :class="{ 'is-ai': g.ai }">
        <circle v-for="d in g.dots" :key="d.i" :cx="d.x" :cy="d.y" r="3.8" class="ds-dot" :style="{ '--d': `${1.4 + k * 1.4 + d.i * 0.01}` }" />
        <g class="ds-in" :style="{ '--d': `${2.4 + k * 1.4}` }">
          <text :x="CX + W + 16" :y="g.med + 8" class="ds-label">{{ g.name }}</text>
        </g>
      </g>
    </svg>
  </div>
</template>

<style scoped>
.ds { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; }
.ds-svg { height: 34rem; overflow: visible; font-family: var(--font-body); }
.ds-axis { stroke: var(--rule); stroke-width: 2; stroke-dasharray: 1; stroke-dashoffset: 1; animation: ds-draw 0.8s cubic-bezier(0.45, 0, 0.2, 1) 0.3s forwards; }
.ds-name { font-size: 22px; fill: var(--fg); text-anchor: end; font-weight: 600; }
.ds-cap { font-family: var(--font-mono); font-size: 18px; letter-spacing: 0.12em; text-transform: uppercase; fill: var(--muted); text-anchor: middle; }
.ds-label { font-size: 24px; fill: var(--subtitle); text-anchor: start; }
.is-ai .ds-label { fill: var(--accent); font-weight: 600; }
.ds-dot { fill: var(--subtitle); opacity: 0; animation: ds-pop 0.3s ease calc(var(--d) * 1s) forwards; }
.is-ai .ds-dot { fill: var(--accent); }
.ds-in { animation: ds-in 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) calc(var(--d) * 1s) both; }
@keyframes ds-draw { to { stroke-dashoffset: 0; } }
@keyframes ds-pop { from { opacity: 0; } to { opacity: 0.6; } }
@keyframes ds-in { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .ds-in, .ds-axis { animation: none; stroke-dashoffset: 0; } .ds-dot { animation: none; opacity: 0.6; } }
</style>
