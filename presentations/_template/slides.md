---
theme: syv
themeConfig:
  preset: __TEMPLATE_PRESET__
addons:
  - '@syv/slidev-blocks'
title: __TEMPLATE_TITLE__
author: nicolai@syv.ai
colorSchema: __TEMPLATE_COLORSCHEMA__
fonts:
  sans: Raleway
  serif: Fraunces
  mono: JetBrains Mono
  provider: google
  fallbacks: false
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
subtitle: __TEMPLATE_SUBTITLE__
---

---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Dagens program</h1>
  </div>
  <div class="frame-content">
    <div class="agenda-list" style="--cols: 1; --row-pad: 1.55rem">
      <div class="agenda-row">
        <div class="agenda-marker">01</div>
        <div>
          <div class="row-title">Hvem er vi og hvad gør vi i dag</div>
          <div class="body-muted mt-2">10 minutter med formål og rammer.</div>
        </div>
      </div>
      <div class="agenda-row">
        <div class="agenda-marker">02</div>
        <div>
          <div class="row-title">Det vi vil dykke ned i</div>
          <div class="body-muted mt-2">Tre konkrete spor med plads til spørgsmål undervejs.</div>
        </div>
      </div>
      <div class="agenda-row">
        <div class="agenda-marker">03</div>
        <div>
          <div class="row-title">Næste skridt og opsamling</div>
          <div class="body-muted mt-2">5 minutter med konkrete take-aways.</div>
        </div>
      </div>
    </div>
  </div>
</div>

---

<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">First content slide</h1>
    <div class="frame-subtitle">Replace me. Snippets for every block: .agents/skills/syv-presentations/references/blocks/html-form.md</div>
  </div>
  <div class="frame-content">
    <div class="body-prose">Slides are written as HTML on the default layout so they can be edited in the browser.</div>
  </div>
</div>

---
layout: end
message: Tak.
---
