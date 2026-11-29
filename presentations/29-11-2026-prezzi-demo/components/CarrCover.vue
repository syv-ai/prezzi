<script setup lang="ts">
// Nicholas Carr's "IT Doesn't Matter" (Harvard Business Review, May 2003) as a
// cover, alone in the middle. With `split` (on a click) it slides left, and
// the "AI Doesn't Matter" card slides out from behind it to fill the right side.
// The text on each card is written in the slide (slots `it` and `ai`), so it can
// be edited there: a .cc-mast, a .cc-title and a .cc-by.
const props = defineProps<{ split?: boolean }>()
</script>

<template>
  <div class="cc" :class="{ 'is-split': props.split }">
    <div class="cc-card is-ai"><slot name="ai" /></div>
    <div class="cc-card is-it"><slot name="it" /></div>
  </div>
</template>

<style scoped>
/* Both cards sit in the same grid cell, so they start on top of each other.
   The surface tint is laid over the solid background, so the cards are opaque
   and the one behind does not show through while they overlap. */
.cc { display: grid; place-items: center; width: 100%; }
.cc-card { grid-area: 1 / 1; width: 22rem; aspect-ratio: 3 / 4; padding: 2.2rem 2rem; border-radius: 6px; background: linear-gradient(var(--surface), var(--surface)), var(--bg); box-shadow: 0 20px 40px rgba(0, 0, 0, 0.35); display: flex; flex-direction: column; justify-content: space-between; }
.cc-card.is-it { z-index: 1; animation: cc-in 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s both; }
.cc-card.is-ai { opacity: 0; }
.is-split .cc-card.is-it { animation: cc-in 0.8s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s both, cc-left 1.8s cubic-bezier(0.65, 0, 0.25, 1) forwards; }
.is-split .cc-card.is-ai { animation: cc-right 1.8s cubic-bezier(0.65, 0, 0.25, 1) both; }
:slotted(.cc-mast) { white-space: nowrap; font-family: var(--font-mono); font-size: 0.68rem; letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); border-bottom: 1px solid var(--rule); padding-bottom: 0.8rem; }
:slotted(.cc-title) { font-family: var(--font-display); font-weight: 300; font-size: 3.6rem; line-height: 1.05; color: var(--fg); }
:slotted(.cc-title em) { font-style: normal; font-weight: 500; color: var(--accent); }
:slotted(.cc-by) { font-size: 1.05rem; color: var(--subtitle); }
@keyframes cc-in { from { opacity: 0; translate: 0 12px; rotate: -1deg; } to { opacity: 1; translate: 0 0; rotate: -1deg; } }
@keyframes cc-left { from { translate: 0 0; rotate: -1deg; } to { translate: -64% 0; rotate: -2deg; } }
@keyframes cc-right { from { opacity: 0; translate: 0 0; rotate: -1deg; } 15% { opacity: 1; } to { opacity: 1; translate: 64% 0; rotate: 1.5deg; } }
@media (prefers-reduced-motion: reduce) {
  .cc-card.is-it, .is-split .cc-card.is-it, .is-split .cc-card.is-ai { animation: none; }
  .is-split .cc-card.is-it { translate: -64% 0; rotate: -2deg; }
  .is-split .cc-card.is-ai { opacity: 1; translate: 64% 0; rotate: 1.5deg; }
}
</style>
