# Blocks as inline HTML (the editable form)

Audience elements (polls, word clouds, Q&A, quizzes) are in `../audience.md`.

Slides are written as HTML on the `default` layout. That is the only form the
visual editor can edit, and it is the default for every new deck. The block
layouts in `@syv/slidev-blocks` are the reference for what each composition
looks like; their CSS classes are global (`packages/blocks/styles/index.css`),
so the HTML below renders identically to the block.

Copy a snippet, replace the text, keep the structure.

## Rules the editor depends on

- One HTML block per slide: no blank line inside the shell. Markdown-it ends
  an HTML block at a blank line, and anything after it becomes markdown the
  editor cannot map back to source.
- No `layout:` in the slide's frontmatter (the deck's `defaults.layout` is
  `default`). Frontmatter may still carry `source:` for the footer line and
  `title:` for the slide list.
- Text that should be editable sits alone in its element: `<div class="row-title">Problemet</div>`,
  not mixed with child tags.
- Speaker notes stay as an HTML comment after the shell, separated by a blank line.
- Components (`<SemanticMap />`) and `<img>` are fine inside the shell; they are
  movable. Text a component renders itself is locked in the editor; text passed
  to it as slot content written here is editable.
- Count-up numbers are plain elements with `v-countup`:
  `<div class="stat-grid-num" v-countup>6.214</div>`.

## The skeleton

Every content slide uses the SlideFrame skeleton. Omit `frame-title` on
slides without a heading (section cards, pull quotes, questions).

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow">Eyebrow</div>
    <h1 class="frame-title-text">Title</h1>
    <div class="frame-subtitle">Subtitle.</div>
  </div>
  <div class="frame-content">
    …block content…
  </div>
</div>
```

The content pane centres its content vertically, ends above the footer, and
keeps a `2.5rem` gap between stacked children.

## agenda

Three modes by marker: a time you type, `01`/`02` you type for a sequence, or
no marker (add `no-marker` to the row). `--cols` is 1 for up to five rows, 2
for up to ten, 3 beyond. `--row-pad` by rows per column: 1 or 2 → `2rem`,
3 → `1.55rem`, 4 → `1rem`, 5 or more → `0.6rem`.

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Dagens program</h1>
  </div>
  <div class="frame-content">
    <div class="agenda-list" style="--cols: 1; --row-pad: 1rem">
      <div class="agenda-row">
        <div class="agenda-marker">09:00</div>
        <div>
          <div class="row-title">Velkomst</div>
          <div class="body-muted mt-2">Hvem er vi, hvad vil vi nå.</div>
        </div>
      </div>
      <div class="agenda-row">
        <div class="agenda-marker">09:30</div>
        <div>
          <div class="row-title">Øvelse 1</div>
        </div>
      </div>
      <div class="agenda-row no-marker">
        <div>
          <div class="row-title">Frokost</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

## compare

Two to four columns. Every column after the first gets `has-rule`. Add
`accent` to an eyebrow to highlight that column.

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Én beskrivelse, fire læsere.</h1>
    <div class="frame-subtitle">Agenten er kun én af læserne.</div>
  </div>
  <div class="frame-content">
    <div class="compare-grid" data-count="3">
      <div class="compare-col">
        <div class="eyebrow compare-eb">Drift</div>
        <h3 class="compare-title">Hvad gør den for kunden?</h3>
        <div class="compare-body">Den, der tager sagen, skal kunne se, hvad ændringen betød.</div>
      </div>
      <div class="compare-col has-rule">
        <div class="eyebrow compare-eb">Udvikling</div>
        <h3 class="compare-title">Hvad betyder færdig?</h3>
        <div class="compare-body">Acceptkriterier, der kan tjekkes.</div>
      </div>
      <div class="compare-col has-rule">
        <div class="eyebrow compare-eb accent">Agenten</div>
        <h3 class="compare-title">Hvad må den aldrig gøre?</h3>
        <div class="compare-body">Kanterne, skrevet så de kan blive til et tjek.</div>
      </div>
    </div>
  </div>
</div>
```

## stat-grid

`data-cols` is the number of stats for one to four; use `3` for five or six
stats and `4` for seven or eight, and they wrap to two rows. One stat is the
hero composition. The `stat-grid-label` line is optional.

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Succeskriterier</h1>
    <div class="frame-subtitle">Målt på annoterede testdata.</div>
  </div>
  <div class="frame-content">
    <div class="stat-grid" data-cols="2">
      <div class="stat-grid-cell">
        <div class="stat-grid-num">&gt; 80 %</div>
        <div class="stat-grid-label">Precision</div>
        <div class="stat-grid-cap">Andelen af viste dokumenter, der er relevante.</div>
      </div>
      <div class="stat-grid-cell">
        <div class="stat-grid-num">&gt; 70 %</div>
        <div class="stat-grid-label">Recall</div>
        <div class="stat-grid-cap">Andelen af relevante dokumenter, der bliver fundet.</div>
      </div>
    </div>
  </div>
