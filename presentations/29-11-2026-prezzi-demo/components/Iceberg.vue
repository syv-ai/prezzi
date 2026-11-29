<script setup lang="ts">
// Being able to build is not the same as being able to run it, as an
// iceberg. A waterline runs across the full width. Above it the small tip:
// building, which agentic development has made cheap. Below it the bulk:
// running it, four costs landing one by one inside the ice, each set flush
// against the ice's right edge. Opposite each, what it takes in practice,
// with an arrow that starts just outside the edge, so the arrows follow the
// curve of the ice.
const WL = 110
const rows = [
  { risk: 'Maintenance', fix: 'New models and APIs: update and test again' },
  { risk: 'Security and support', fix: 'Updates, monitoring, help for users' },
  { risk: 'One enthusiast', fix: 'At least two who know the code, and one owner' },
  { risk: 'Provider duties', fix: 'Documentation and obligations under the AI Act' },
]
const RY = [190, 254, 318, 382]
// The right edge of the ice at height y, read off the body's outline.
const EDGE: [number, number][] = [[520, 110], [585, 190], [560, 300], [470, 420]]
const edge = (y: number) => {
  for (let i = 0; i < EDGE.length - 1; i++) {
    const [x1, y1] = EDGE[i]; const [x2, y2] = EDGE[i + 1]
    if (y >= y1 && y <= y2) return x1 + ((x2 - x1) * (y - y1)) / (y2 - y1)
  }
  return EDGE[EDGE.length - 1][0]
}
const ex = RY.map(y => Math.round(edge(y)))
const tip = 'M200,110 L262,46 L300,64 L338,30 L410,110 Z'
const body = 'M120,110 L520,110 L585,190 L560,300 L470,420 L250,430 L110,350 L70,220 Z'
</script>

<template>
  <svg viewBox="0 0 1120 440" class="ib" aria-hidden="true">
    <path :d="body" class="ib-body ib-in" style="--d: 0.5s" />
    <path :d="tip" class="ib-tip ib-in" style="--d: 0.3s" />
    <line x1="0" :y1="WL" x2="1120" :y2="WL" class="ib-water ib-in" style="--d: 0.2s" />
    <text x="305" y="96" class="ib-tip-t ib-in" style="--d: 0.8s">Building</text>
    <text x="1120" :y="WL - 14" class="ib-water-t ib-in" style="--d: 1s">Cheap with agentic development</text>
    <text x="330" y="160" class="ib-own ib-in" style="--d: 1.3s">Running it</text>
    <g v-for="(r, i) in rows" :key="r.risk">
      <text :x="ex[i] - 30" :y="RY[i] + 8" class="ib-risk ib-in" :style="{ '--d': `${1.8 + i * 0.9}s` }">{{ r.risk }}</text>
      <path :d="`M${ex[i] + 16},${RY[i]} H${ex[i] + 84}`" pathLength="1" class="ib-line" :style="{ '--d': `${2.1 + i * 0.9}s` }" />
      <path :d="`M${ex[i] + 75},${RY[i] - 6} L${ex[i] + 84},${RY[i]} L${ex[i] + 75},${RY[i] + 6}`" class="ib-head ib-in" :style="{ '--d': `${2.4 + i * 0.9}s` }" />
      <text :x="ex[i] + 102" :y="RY[i] + 7" class="ib-fix ib-in" :style="{ '--d': `${2.5 + i * 0.9}s` }">{{ r.fix }}</text>
    </g>
  </svg>
</template>

<style scoped>
.ib { width: 100%; height: 100%; overflow: visible; font-family: var(--font-body); }
.ib-body { fill: var(--surface); stroke: var(--rule); stroke-width: 1.5; }
.ib-tip { fill: var(--surface-strong); stroke: var(--rule); stroke-width: 1.5; }
.ib-water { stroke: var(--accent); stroke-width: 2; stroke-dasharray: 10 8; }
.ib-tip-t { font-family: var(--font-display); font-size: 28px; fill: var(--fg); text-anchor: middle; }
.ib-water-t { font-size: 16px; fill: var(--subtitle); text-anchor: end; }
.ib-own { font-family: var(--font-display); font-size: 28px; fill: var(--fg); text-anchor: middle; }
.ib-risk { font-family: var(--font-display); font-size: 21px; fill: var(--fg); text-anchor: end; }
.ib-fix { font-size: 19px; fill: var(--accent); }
.ib-line { fill: none; stroke: var(--subtitle); stroke-width: 1.6; stroke-dasharray: 1; stroke-dashoffset: 1; animation: ib-draw 0.4s ease var(--d) forwards; }
.ib-head { fill: none; stroke: var(--subtitle); stroke-width: 1.6; stroke-linecap: round; stroke-linejoin: round; }
.ib-in { animation: ib-fade 0.5s ease var(--d) both; }
@keyframes ib-draw { to { stroke-dashoffset: 0; } }
@keyframes ib-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .ib-line { animation: none; stroke-dashoffset: 0; } .ib-in { animation: none; } }
</style>
