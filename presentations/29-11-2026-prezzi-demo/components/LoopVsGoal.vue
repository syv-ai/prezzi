<script setup lang="ts">
// /loop, scheduled agents and /goal side by side: a clock, a calendar and a
// target, all moving smoothly and continuously. The clock hand sweeps round
// (/loop: the same prompt on an interval); a highlight glides through the
// calendar's days (/scheduled-agents: a fresh run on a schedule or an event,
// no one at the keyboard); a dot circles the target (/goal: turn after turn,
// judged after each, until the condition holds).
const ticks = Array.from({ length: 12 }, (_, i) => i * 30)
const rad = (a: number) => (a - 90) * Math.PI / 180
const R = 90
const CY = 200
const CL = { x: 200, y: CY }
const SC = { x: 560, y: CY }
const GO = { x: 920, y: CY }
// calendar: 4 × 3 day cells inside a 180 × 180 page
const cells = Array.from({ length: 12 }, (_, i) => ({ x: SC.x - 54 + (i % 4) * 36, y: SC.y - 14 + Math.floor(i / 4) * 36 }))
// the highlight's route: along row 1, down, back along row 2, down, along row 3
const snake = [0, 3, 7, 4, 8, 11].map(i => `${cells[i].x},${cells[i].y}`)
const route = `M${snake.join(' L')}`
</script>

<template>
  <svg viewBox="0 0 1120 470" class="lg" role="img" aria-label="/loop is a clock, /scheduled-agents is a calendar, /goal is a goal">
    <!-- /loop: the clock -->
    <circle :cx="CL.x" :cy="CL.y" :r="R" pathLength="1" class="lg-ring" />
    <line v-for="(t, i) in ticks" :key="t" :x1="CL.x + (R - 12) * Math.cos(rad(t))" :y1="CL.y + (R - 12) * Math.sin(rad(t))" :x2="CL.x + (R - 3) * Math.cos(rad(t))" :y2="CL.y + (R - 3) * Math.sin(rad(t))" class="lg-tick" :style="{ '--i': i }" />
    <line :x1="CL.x" :y1="CL.y" :x2="CL.x" :y2="CL.y - R + 22" class="lg-hand" />
    <circle :cx="CL.x" :cy="CL.y" r="5" class="lg-hub" />
    <text :x="CL.x" :y="CY + R + 70" text-anchor="middle" class="lg-cmd">/loop</text>
    <!-- scheduled agents: the calendar -->
    <rect :x="SC.x - R" :y="SC.y - R" :width="2 * R" :height="2 * R" rx="14" pathLength="1" class="lg-cal" />
    <line :x1="SC.x - R" :x2="SC.x + R" :y1="SC.y - 44" :y2="SC.y - 44" class="lg-cal-head" />
    <line v-for="dx in [-40, 40]" :key="dx" :x1="SC.x + dx" :x2="SC.x + dx" :y1="SC.y - R - 12" :y2="SC.y - R + 12" class="lg-cal-pin" />
    <rect v-for="(c, i) in cells" :key="'c' + i" :x="c.x - 11" :y="c.y - 11" width="22" height="22" rx="5" class="lg-day" :style="{ '--i': i }" />
    <rect x="-11" y="-11" width="22" height="22" rx="5" class="lg-run" :style="{ offsetPath: `path('${route}')` }" />
    <text :x="SC.x" :y="CY + R + 70" text-anchor="middle" class="lg-cmd">/scheduled-agents</text>
    <!-- /goal: the target -->
    <circle v-for="(r, i) in [R, 64, 38]" :key="r" :cx="GO.x" :cy="GO.y" :r="r" pathLength="1" class="lg-ring is-goal" :style="{ '--i': i }" />
    <circle :cx="GO.x" :cy="GO.y" r="15" class="lg-bull" />
    <g class="lg-orbit"><circle :cx="GO.x" :cy="GO.y - R" r="7" class="lg-judge" /></g>
    <text :x="GO.x" :y="CY + R + 70" text-anchor="middle" class="lg-cmd">/goal</text>
  </svg>
