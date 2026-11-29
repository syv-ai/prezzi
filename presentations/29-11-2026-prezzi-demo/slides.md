---
theme: syv
themeConfig:
  preset: night
  logo:
    paper: /prezzi-wordmark-light.svg
    night: /prezzi-wordmark-dark.svg
addons:
  - '@syv/slidev-blocks'
title: prezzi
audience: true
colorSchema: dark
fonts:
  sans: Raleway
  serif: Fraunces
  mono: JetBrains Mono
  provider: google
  weights: '300,400,500,600,700'
highlighter: shiki
transition: slide-left
aspectRatio: 16/9
canvasWidth: 1280
drawings:
  persist: false
defaults:
  layout: default
layout: cover
subtitle: Every edit is saved to slides.md.
---

<div>Slides you edit in the browser.</div>

---
title: Agenda
---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">What this deck shows</h1>
  </div>
  <div class="frame-content">
    <div class="agenda-list" style="--cols: 1; --row-pad: 1.55rem">
      <div class="agenda-row">
        <div class="agenda-marker">01</div>
        <div>
          <div class="row-title">The blocks</div>
          <div class="body-muted mt-2">Every composition the theme ships, as HTML you can copy.</div>
        </div>
      </div>
      <div class="agenda-row">
        <div class="agenda-marker">02</div>
        <div>
          <div class="row-title">The editor</div>
          <div class="body-muted mt-2">Click to select, double-click to edit, and the change is saved to slides.md.</div>
        </div>
      </div>
      <div class="agenda-row">
        <div class="agenda-marker">03</div>
        <div>
          <div class="row-title">Your own deck</div>
          <div class="body-muted mt-2">Scaffold one with prezzi new and start from here.</div>
        </div>
      </div>
    </div>
  </div>
</div>

<!--
Each slide below is one block. Open the visual editor and change any line.
-->

---
title: Section
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="section-numbered-content">
      <div class="section-numbered-marker">01</div>
      <h1 class="section-numbered-title">The blocks.</h1>
      <div class="section-numbered-sub">One HTML shape per composition.</div>
    </div>
  </div>
</div>

---
title: Stats
---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Numbers lead, sentences follow.</h1>
    <div class="frame-subtitle">Numbers count up when the slide opens.</div>
  </div>
  <div class="frame-content">
    <div class="stat-grid" data-cols="3">
      <div class="stat-grid-cell">
        <div class="stat-grid-num" v-countup>2</div>
        <div class="stat-grid-label">Presets</div>
        <div class="stat-grid-cap">Night and paper, switched live from the deck's frontmatter.</div>
      </div>
      <div class="stat-grid-cell">
        <div class="stat-grid-num" v-countup>21</div>
        <div class="stat-grid-label">Blocks</div>
        <div class="stat-grid-cap">Covers, agendas, stats, quotes, steps and more.</div>
      </div>
      <div class="stat-grid-cell">
        <div class="stat-grid-num">1</div>
        <div class="stat-grid-label">Source file</div>
        <div class="stat-grid-cap">Every word on a slide lives in slides.md.</div>
      </div>
    </div>
  </div>
</div>

---
title: Compare
---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">One deck, three readers.</h1>
    <div class="frame-subtitle">Each one needs a different thing from it.</div>
  </div>
  <div class="frame-content">
    <div class="compare-grid" data-count="3">
      <div class="compare-col">
        <div class="eyebrow compare-eb">The author</div>
        <h3 class="compare-title">Edit without a build step</h3>
        <div class="compare-body">Type on the slide; the dev server writes the change back.</div>
      </div>
      <div class="compare-col has-rule">
        <div class="eyebrow compare-eb">The audience</div>
        <h3 class="compare-title">Answer from a phone</h3>
        <div class="compare-body">Polls, word clouds and Q&amp;A run through a small relay.</div>
      </div>
      <div class="compare-col has-rule">
        <div class="eyebrow compare-eb accent">The agent</div>
        <h3 class="compare-title">Read the same HTML</h3>
        <div class="compare-body">Skills describe each block, so an agent writes slides the editor can open.</div>
      </div>
    </div>
  </div>
</div>

