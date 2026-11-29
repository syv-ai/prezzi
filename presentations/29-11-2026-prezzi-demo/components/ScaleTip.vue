<script setup lang="ts">
// The vendor relationship as a balance, drawn as a seesaw. It starts level.
// The vendor's knowledge drops onto the left one weight at a time (what to
// build, how, and whether it is good) and the beam tips its way. Then one
// weight lands on the customer's side, Agents, on the click, and the beam comes back level. The tilt and the
// levelling are two nested rotations about the pivot, so the click can undo
// the entry tilt with a transition.
const props = defineProps<{ step: number }>()
const BY = 270
const left = ['What to build', 'How', 'Whether it is good']
const w = (t: string) => Math.round(t.length * 10.6 + 44)
</script>

<template>
  <svg viewBox="0 0 1120 440" class="st" aria-hidden="true">
    <g class="st-beam">
    <g class="st-level" :class="{ 'is-on': props.step >= 1 }">
      <line x1="60" :y1="BY" x2="1060" :y2="BY" class="st-bar st-in" style="--d: 0.2s" />
      <g v-for="(t, i) in left" :key="t" class="st-drop" :style="{ '--d': `${0.8 + i * 0.8}s` }">
        <rect :x="260 - w(t) / 2" :y="BY - 46 - i * 54" :width="w(t)" height="42" rx="21" class="st-w" />
        <text x="260" :y="BY - 19 - i * 54" class="st-t">{{ t }}</text>
      </g>
      <g v-if="props.step >= 1" class="st-drop" style="--d: 0s">
        <rect :x="860 - w('Agents') / 2" :y="BY - 46" :width="w('Agents')" height="42" rx="21" class="st-w is-agent" />
        <text x="860" :y="BY - 19" class="st-t is-agent">Agents</text>
      </g>
    </g>
    </g>
    <path :d="`M560,${BY + 2} L522,${BY + 76} H598 Z`" class="st-pivot st-in" style="--d: 0.1s" />
    <text x="60" y="404" class="st-end st-in" style="--d: 0.5s">The vendor</text>
    <text x="1060" y="404" class="st-end is-right st-in" style="--d: 0.5s">The customer</text>
  </svg>
</template>

<style scoped>
.st { width: 100%; height: 100%; overflow: visible; font-family: var(--font-body); }
/* Level, then down to the left as the vendor's weights land. */
.st-beam { transform-origin: 560px 270px; transform-box: view-box; animation: st-tilt 3.6s cubic-bezier(0.45, 0, 0.2, 1) 0.4s both; }
.st-level { transform-origin: 560px 270px; transform-box: view-box; transition: transform 1.2s cubic-bezier(0.45, 0, 0.2, 1) 0.4s; }
.st-level.is-on { transform: rotate(6deg); }
.st-bar { stroke: var(--fg); stroke-width: 3; stroke-linecap: round; }
.st-pivot { fill: var(--surface-strong); }
.st-w { fill: var(--surface); }
.st-w.is-agent { fill: var(--accent); }
.st-t { font-size: 19px; fill: var(--fg); text-anchor: middle; }
.st-t.is-agent { fill: var(--bg); font-weight: 600; }
.st-end { font-family: var(--font-display); font-size: 27px; fill: var(--fg); }
.st-end.is-right { text-anchor: end; }
.st-in { animation: st-fade 0.5s ease var(--d) both; }
.st-drop { animation: st-drop 0.6s cubic-bezier(0.3, 1.3, 0.5, 1) var(--d) both; }
@keyframes st-tilt { 0%, 14% { transform: rotate(0deg); } 36% { transform: rotate(-2deg); } 58% { transform: rotate(-4deg); } 80%, 100% { transform: rotate(-6deg); } }
@keyframes st-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes st-drop { from { opacity: 0; transform: translateY(-40px); } to { opacity: 1; transform: none; } }
@media (prefers-reduced-motion: reduce) { .st-beam, .st-in, .st-drop { animation: none; } .st-level { transition: none; } }
</style>
