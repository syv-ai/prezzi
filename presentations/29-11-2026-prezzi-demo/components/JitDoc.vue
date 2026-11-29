<script setup lang="ts">
// A document turns into software: the page starts as lines of text, the text
// folds away, and a live chart grows in its place, with a slider whose knob
// glides back and forth while the bars follow it.
const bars = [0, 1, 2, 3, 4]
</script>

<template>
  <svg viewBox="0 0 240 320" class="jd" aria-hidden="true">
    <rect x="22" y="20" width="196" height="280" rx="10" class="jd-page" />
    <rect x="44" y="44" width="96" height="10" rx="2" class="jd-head" />
    <rect v-for="k in 12" :key="k" x="44" :y="60 + k * 16" :width="k % 4 === 0 ? 92 : 152" height="5" rx="2.5" class="jd-line" :style="{ '--k': k }" />
    <!-- The live chart that replaces the text -->
    <line x1="44" y1="214" x2="196" y2="214" class="jd-axis" />
    <rect
      v-for="b in bars" :key="b" :x="52 + b * 29" y="84" width="20" height="130" rx="3"
      class="jd-bar" :class="{ 'is-accent': b === 3 }" :style="{ '--b': b }"
    />
    <line x1="44" y1="258" x2="196" y2="258" class="jd-track" />
    <circle cx="70" cy="258" r="8" class="jd-knob" />
  </svg>
</template>

<style scoped>
.jd { width: 100%; height: 100%; max-height: 22rem; overflow: visible; }
.jd-page { fill: var(--surface); stroke: var(--rule); stroke-width: 1.5; }
.jd-head { fill: var(--fg); opacity: 0.85; animation: jd-out 0.5s ease 1.6s forwards; }
/* The text writes itself in, then folds away line by line. */
.jd-line {
  fill: var(--muted); transform-box: fill-box; transform-origin: left; transform: scaleX(0);
  animation: jd-grow 0.25s ease calc(0.2s + var(--k) * 0.05s) forwards, jd-out 0.35s ease calc(1.6s + var(--k) * 0.03s) forwards;
}
.jd-axis, .jd-track { stroke: var(--rule); stroke-width: 2; opacity: 0; animation: jd-in 0.5s ease 2.1s forwards; }
.jd-bar {
  fill: var(--surface-strong); transform-box: fill-box; transform-origin: bottom; transform: scaleY(0);
  animation: jd-bar-in 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) calc(2.2s + var(--b) * 0.08s) forwards,
    jd-bar-live 3.2s ease-in-out calc(3.2s + var(--b) * 0.12s) infinite alternate;
}
.jd-bar.is-accent { fill: var(--accent); }
.jd-knob { fill: var(--accent); opacity: 0; animation: jd-in 0.4s ease 2.5s forwards, jd-slide 3.2s ease-in-out 3.2s infinite alternate; }
@keyframes jd-grow { to { transform: scaleX(1); } }
@keyframes jd-out { to { opacity: 0; transform: scaleX(0); } }
@keyframes jd-in { to { opacity: 1; } }
@keyframes jd-bar-in { from { transform: scaleY(0); } to { transform: scaleY(calc(0.35 + var(--b) * 0.13)); } }
@keyframes jd-bar-live { from { transform: scaleY(calc(0.35 + var(--b) * 0.13)); } to { transform: scaleY(calc(0.95 - var(--b) * 0.12)); } }
@keyframes jd-slide { from { transform: translateX(0); } to { transform: translateX(100px); } }
@media (prefers-reduced-motion: reduce) {
  .jd-line, .jd-head { animation: none; opacity: 0; }
  .jd-axis, .jd-track, .jd-knob { animation: none; opacity: 1; }
  .jd-bar { animation: none; transform: scaleY(calc(0.35 + var(--b) * 0.13)); }
}
</style>
