<script setup lang="ts">
// The walkthrough ahead, in one line: eighteen dots for its eighteen slides, and a
// 16:9 viewfinder that glides along them, lighting each dot as it passes, the
// way the camera flies through the one drawing. Plays once on entry.
const N = 18
const X0 = 20
const STEP = 30
const dots = Array.from({ length: N }, (_, i) => X0 + i * STEP)
const GLIDE = 4.2
</script>

<template>
  <svg :viewBox="`0 0 ${X0 * 2 + (N - 1) * STEP} 60`" class="trk" aria-hidden="true" :style="{ '--glide': `${GLIDE}s`, '--dx': `${(N - 1) * STEP}px` }">
    <line :x1="X0" :x2="X0 + (N - 1) * STEP" y1="30" y2="30" pathLength="1" class="trk-line" />
    <circle v-for="(x, i) in dots" :key="x" :cx="x" cy="30" r="3" class="trk-dot" :style="{ '--t': `${0.9 + (i / (N - 1)) * GLIDE}s` }" />
    <rect :x="X0 - 17" y="20.5" width="34" height="19" rx="2.5" class="trk-frame" />
  </svg>
</template>

<style scoped>
.trk { width: 34rem; height: auto; overflow: visible; }
.trk-line { stroke: var(--rule); stroke-width: 1.5; stroke-dasharray: 1; stroke-dashoffset: 1; animation: trk-draw 0.8s ease 0.2s forwards; }
.trk-dot { fill: var(--muted); opacity: 0.5; animation: trk-lit 0.4s ease var(--t) forwards; }
.trk-frame {
  fill: none; stroke: var(--accent); stroke-width: 1.5; opacity: 0;
  animation: trk-in 0.4s ease 0.7s forwards, trk-glide var(--glide) cubic-bezier(0.45, 0, 0.25, 1) 0.9s forwards;
}
@keyframes trk-draw { to { stroke-dashoffset: 0; } }
@keyframes trk-lit { to { fill: var(--accent); opacity: 1; } }
@keyframes trk-in { to { opacity: 1; } }
@keyframes trk-glide { to { transform: translateX(var(--dx)); } }
@media (prefers-reduced-motion: reduce) {
  .trk-line { animation: none; stroke-dashoffset: 0; }
  .trk-dot { animation: none; fill: var(--accent); opacity: 1; }
  .trk-frame { animation: none; opacity: 1; transform: translateX(var(--dx)); }
}
</style>
<style>
html.print .trk-line { animation: none !important; stroke-dashoffset: 0 !important; }
html.print .trk-dot { animation: none !important; fill: var(--accent); opacity: 1 !important; }
html.print .trk-frame { animation: none !important; opacity: 1 !important; transform: translateX(var(--dx)); }
</style>
