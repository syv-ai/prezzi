<script setup lang="ts">
// Companies as APIs: three shops on the left are just endpoints. Their data
// flows into one agent, which builds your own shop on the right, and the
// products from every shop fill one grid, each tinted by where it came from.
const shops = [
  { y: 70, cls: 'is-a' },
  { y: 160, cls: 'is-b' },
  { y: 250, cls: 'is-c' },
]
const tiles = Array.from({ length: 12 }, (_, i) => ({
  x: 222 + (i % 3) * 30,
  y: 96 + Math.floor(i / 3) * 34,
  cls: shops[[0, 2, 1, 1, 0, 2, 2, 1, 0, 0, 2, 1][i]].cls,
  d: 2 + i * 0.09,
}))
</script>

<template>
  <svg viewBox="0 0 330 320" class="sm" aria-hidden="true">
    <g v-for="(s, i) in shops" :key="s.cls">
      <rect x="10" :y="s.y - 20" width="52" height="40" rx="8" class="sm-api" :class="s.cls" :style="{ '--d': `${0.2 + i * 0.15}s` }" />
      <text x="36" :y="s.y + 6" class="sm-brace" :style="{ '--d': `${0.2 + i * 0.15}s` }">{ }</text>
      <circle cx="62" :cy="s.y - 20" r="6" class="sm-tint sm-dot" :class="s.cls" :style="{ '--d': `${0.4 + i * 0.15}s` }" />
      <path :d="`M62,${s.y} C110,${s.y} 110,160 148,160`" class="sm-flow" :style="{ '--d': `${0.8 + i * 0.1}s` }" />
    </g>
    <circle cx="160" cy="160" r="12" class="sm-agent" />
    <path d="M172,160 H204" class="sm-flow" style="--d: 1.5s" />
    <rect x="210" y="70" width="110" height="180" rx="10" class="sm-shop" />
    <rect
      v-for="(t, i) in tiles" :key="i" :x="t.x" :y="t.y" width="24" height="26" rx="4"
      class="sm-tint sm-tile" :class="t.cls" :style="{ '--d': `${t.d}s` }"
    />
  </svg>
</template>

<style scoped>
.sm { width: 100%; height: 100%; max-height: 22rem; overflow: visible; font-family: var(--font-mono); }
.sm-api { fill: var(--surface); stroke: var(--rule); stroke-width: 1.5; opacity: 0; animation: sm-in 0.4s ease var(--d) forwards; }
.sm-brace { font-size: 15px; text-anchor: middle; fill: var(--subtitle); opacity: 0; animation: sm-in 0.4s ease var(--d) forwards; }
/* Data keeps flowing: dashes march along the wires once they appear. */
.sm-flow { fill: none; stroke: var(--rule); stroke-width: 2; stroke-dasharray: 4 6; opacity: 0; animation: sm-in 0.4s ease var(--d) forwards, sm-march 1.2s linear infinite; }
.sm-agent { fill: var(--accent); opacity: 0; transform-box: fill-box; transform-origin: center; animation: sm-pop 0.4s cubic-bezier(0.2, 0.8, 0.2, 1.4) 1.2s forwards; }
.sm-shop { fill: none; stroke: var(--fg); stroke-width: 2; opacity: 0; animation: sm-in 0.5s ease 1.7s forwards; }
.sm-tile { opacity: 0; transform-box: fill-box; transform-origin: center; animation: sm-pop 0.35s cubic-bezier(0.2, 0.8, 0.2, 1.3) var(--d) forwards; }
/* Each shop has a tint; its dot and its products share it. */
.sm-dot { opacity: 0; transform-box: fill-box; transform-origin: center; animation: sm-pop 0.35s ease var(--d) forwards; }
.sm-tint.is-a { fill: var(--accent); }
.sm-tint.is-b { fill: var(--subtitle); }
.sm-tint.is-c { fill: var(--muted); }
@keyframes sm-in { to { opacity: 1; } }
@keyframes sm-pop { from { opacity: 0; transform: scale(0.3); } to { opacity: 1; transform: none; } }
@keyframes sm-march { to { stroke-dashoffset: -10; } }
@media (prefers-reduced-motion: reduce) {
  .sm-api, .sm-brace, .sm-dot, .sm-flow, .sm-agent, .sm-shop, .sm-tile { animation: none; opacity: 1; }
}
</style>
