<script setup lang="ts">
// Sun up, sun down, on repeat: a 12-second day and night. The sun crosses the
// day and each step lights as it passes: review what the night produced, plan,
// test, prototype, tune the harness, and last start the loop and check it runs.
// The loop is idle by day: its runners appear as the loop is started, circle
// through the night, and stop at sunrise, when the team picks up the result.
const H = 300
const D0 = 40, D1 = 760
const arc = `M${D0},${H} C${D0 + 80},${H - 360} ${D1 - 80},${H - 360} ${D1},${H}`
// points on the cubic for u in [0, 1]
const pt = (u: number) => {
  const p0 = [D0, H], p1 = [D0 + 80, H - 360], p2 = [D1 - 80, H - 360], p3 = [D1, H]
  const k = 1 - u
  return [0, 1].map(j => k * k * k * p0[j] + 3 * k * k * u * p1[j] + 3 * k * u * u * p2[j] + u * u * u * p3[j])
}
const work = [
  { u: 0.08, k: 'Review', row: 0, a: 'start' },
  { u: 0.25, k: 'Plan', row: 1, a: 'middle' },
  { u: 0.42, k: 'Test', row: 2, a: 'middle' },
  { u: 0.58, k: 'Prototyping', row: 0, a: 'middle' },
  { u: 0.75, k: 'Tune harness', row: 1, a: 'middle' },
  { u: 0.92, k: 'Start loop', row: 2, a: 'middle' },
].map(w => ({ ...w, p: pt(w.u) }))
const L = { x: 965, y: 170, r: 92 }
</script>

<template>
  <svg viewBox="0 -10 1120 450" class="dn" role="img" aria-label="By day: review, plan, test, prototype, tune the harness, start the loop. By night: the loop works until morning">
    <path :d="arc" pathLength="1" class="dn-arc" />
    <line x1="0" :x2="D1 + 20" :y1="H" :y2="H" class="dn-horizon is-day" />
    <line :x1="D1 + 20" x2="1120" :y1="H" :y2="H" class="dn-horizon is-night" />
    <!-- all drops first, so every label (with its background halo) sits on top of them -->
    <line v-for="w in work" :key="`d-${w.k}`" :x1="w.p[0]" :x2="w.p[0]" :y1="w.p[1] + 8" :y2="H + 18 + w.row * 40" class="dn-drop" :style="{ '--t': `${0.5 + w.u * 3.6}s` }" />
    <g v-for="w in work" :key="w.k" :style="{ '--t': `${0.5 + w.u * 3.6}s`, '--p': `${w.u * 6}s` }">
      <circle :cx="w.p[0]" :cy="w.p[1]" r="6" class="dn-mark" />
      <text :x="w.a === 'start' ? w.p[0] - 30 : w.p[0]" :y="H + 46 + w.row * 40" :text-anchor="w.a" class="dn-k">{{ w.k }}</text>
    </g>
    <circle r="26" class="dn-sun" :style="{ offsetPath: `path('${arc}')` }" />
    <!-- night -->
    <g class="dn-nightg">
    <path d="M1076,10 a26,26 0 1,0 22,42 a20,20 0 1,1 -22,-42 z" class="dn-moon" />
    <circle :cx="L.x" :cy="L.y" :r="L.r" pathLength="1" class="dn-loop" :transform="`rotate(-90 ${L.x} ${L.y})`" />
    <g class="dn-runs">
      <circle :cx="L.x" :cy="L.y" :r="L.r" fill="none" stroke="none" />
      <circle v-for="j in 3" :key="j" r="8" class="dn-run" :cx="L.x + L.r * Math.sin(j * 2.0944)" :cy="L.y - L.r * Math.cos(j * 2.0944)" />
    </g>
    <text :x="L.x" :y="L.y + 9" text-anchor="middle" class="dn-lk">The loop</text>
    </g>
  </svg>
</template>