---
title: Stat and prose
---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">One figure, one point.</h1>
  </div>
  <div class="frame-content">
    <div class="stat-prose-grid">
      <div class="stat-prose-stat">
        <div class="stat-prose-num">1280 × 720</div>
        <div class="stat-prose-cap">The canvas every slide is drawn on.</div>
      </div>
      <div class="body-prose">Layouts are sized in rem against a fixed canvas, so a slide looks the same in the browser, in presenter view and in the PDF.</div>
    </div>
  </div>
</div>

---
title: Section
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="section-numbered-content">
      <div class="section-numbered-marker">02</div>
      <h1 class="section-numbered-title">The editor.</h1>
      <div class="section-numbered-sub">What you see is what is saved.</div>
    </div>
  </div>
</div>

---
title: Steps
---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Change a slide in four steps.</h1>
  </div>
  <div class="frame-content">
    <div class="numbered-steps-list" style="--cols: 1; --row-pad: 1rem">
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">1</div>
        <div>
          <div class="numbered-steps-title">Open</div>
          <div class="numbered-steps-desc">Run pnpm demo. Editing is on until you close the lock in the nav bar.</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">2</div>
        <div>
          <div class="numbered-steps-title">Select</div>
          <div class="numbered-steps-desc">Click an element to select it, then drag it into place.</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">3</div>
        <div>
          <div class="numbered-steps-title">Edit</div>
          <div class="numbered-steps-desc">Double-click text to type; bold, size and colour sit in the nav bar.</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">4</div>
        <div>
          <div class="numbered-steps-title">Done</div>
          <div class="numbered-steps-desc">The edit is already in slides.md. Commit it like any other file.</div>
        </div>
      </div>
    </div>
  </div>
</div>

---
title: Quote
---

<div class="frame-shell">
  <div class="frame-content">
    <div class="pull-quote-content">
      <div class="pull-quote-mark">&ldquo;</div>
      <div class="pull-quote-text">We can know more than we can tell.</div>
      <div class="pull-quote-attr-line">
        <span class="pull-quote-attr-bar"></span>
        <span class="pull-quote-attr-name">Michael Polanyi</span>
      </div>
      <div class="pull-quote-role">The Tacit Dimension, 1966</div>
    </div>
  </div>
</div>

---
title: Exercise
---

<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow"><span class="chip is-accent exercise-chip">Try it</span><span>Your first edit</span></div>
    <h1 class="frame-title-text">Make this slide yours.</h1>
    <div class="frame-subtitle">Five minutes in the visual editor.</div>
  </div>
  <div class="frame-content">
    <div class="exercise-body has-notes">
      <ol class="exercise-steps">
        <li class="exercise-step">
          <div class="exercise-num">1</div>
          <div>
            <div class="exercise-step-title">Rewrite the title</div>
            <div class="exercise-step-body">Double-click it and type.</div>
          </div>
        </li>
        <li class="exercise-step">
          <div class="exercise-num">2</div>
          <div>
            <div class="exercise-step-title">Add an image</div>
            <div class="exercise-step-body">Use the + menu in the nav bar.</div>
          </div>
        </li>
        <li class="exercise-step">
          <div class="exercise-num">3</div>
          <div>
            <div class="exercise-step-title">Check the diff</div>
            <div class="exercise-step-body">git diff shows exactly what changed.</div>
          </div>
        </li>
      </ol>
      <div class="exercise-notes rule-left">
        <div class="eyebrow exercise-notes-title">Notice</div>
        <div class="exercise-note">
          <div class="exercise-note-title">Locked text</div>
          <div class="exercise-note-body">Text that would not save is outlined, with a note on where it lives.</div>
        </div>
      </div>
    </div>
  </div>
</div>

---
title: Poll
---

<div class="frame-shell">
  <div class="frame-content">
    <AudiencePoll audience-id="pz7dk2">
      <h2>Which deck would you rebuild first?</h2>
      <ul>
        <li>A team update</li>
        <li>A lecture</li>
        <li>A conference talk</li>
      </ul>
    </AudiencePoll>
  </div>
</div>

<!--
Phones join with the code beside the poll. Go live once the room has joined.
-->

---
layout: end
message: Thanks.
---