</div>
```

## stat-prose

One figure on the left, prose on the right. Leave the prose cell out for a
figure alone.

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Ønsket</h1>
  </div>
  <div class="frame-content">
    <div class="stat-prose-grid">
      <div class="stat-prose-stat">
        <div class="stat-prose-num">70.000+</div>
        <div class="stat-prose-cap">Dokumenter om året.</div>
      </div>
      <div class="body-prose">Abonnementet afgør, hvilke af dem man hører om.</div>
    </div>
  </div>
</div>
```

## section-letter and section-numbered

A chapter break. Write the marker yourself (`A`, or `02`). The subtitle line
is optional. Swap `letter` for `numbered` in every class for the numbered one.

```html
<div class="frame-shell">
  <div class="frame-content">
    <div class="section-letter-content">
      <div class="section-letter-marker">A</div>
      <h1 class="section-letter-title">Tid og flaskehalse.</h1>
      <div class="section-letter-sub">Et 10x-værktøj i et 1x-økosystem.</div>
    </div>
  </div>
</div>
```

## question

The eyebrow is optional, as is the hint. Add `is-centered` to centre the
question on the slide.

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow">Runden</div>
  </div>
  <div class="frame-content">
    <div class="question-content">
      <h2 class="question-text">Hvilken opgave løste du i hånden, som du undrer dig over stadig er manuel?</h2>
      <div class="question-hint">Ingen diskussion endnu, bare indsamling.</div>
    </div>
  </div>
</div>
```

## pull-quote

```html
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
```

## numbered-steps

Like agenda, with a plain numeral. `--cols` is 1 for up to six steps, 2 for
up to twelve. `--row-pad` follows the agenda table.

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Helpdesk-agenten, skitseret sammen.</h1>
  </div>
  <div class="frame-content">
    <div class="numbered-steps-list" style="--cols: 1; --row-pad: 1rem">
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">1</div>
        <div>
          <div class="numbered-steps-title">Trigger</div>
          <div class="numbered-steps-desc">Sagen oprettes i Jira, eller et job fejler.</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">2</div>
        <div>
          <div class="numbered-steps-title">Kontekst</div>
          <div class="numbered-steps-desc">Runbooken, logs og lignende sager.</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

## exercise

A label chip and an eyebrow share the eyebrow line. The notes rail is
optional; drop `has-notes` and the rail for steps alone.

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow"><span class="chip is-accent exercise-chip">Øvelse 1</span><span>Flaskehalse</span></div>
    <h1 class="frame-title-text">Følg én opgave fra idé til produktion.</h1>
    <div class="frame-subtitle">30 minutter i teams.</div>
  </div>
  <div class="frame-content">
    <div class="exercise-body has-notes">
      <ol class="exercise-steps">
        <li class="exercise-step">
          <div class="exercise-num">1</div>
          <div>
            <div class="exercise-step-title">Vælg en rigtig opgave</div>
            <div class="exercise-step-body">Én, I kender detaljerne i.</div>
          </div>
        </li>
        <li class="exercise-step">
          <div class="exercise-num">2</div>
          <div>
            <div class="exercise-step-title">Tegn vejen fra idé til produktion</div>
            <div class="exercise-step-body">Hvert led er en kasse.</div>
          </div>
        </li>
      </ol>
      <div class="exercise-notes rule-left">
        <div class="eyebrow exercise-notes-title">Læg mærke til</div>
        <div class="exercise-note">
          <div class="exercise-note-title">Køer, ikke folk</div>
          <div class="exercise-note-body">Flaskehalsen er sjældent en person.</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

## Full-bleed image

The image alone on the slide; the footer hides. Put `title:` in the
frontmatter so the slide has a name in the slide list.

```html
<img class="bleed-img" src="/early-car-in-ny.png" alt="Bilen i New York" />
```

## Blocks with no HTML form yet

`case-card`, `customer-logos`, `quadrant-2x2`, `miro-board` and the plot
layouts are still used through `layout:` frontmatter. They are not editable
in the browser. When one of them is needed in an editable deck, port its
template the same way as the blocks above and add it here.