</template>

<style scoped>
.lg { width: 100%; height: 100%; overflow: visible; font-family: var(--font-sans, inherit); }
.lg-ring { fill: none; stroke: var(--accent); stroke-width: 3; stroke-dasharray: 1; stroke-dashoffset: 1; animation: lg-draw 1.4s cubic-bezier(0.4, 0, 0.2, 1) 0.3s forwards; }
.lg-ring.is-goal { stroke: #e0a841; animation-delay: calc(0.9s + var(--i) * 0.25s); }
.lg-tick { stroke: var(--accent); stroke-width: 3; stroke-linecap: round; opacity: 0; animation: lg-fade 0.3s ease calc(0.6s + var(--i) * 0.06s) forwards; }
.lg-hand { stroke: var(--fg); stroke-width: 4; stroke-linecap: round; transform-origin: 200px 200px; opacity: 0; animation: lg-fade 0.4s ease 1.4s forwards, lg-spin 6s linear 1.8s infinite; }
.lg-hub { fill: var(--fg); opacity: 0; animation: lg-fade 0.4s ease 1.4s forwards; }
.lg-cal { fill: none; stroke: var(--fg); stroke-width: 3; stroke-dasharray: 1; stroke-dashoffset: 1; animation: lg-draw 1.4s cubic-bezier(0.4, 0, 0.2, 1) 0.6s forwards; }
.lg-cal-head, .lg-cal-pin { stroke: var(--fg); stroke-width: 3; stroke-linecap: round; opacity: 0; animation: lg-fade 0.4s ease 1.2s forwards; }
.lg-day { fill: none; stroke: var(--rule); stroke-width: 2; opacity: 0; animation: lg-fade 0.3s ease calc(1.2s + var(--i) * 0.04s) forwards; }
.lg-run { fill: var(--fg); offset-rotate: 0deg; offset-distance: 0%; opacity: 0; animation: lg-run 8s linear 2s infinite; }
.lg-bull { fill: #e0a841; opacity: 0; transform-box: fill-box; transform-origin: center; animation: lg-pop 0.5s cubic-bezier(0.34, 1.56, 0.64, 1) 1.8s forwards; }
.lg-judge { fill: var(--fg); }
.lg-orbit { transform-origin: 920px 200px; opacity: 0; animation: lg-fade 0.4s ease 2.1s forwards, lg-spin 4s linear 2.1s infinite; }
.lg-cmd { font-family: var(--font-mono); font-size: 32px; fill: var(--fg); opacity: 0; animation: lg-fade 0.5s ease 0.8s forwards; }
@keyframes lg-draw { to { stroke-dashoffset: 0; } }
@keyframes lg-fade { to { opacity: 1; } }
@keyframes lg-spin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
@keyframes lg-pop { from { opacity: 0; transform: scale(0.2); } to { opacity: 1; transform: none; } }
@keyframes lg-run { 0% { offset-distance: 0%; opacity: 0; } 4% { opacity: 1; } 94% { opacity: 1; } 100% { offset-distance: 100%; opacity: 0; } }
@media (prefers-reduced-motion: reduce) {
  .lg-hand, .lg-orbit { animation: lg-fade 0.4s ease 0.3s forwards; }
  .lg-run { animation: lg-fade 0.4s ease 0.3s forwards; offset-distance: 0%; }
}
</style>
<style>
html.print .lg-ring, html.print .lg-cal { animation: none !important; stroke-dashoffset: 0 !important; }
html.print .lg-tick, html.print .lg-hand, html.print .lg-hub, html.print .lg-bull, html.print .lg-orbit, html.print .lg-cmd, html.print .lg-cal-head, html.print .lg-cal-pin, html.print .lg-day, html.print .lg-run { animation: none !important; opacity: 1 !important; }
html.print .lg-run { offset-distance: 38.46% !important; }
</style>
