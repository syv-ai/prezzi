<script setup lang="ts">
// A hand-in: the pages fill with polished lines in a blink, then the name
// line at the bottom is signed slowly. Generating is instant; owning it isn't.
</script>

<template>
  <svg viewBox="0 0 240 320" class="hi" aria-hidden="true">
    <rect x="34" y="18" width="172" height="232" rx="8" class="hi-page is-back" />
    <rect x="22" y="30" width="172" height="232" rx="8" class="hi-page" />
    <rect x="44" y="54" width="92" height="10" rx="2" class="hi-head" />
    <rect v-for="k in 9" :key="k" x="44" :y="66 + k * 14" :width="k % 4 === 0 ? 86 : 128" height="5" rx="2.5" class="hi-line" :style="{ '--k': k }" />
    <line x1="44" y1="236" x2="172" y2="236" class="hi-rule" />
    <path d="M48,230 c6,-14 12,-14 14,-4 s6,8 10,-2 s8,-10 12,0 c4,8 10,6 16,-4 c4,-6 10,-4 14,2 s10,4 18,-6" pathLength="1" class="hi-sign" />
  </svg>
</template>

<style scoped>
.hi { width: 100%; height: 100%; max-height: 30rem; overflow: visible; }
.hi-page { fill: var(--surface-strong); }
.hi-page.is-back { fill: var(--surface); }
.hi-head { fill: var(--fg); opacity: 0.85; }
.hi-line { fill: var(--muted); transform-box: fill-box; transform-origin: left; transform: scaleX(0); animation: hi-grow 0.18s ease calc(0.4s + var(--k) * 0.04s) forwards; }
.hi-rule { stroke: var(--subtitle); stroke-width: 1.5; }
.hi-sign { fill: none; stroke: var(--accent); stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; stroke-dasharray: 1; stroke-dashoffset: 1; animation: hi-draw 2.6s cubic-bezier(0.5, 0, 0.5, 1) 1.6s forwards; }
@keyframes hi-grow { to { transform: scaleX(1); } }
@keyframes hi-draw { to { stroke-dashoffset: 0; } }
@media (prefers-reduced-motion: reduce) {
  .hi-line { animation: none; transform: none; }
  .hi-sign { animation: none; stroke-dashoffset: 0; }
}
</style>
