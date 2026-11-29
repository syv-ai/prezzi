<script setup lang="ts">
// The prezzi wordmark, drawn: each letter's stroke draws itself left to right,
// then the dot of the i, a small 16:9 slide, drops in with a bounce. The same
// paths as .github/assets/prezzi-wordmark-*.svg. Plays each time the slide opens.
const strokes = [
  'M5 20v60',
  'M5 40a15 15 0 1 1 30 0a15 15 0 1 1-30 0',
  'M52 60V40a15 15 0 0 1 15-15h4',
  'M82 40h30a15 15 0 1 0-4.4 10.6',
  'M126 25h28l-27 30h28',
  'M164 25h28l-27 30h28',
  'M214 20v40',
]
</script>

<template>
  <svg viewBox="0 3 220 78" class="pm" role="img" aria-label="prezzi">
    <path v-for="(d, i) in strokes" :key="d" :d="d" pathLength="1" class="pm-stroke" :style="{ '--i': i }" />
    <rect x="206" y="3" width="16" height="9" rx="1.5" class="pm-dot" />
  </svg>
</template>

<style scoped>
.pm { width: 100%; height: auto; overflow: visible; }
.pm-stroke {
  fill: none; stroke: var(--fg); stroke-width: 10; stroke-linejoin: miter;
  stroke-dasharray: 1; stroke-dashoffset: 1;
  animation: pm-draw 0.55s cubic-bezier(0.6, 0, 0.3, 1) calc(0.3s + var(--i) * 0.14s) forwards;
}
.pm-dot {
  fill: #ff5a36; transform-box: fill-box; transform-origin: center bottom; opacity: 0;
  animation: pm-drop 0.7s cubic-bezier(0.34, 1.56, 0.64, 1) 1.55s forwards;
}
@keyframes pm-draw { to { stroke-dashoffset: 0; } }
@keyframes pm-drop { from { opacity: 0; transform: translateY(-40px) scale(0.6); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) {
  .pm-stroke { animation: none; stroke-dashoffset: 0; }
  .pm-dot { animation: none; opacity: 1; }
}
</style>
<style>
html.print .pm-stroke { animation: none !important; stroke-dashoffset: 0 !important; }
html.print .pm-dot { animation: none !important; opacity: 1 !important; }
</style>
