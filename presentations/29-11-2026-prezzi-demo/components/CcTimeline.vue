<script setup lang="ts">
// Claude Code this autumn: a time axis from August to mid-October draws, and
// the five changes drop onto it in date order, alternating above and below.
const day = (m: number, d: number) => (new Date(2026, m - 1, d).getTime() - new Date(2026, 7, 25).getTime()) / 86400000
const span = day(10, 22)
const sx = (t: number) => 20 + 1080 * t / span
const ev = [
  { t: day(9, 4), date: 'Sep 4', k: '/skill-doctor', v: 'What does each skill cost?', up: true, code: true },
  { t: day(9, 11), date: 'Sep 11', k: 'claude plugin eval', v: 'Tests for skills and plugins', up: false, code: true },
  { t: day(9, 28), date: 'Sep 28', k: 'Auto mode', v: 'Default on every plan', up: true },
  { t: day(10, 1), date: 'Oct 1', k: 'Mods', v: 'Code inside Claude Code', up: false },
  { t: day(10, 15), date: 'Oct 15', k: 'Code Review', v: 'Out of preview', up: true },
]
const months = [['Sep', day(9, 1)], ['Oct', day(10, 1)]] as const
const AY = 230
</script>

<template>
  <svg viewBox="0 0 1120 460" class="ct" role="img" aria-label="Timeline: skill-doctor September 4, plugin eval September 11, auto mode default September 28, mods October 1, Code Review October 15">
    <line x1="0" x2="1120" :y1="AY" :y2="AY" pathLength="1" class="ct-axis" />
    <g v-for="m in months" :key="m[0]">
      <line :x1="sx(m[1])" :x2="sx(m[1])" :y1="AY - 8" :y2="AY + 8" class="ct-mtick" />
      <text :x="sx(m[1]) + 8" :y="AY + 28" class="ct-month">{{ m[0] }}</text>
    </g>
    <g v-for="(e, i) in ev" :key="e.k" :style="{ '--i': i }" class="ct-ev">
      <line :x1="sx(e.t)" :x2="sx(e.t)" :y1="AY" :y2="e.up ? AY - 70 : AY + 70" class="ct-stem" />
      <circle :cx="sx(e.t)" :cy="AY" r="8" class="ct-dot" />
      <text :x="sx(e.t)" :y="e.up ? AY - 150 : AY + 106" class="ct-date" text-anchor="middle">{{ e.date }}</text>
      <text :x="sx(e.t)" :y="e.up ? AY - 116 : AY + 140" class="ct-k" :class="{ 'is-code': e.code }" text-anchor="middle">{{ e.k }}</text>
      <text :x="sx(e.t)" :y="e.up ? AY - 88 : AY + 168" class="ct-v" text-anchor="middle">{{ e.v }}</text>
    </g>
  </svg>
</template>

<style scoped>
.ct { width: 100%; height: auto; overflow: visible; font-family: var(--font-sans, inherit); }
.ct-axis { stroke: var(--muted); stroke-width: 2; stroke-dasharray: 1; stroke-dashoffset: 1; animation: ct-draw 1.2s cubic-bezier(0.4, 0, 0.2, 1) 0.2s forwards; }
.ct-mtick { stroke: var(--muted); stroke-width: 2; }
.ct-month { font-size: 15px; fill: var(--muted); letter-spacing: 0.08em; }
.ct-ev { opacity: 0; animation: ct-rise 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) calc(1s + var(--i) * 0.3s) forwards; }
.ct-stem { stroke: var(--rule); stroke-width: 1.5; }
.ct-dot { fill: var(--accent); }
.ct-date { font-size: 16px; fill: var(--muted); font-family: var(--font-mono, monospace); }
.ct-k { font-size: 30px; fill: var(--fg); }
.ct-k.is-code { font-family: var(--font-mono, monospace); font-size: 24px; }
.ct-v { font-size: 18px; fill: var(--subtitle); }
@keyframes ct-draw { to { stroke-dashoffset: 0; } }
@keyframes ct-rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
</style>
<style>
html.print .ct-axis { animation: none !important; stroke-dashoffset: 0 !important; }
html.print .ct-ev { animation: none !important; opacity: 1 !important; }
</style>
