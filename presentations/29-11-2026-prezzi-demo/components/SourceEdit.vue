<script setup lang="ts">
// What the editor does, in one take: a word on a small slide is selected and
// retyped, and the same line changes in slides.md beside it, as a diff, then the
// save ticks on. An illustration, so its words live here; plays on each visit.
</script>

<template>
  <div class="se" aria-label="Retyping a word on a slide changes the same line in slides.md" role="img">
    <div class="se-slide">
      <div class="se-slide-title">Launch review</div>
      <div class="se-slide-line">Ships on <span class="se-word"><span class="se-old">Friday</span><span class="se-new">Monday</span></span></div>
    </div>
    <div class="se-file">
      <div class="se-bar"><span>slides.md</span><span class="se-saved">✓ Saved</span></div>
      <div class="se-code">
        <div class="se-l"><i>1</i><span class="se-dim">---</span></div>
        <div class="se-l"><i>2</i><span><b>title</b>: Launch review</span></div>
        <div class="se-l"><i>3</i><span class="se-dim">---</span></div>
        <div class="se-l"><i>4</i><span>&lt;<b>h1</b>&gt;Launch review&lt;/<b>h1</b>&gt;</span></div>
        <div class="se-l se-del"><i>5</i><span>&lt;<b>p</b>&gt;Ships on Friday&lt;/<b>p</b>&gt;</span></div>
        <div class="se-l se-add"><i></i><span>&lt;<b>p</b>&gt;Ships on Monday&lt;/<b>p</b>&gt;</span></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.se { width: 100%; max-width: 46rem; display: grid; grid-template-columns: 1fr 1.25fr; gap: 1.2rem; align-items: stretch; text-align: left; }
.se-slide {
  padding: 1.2rem 1.4rem; border-radius: 10px; background: var(--surface, rgba(255, 255, 255, 0.05));
  display: flex; flex-direction: column; justify-content: center; gap: 0.6rem;
  animation: se-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.2s both;
}
.se-slide-title { font-family: var(--font-display); font-weight: 300; font-size: 1.5rem; color: var(--fg); }
.se-slide-line { font-size: 1rem; color: var(--subtitle); }
/* The word: outlined as the editor selects it, the old one struck and gone, the new one typed. */
.se-word { position: relative; display: inline-grid; padding: 0 0.15rem; border-radius: 3px; animation: se-select 1.6s ease 1s both; }
.se-old, .se-new { grid-area: 1 / 1; white-space: nowrap; }
.se-old { animation: se-out 0.35s ease 1.7s both; }
.se-new { color: var(--accent); clip-path: inset(0 100% 0 0); animation: se-type 0.5s steps(6, end) 2s forwards; }
.se-file { border-radius: 10px; border: 1px solid var(--rule); overflow: hidden; animation: se-rise 0.6s cubic-bezier(0.2, 0.8, 0.2, 1) 0.45s both; }
.se-bar { display: flex; justify-content: space-between; padding: 0.55rem 0.9rem; border-bottom: 1px solid var(--rule); font-family: var(--font-mono); font-size: 0.75rem; color: var(--fg); background: var(--surface, rgba(255, 255, 255, 0.04)); }
.se-saved { color: var(--accent); opacity: 0; animation: se-fade 0.4s ease 3.1s forwards; }
.se-code { padding: 0.6rem 0; font-family: var(--font-mono); font-size: 0.78rem; line-height: 1.7; color: var(--subtitle); }
.se-l { display: flex; gap: 0.9rem; padding: 0 0.9rem; }
.se-l i { width: 1rem; text-align: right; font-style: normal; color: var(--muted); }
.se-l b { font-weight: 400; color: var(--accent); }
.se-dim { color: var(--muted); }
.se-del { animation: se-del 0.4s ease 2.6s both; }
.se-add { background: rgba(63, 185, 80, 0.16); max-height: 0; opacity: 0; animation: se-add 0.45s ease 2.7s forwards; }
@keyframes se-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
@keyframes se-fade { to { opacity: 1; } }
@keyframes se-select { 0% { box-shadow: 0 0 0 0 transparent; } 15%, 80% { box-shadow: 0 0 0 2px var(--accent); } 100% { box-shadow: 0 0 0 0 transparent; } }
@keyframes se-out { to { opacity: 0; } }
@keyframes se-type { to { clip-path: inset(0 0 0 0); } }
@keyframes se-del { to { background: rgba(248, 81, 73, 0.16); } }
@keyframes se-add { to { max-height: 2rem; opacity: 1; } }
@media (prefers-reduced-motion: reduce) {
  .se *, .se { animation-duration: 0s !important; animation-delay: 0s !important; }
}
</style>
<style>
html.print .se, html.print .se * { animation-duration: 0s !important; animation-delay: 0s !important; }
</style>
