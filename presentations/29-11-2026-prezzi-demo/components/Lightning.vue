<script setup lang="ts">
// A lightning bolt that strikes on entry: the outline draws itself fast, the
// fill flashes in, and a soft glow flickers once and settles.
</script>

<template>
  <svg viewBox="0 0 200 320" class="bolt" aria-hidden="true">
    <defs>
      <filter id="bolt-glow" x="-50%" y="-50%" width="200%" height="200%">
        <feGaussianBlur stdDeviation="9" />
      </filter>
    </defs>
    <path class="bolt-glow" d="M122 8 L36 178 L96 178 L70 312 L168 128 L106 128 L140 8 Z" filter="url(#bolt-glow)" />
    <path class="bolt-fill" d="M122 8 L36 178 L96 178 L70 312 L168 128 L106 128 L140 8 Z" />
    <path class="bolt-line" d="M122 8 L36 178 L96 178 L70 312 L168 128 L106 128 L140 8 Z" pathLength="1" />
  </svg>
</template>

<style scoped>
.bolt { width: 100%; height: 100%; max-height: 22rem; overflow: visible; }
.bolt-line {
  fill: none; stroke: var(--accent); stroke-width: 3; stroke-linejoin: round;
  stroke-dasharray: 1; stroke-dashoffset: 1; animation: bolt-draw 0.55s cubic-bezier(0.6, 0, 0.3, 1) 0.6s forwards;
}
.bolt-fill { fill: var(--accent); opacity: 0; animation: bolt-flash 1.4s ease 1.1s forwards; }
.bolt-glow { fill: var(--accent); opacity: 0; animation: bolt-glow 2.2s ease 1.1s forwards; }
@keyframes bolt-draw { to { stroke-dashoffset: 0; } }
@keyframes bolt-flash { 0% { opacity: 0; } 8% { opacity: 1; } 16% { opacity: 0.2; } 24% { opacity: 1; } 100% { opacity: 0.92; } }
@keyframes bolt-glow { 0% { opacity: 0; } 10% { opacity: 0.9; } 20% { opacity: 0.1; } 30% { opacity: 0.8; } 100% { opacity: 0.35; } }
@media (prefers-reduced-motion: reduce) {
  .bolt-line { animation: none; stroke-dashoffset: 0; }
  .bolt-fill { animation: none; opacity: 0.92; }
  .bolt-glow { animation: none; opacity: 0.35; }
}
</style>
