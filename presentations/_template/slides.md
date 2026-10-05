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
layout: agenda
numbered: true
title: Dagens program
items:
  - title: Hvem er vi og hvad gør vi i dag
    body: 10 minutter med formål og rammer.
  - title: Det vi vil dykke ned i
    body: Tre konkrete spor med plads til spørgsmål undervejs.
  - title: Næste skridt og opsamling
    body: 5 minutter med konkrete take-aways.
---

---
layout: default
---

<div class="slide-shell">
  <h1 class="deck-title">First content slide</h1>
  <p>Replace me.</p>
</div>

---
layout: end
message: Tak.
---
