<script setup lang="ts">
// FrontierSWE v2, one table on Anthropic's Fable/Mythos 5.2 page (9 Nov 2026).
// Bars grow from the axis one after another, then the values fade in.
// Full content width: labels from x=0, the 100 % mark at x=1120.
const rows = [
  { name: 'Fable 5.2', v: 69.9, hi: true },
  { name: 'GPT-6 Astra', v: 65.5 },
  { name: 'Opus 5.5', v: 62.3 },
  { name: 'Gemini 4 Carbon', v: 61.2 },
  { name: 'Fable 5.1', v: 56.3, old: true },
]
const X0 = 230
const X1 = 1110
const sx = (v: number) => X0 + (X1 - X0) * v / 100
const RY = 84
const fmt = (v: number) => v.toLocaleString('en-US', { minimumFractionDigits: 1 }) + ' %'
</script>

<template>
  <svg viewBox="0 0 1120 500" class="bb" role="img" aria-label="FrontierSWE v2: Fable 5.2 69.9 %, GPT-6 Astra 65.5 %, Opus 5.5 62.3 %, Gemini 4 Carbon 61.2 %, Fable 5.1 56.3 %">
    <text x="0" y="22" class="bb-cap">FrontierSWE v2 · agentic coding</text>
    <line v-for="t in [0, 25, 50, 75, 100]" :key="t" :x1="sx(t)" :x2="sx(t)" y1="44" y2="470" class="bb-grid" />
    <text v-for="t in [0, 25, 50, 75, 100]" :key="`t${t}`" :x="sx(t)" y="494" class="bb-tick" :text-anchor="t === 100 ? 'end' : 'middle'">{{ t }} %</text>
    <g v-for="(r, i) in rows" :key="r.name" :style="{ '--i': i }">
      <text x="0" :y="84 + i * RY" class="bb-name" :class="{ 'is-hi': r.hi }">{{ r.name }}</text>
      <rect :x="X0" :y="56 + i * RY" :width="sx(r.v) - X0" height="40" rx="4" class="bb-bar" :class="{ 'is-hi': r.hi, 'is-old': r.old }" />
      <text :x="sx(r.v) + 14" :y="85 + i * RY" class="bb-val" :class="{ 'is-hi': r.hi }">{{ fmt(r.v) }}</text>
    </g>
  </svg>
</template>

<style scoped>
.bb { width: 100%; height: auto; overflow: visible; font-family: var(--font-sans, inherit); }
.bb-cap { font-size: 15px; letter-spacing: 0.14em; text-transform: uppercase; fill: var(--muted); }
.bb-grid { stroke: var(--rule); stroke-width: 1; }
.bb-tick { font-size: 16px; fill: var(--muted); }
.bb-name { font-size: 24px; fill: var(--fg); animation: bb-fade 0.4s ease calc(0.2s + var(--i) * 0.12s) both; }
.bb-name.is-hi { fill: var(--accent); }
.bb-bar { fill: var(--surface-strong, #2a2f37); transform-box: fill-box; transform-origin: left; animation: bb-grow 0.9s cubic-bezier(0.2, 0.8, 0.2, 1) calc(0.4s + var(--i) * 0.15s) both; }
.bb-bar.is-hi { fill: var(--accent); }
.bb-bar.is-old { fill: var(--rule); }
.bb-val { font-size: 24px; fill: var(--subtitle); font-variant-numeric: tabular-nums; animation: bb-fade 0.4s ease calc(1.2s + var(--i) * 0.15s) both; }
.bb-val.is-hi { fill: var(--accent); font-weight: 500; }
@keyframes bb-grow { from { transform: scaleX(0); } to { transform: none; } }
@keyframes bb-fade { from { opacity: 0; } to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) { .bb-bar, .bb-val, .bb-name { animation: none; } }
</style>
<style>
html.print .bb-bar, html.print .bb-val, html.print .bb-name { animation: none !important; }
</style>