<style scoped>
.dn { width: 100%; height: auto; overflow: visible; font-family: var(--font-sans, inherit); }
.dn-day { fill: #e0a841; opacity: 0; animation: dn-day 4.6s ease 0.3s forwards; }
.dn-arc { fill: none; stroke: #e0a841; stroke-width: 1.5; stroke-dasharray: 1; stroke-dashoffset: 1; opacity: 0.5; animation: dn-draw 6s linear 0.5s forwards; }
.dn-horizon { stroke-width: 2.5; }
.dn-horizon.is-day { stroke: #e0a841; }
.dn-horizon.is-night { stroke: var(--accent); }
.dn-drop { stroke: var(--rule); stroke-width: 1.5; stroke-dasharray: 3 5; opacity: 0; animation: dn-fade 0.3s ease var(--t) forwards; }
.dn-sun { fill: #e0a841; offset-distance: 0%; offset-rotate: 0deg; opacity: 0; animation: dn-sun 12s linear 0.5s infinite; }
.dn-mark { fill: #e0a841; opacity: 0; transform-box: fill-box; transform-origin: center; animation: dn-fade 0.3s ease var(--t) forwards, dn-pass 12s ease calc(0.5s + var(--p)) infinite; }
.dn-k { font-size: 23px; fill: var(--fg); stroke: var(--bg, #111); stroke-width: 12px; stroke-linejoin: round; paint-order: stroke; opacity: 0; animation: dn-fade 0.4s ease var(--t) forwards; }
.dn-night { fill: var(--accent); opacity: 0; animation: dn-night 1s ease 4.2s forwards; }
.dn-moon { fill: var(--fg); opacity: 0; animation: dn-fade 0.8s ease 0.6s forwards; }
.dn-loop { fill: none; stroke: var(--accent); stroke-width: 3; stroke-dasharray: 1; stroke-dashoffset: 1; animation: dn-draw 1s ease 5.4s forwards; }
.dn-lk { font-size: 26px; fill: var(--fg); opacity: 0; animation: dn-fade 0.4s ease 6s forwards; }
.dn-run { fill: var(--accent); }
/* same 12s cycle as the sun: still and hidden by day, started at the last step
   (46%), two rounds through the night, stopped at sunrise */
.dn-runs { opacity: 0; transform-box: fill-box; transform-origin: center; animation: dn-runs 12s linear 0.5s infinite, dn-spin 12s linear 0.5s infinite; }
.dn-when { font-family: var(--font-mono, monospace); font-size: 15px; letter-spacing: 0.14em; text-transform: uppercase; fill: #e0a841; }
.dn-when.is-night { fill: var(--accent); }
@keyframes dn-day { 0% { opacity: 0; } 15% { opacity: 0.07; } 85% { opacity: 0.07; } 100% { opacity: 0.02; } }
@keyframes dn-night { to { opacity: 0.06; } }
@keyframes dn-draw { to { stroke-dashoffset: 0; } }
@keyframes dn-fade { to { opacity: 1; } }
@keyframes dn-sun { 0% { offset-distance: 0%; opacity: 0; } 3% { opacity: 1; } 47% { opacity: 1; } 50% { offset-distance: 100%; opacity: 0; } 100% { offset-distance: 100%; opacity: 0; } }
@keyframes dn-pass { 0% { transform: scale(1); } 3% { transform: scale(1.9); } 10% { transform: scale(1); } 100% { transform: scale(1); } }
.dn-nightg { animation: dn-nightg 12s ease 0.5s infinite; }
@keyframes dn-nightg { 0%, 45% { opacity: 0.25; } 52%, 96% { opacity: 1; } 100% { opacity: 0.25; } }
@keyframes dn-runs { 0%, 45% { opacity: 0; } 48%, 95% { opacity: 1; } 99%, 100% { opacity: 0; } }
@keyframes dn-spin { 0%, 46% { transform: rotate(0deg); } 96%, 100% { transform: rotate(720deg); } }
</style>
<style>
html.print .dn-arc, html.print .dn-loop { animation: none !important; stroke-dashoffset: 0 !important; }
html.print .dn-drop, html.print .dn-mark, html.print .dn-k, html.print .dn-moon, html.print .dn-lk { animation: none !important; opacity: 1 !important; }
html.print .dn-sun, html.print .dn-runs { display: none; }
html.print .dn-nightg { animation: none !important; opacity: 1 !important; }
html.print .dn-day { animation: none !important; opacity: 0.05 !important; }
html.print .dn-night { animation: none !important; opacity: 0.06 !important; }
</style>
