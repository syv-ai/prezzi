<script setup lang="ts">
// Public GitHub commits per day signed by Claude Code, 2026. One tracker
// (AlbGri) for every point so the series is consistent; it reads slightly
// above powerset's. The line draws itself on entry, then the end label fades in.
const data: [string, number][] = [
  ['2026-01-15', 114_488],
  ['2026-03-15', 340_467],
  ['2026-06-15', 611_729],
  ['2026-08-15', 564_573],
  ['2026-09-01', 762_870],
  ['2026-09-15', 950_004],
  ['2026-10-07', 1_553_353],
  ['2026-10-20', 1_626_863],
]

// W matches the frame content box, and the plot (L..R) sits symmetric in it, so
// the plot is centred on the slide; axis labels and the end callout hang outside.
const W = 1120
const H = 480
const L = 90
const R = 1030
const T = 20
const B = 430
const YMAX = 1_800_000
const t0 = Date.UTC(2026, 0, 1)
const t1 = Date.UTC(2026, 10, 1)
const x = (d: string) => L + ((Date.parse(d) - t0) / (t1 - t0)) * (R - L)
const y = (v: number) => B - (v / YMAX) * (B - T)

const pts = data.map(([d, v]) => [x(d), y(v)] as const)
const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
const area = `${line} L${pts[pts.length - 1][0].toFixed(1)},${B} L${pts[0][0].toFixed(1)},${B} Z`
const last = pts[pts.length - 1]

// The reference point: early February, when SemiAnalysis put Claude Code at
// about 4 % of all public GitHub commits. Placed on the line by interpolation.
const REF = '2026-02-05'
const refX = x(REF)
const k = data.findIndex(([d]) => Date.parse(d) > Date.parse(REF))
const [da, va] = data[k - 1]
const [db, vb] = data[k]
const refY = y(va + (vb - va) * (Date.parse(REF) - Date.parse(da)) / (Date.parse(db) - Date.parse(da)))

const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'].map((m, i) => ({
  m, x: x(new Date(Date.UTC(2026, i, 15)).toISOString()),
}))
const grid = [500_000, 1_000_000, 1_500_000].map(v => ({ v, y: y(v), label: `${v / 1_000_000}M` }))
</script>

<template>
  <svg :viewBox="`0 0 ${W} ${H}`" class="cc">
    <g v-for="g in grid" :key="g.v">
      <line :x1="L" :x2="R" :y1="g.y" :y2="g.y" class="cc-grid" />
      <text :x="L - 12" :y="g.y + 5" text-anchor="end" class="cc-axis">{{ g.label }}</text>
    </g>
    <line :x1="L" :x2="R" :y1="B" :y2="B" class="cc-base" />
    <text v-for="m in months" :key="m.m" :x="m.x" :y="B + 28" text-anchor="middle" class="cc-axis">{{ m.m }}</text>

    <path :d="area" class="cc-area" />
    <path :d="line" pathLength="1" class="cc-line" />

    <g class="cc-ref">
      <line :x1="refX" :x2="refX" :y1="refY - 14" :y2="refY - 92" class="cc-ref-tick" />
      <circle :cx="refX" :cy="refY" r="6" class="cc-dot-ref" />
      <text :x="refX - 6" :y="refY - 120" class="cc-ref-big">≈ 4 %</text>
      <text :x="refX - 6" :y="refY - 100" class="cc-note">of all public commits, February</text>
    </g>
    <g class="cc-end">
      <circle :cx="last[0]" :cy="last[1]" r="8" class="cc-dot" />
      <text :x="last[0] + 18" :y="last[1] + 2" class="cc-big">1.6M</text>
      <text :x="last[0] + 18" :y="last[1] + 26" class="cc-note">a day</text>
      <text :x="last[0] + 18" :y="last[1] + 46" class="cc-note">~8× February</text>
    </g>
  </svg>
</template>

<style scoped>
.cc { width: 100%; height: auto; overflow: visible; }
.cc-grid { stroke: var(--rule); stroke-width: 1; stroke-dasharray: 3 6; }
.cc-base { stroke: var(--muted); stroke-width: 1; }
.cc-axis { font-family: var(--font-mono); font-size: 14px; fill: var(--muted); }
.cc-area { fill: var(--accent-soft); opacity: 0; animation: cc-fade 1s ease 2s both; }
.cc-line {
  fill: none; stroke: var(--accent); stroke-width: 3.5; stroke-linejoin: round; stroke-linecap: round;
  stroke-dasharray: 1; stroke-dashoffset: 1; animation: cc-draw 2.2s cubic-bezier(0.45, 0, 0.2, 1) 0.4s forwards;
}
.cc-dot { fill: var(--accent); }
.cc-dot-ref { fill: var(--fg); }
.cc-ref-tick { stroke: var(--muted); stroke-width: 1; stroke-dasharray: 2 4; }
.cc-ref-big { font-family: var(--font-display); font-size: 30px; font-weight: 500; fill: var(--fg); }
.cc-big { font-family: var(--font-display); font-size: 40px; font-weight: 600; fill: var(--fg); }
.cc-note { font-family: var(--font-mono); font-size: 15px; fill: var(--muted); }
.cc-ref { animation: cc-fade 0.7s ease 0.9s both; }
.cc-end { animation: cc-fade 0.8s ease 2.5s both; }
@keyframes cc-draw { to { stroke-dashoffset: 0; } }
@keyframes cc-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .cc-line { animation: none; stroke-dashoffset: 0; }
  .cc-area, .cc-ref, .cc-end { animation: none; opacity: 1; }
}
</style>
