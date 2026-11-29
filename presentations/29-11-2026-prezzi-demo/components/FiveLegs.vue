<script setup lang="ts">
// A dog with five legs, drawn in front of the room: each part's outline draws
// itself in turn (tail, body, head, ear, snout, then the legs one by one, the
// extra one among them), then the fill comes in and the eyes appear. Two hind
// legs, three at the front where there should be two.
const legs = [74, 104, 170, 198, 226]
const D0 = 0.2 // first stroke starts
const STEP = 0.22 // between parts
</script>

<template>
  <svg viewBox="0 0 320 240" class="fl" aria-hidden="true">
    <path d="M58,104 C38,92 30,70 40,54" pathLength="1" class="fl-tail" :style="{ '--d': `${D0}s` }" />
    <rect x="56" y="92" width="196" height="70" rx="35" pathLength="1" class="fl-part" :style="{ '--d': `${D0 + STEP}s` }" />
    <ellipse cx="262" cy="80" rx="34" ry="30" pathLength="1" class="fl-part" :style="{ '--d': `${D0 + STEP * 2}s` }" />
    <path d="M244,58 L236,24 L262,52 Z" pathLength="1" class="fl-part" :style="{ '--d': `${D0 + STEP * 3}s` }" />
    <ellipse cx="292" cy="92" rx="20" ry="14" pathLength="1" class="fl-part" :style="{ '--d': `${D0 + STEP * 4}s` }" />
    <rect
      v-for="(x, i) in legs" :key="x" :x="x" y="146" width="18" height="74" rx="9" pathLength="1"
      class="fl-part" :style="{ '--d': `${D0 + STEP * (5 + i)}s` }"
    />
    <circle cx="270" cy="72" r="4" class="fl-eye" />
    <circle cx="309" cy="88" r="5" class="fl-eye" />
  </svg>
</template>

<style scoped>
.fl { width: 100%; height: auto; max-height: 22rem; overflow: visible; }
/* Outline draws, then the fill fades in once the whole dog is outlined (~2.6s). */
.fl-part {
  fill: var(--subtitle); fill-opacity: 0; stroke: var(--subtitle); stroke-width: 3; stroke-linejoin: round;
  stroke-dasharray: 1; stroke-dashoffset: 1;
  animation: fl-draw 0.5s ease-out var(--d) forwards, fl-fill 0.6s ease 2.7s forwards;
}
.fl-tail {
  fill: none; stroke: var(--subtitle); stroke-width: 12; stroke-linecap: round;
  stroke-dasharray: 1; stroke-dashoffset: 1; animation: fl-draw 0.5s ease-out var(--d) forwards;
}
.fl-eye { fill: var(--bg); opacity: 0; animation: fl-eye 0.3s ease 3.1s forwards; }
@keyframes fl-draw { to { stroke-dashoffset: 0; } }
@keyframes fl-fill { to { fill-opacity: 1; } }
@keyframes fl-eye { to { opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .fl-part { animation: none; stroke-dashoffset: 0; fill-opacity: 1; }
  .fl-tail { animation: none; stroke-dashoffset: 0; }
  .fl-eye { animation: none; opacity: 1; }
}
</style>
