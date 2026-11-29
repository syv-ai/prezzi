<script setup lang="ts">
// One person, a team of agents: lines fan out from one dot to six lanes, each
// lane's work fills at its own pace and ticks off when it is done.
const lanes = [0, 1, 2, 3, 4, 5].map(i => ({
  y: 40 + i * 48,
  dur: [2.2, 3.1, 1.8, 2.7, 3.6, 2.4][i],
  delay: 0.9 + i * 0.18,
}))
</script>

<template>
  <svg viewBox="0 0 320 320" class="al" aria-hidden="true">
    <path v-for="(l, i) in lanes" :key="`f${i}`" :d="`M30,160 C70,160 70,${l.y} 110,${l.y}`" pathLength="1" class="al-fan" :style="{ '--d': `${0.3 + i * 0.08}s` }" />
    <circle cx="30" cy="160" r="12" class="al-me" />
    <g v-for="(l, i) in lanes" :key="`l${i}`">
      <rect x="116" :y="l.y - 7" width="160" height="14" rx="7" class="al-track" />
      <rect x="116" :y="l.y - 7" width="160" height="14" rx="7" class="al-work" :style="{ '--d': `${l.delay}s`, '--t': `${l.dur}s` }" />
      <circle cx="300" :cy="l.y" r="9" class="al-done" :style="{ '--d': `${l.delay + l.dur}s` }" />
    </g>
  </svg>
</template>

<style scoped>
.al { width: 100%; height: 100%; max-height: 22rem; overflow: visible; }
.al-me { fill: var(--fg); }
.al-fan { fill: none; stroke: var(--rule); stroke-width: 2; stroke-dasharray: 1; stroke-dashoffset: 1; animation: al-draw 0.6s ease-out var(--d) forwards; }
.al-track { fill: var(--surface); }
.al-work { fill: var(--accent); transform-box: fill-box; transform-origin: left; transform: scaleX(0); animation: al-fill var(--t) cubic-bezier(0.4, 0, 0.3, 1) var(--d) forwards; }
.al-done { fill: var(--accent); opacity: 0; transform-box: fill-box; transform-origin: center; animation: al-pop 0.35s cubic-bezier(0.2, 0.8, 0.2, 1.4) var(--d) forwards; }
@keyframes al-draw { to { stroke-dashoffset: 0; } }
@keyframes al-fill { to { transform: scaleX(1); } }
@keyframes al-pop { from { opacity: 0; transform: scale(0.3); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .al-fan { animation: none; stroke-dashoffset: 0; }
  .al-work { animation: none; transform: none; }
  .al-done { animation: none; opacity: 1; }
}
</style>
