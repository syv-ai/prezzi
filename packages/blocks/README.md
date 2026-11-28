# @syv/slidev-blocks

Slidev addon: pre-built slide layouts for Syv decks. Used as a Slidev addon — declare
in deck headmatter:

```yaml
addons:
  - '@syv/slidev-blocks'
```

All content layouts use `<SlideFrame>` from `slidev-theme-syv` for the universal slide
chrome (title at top, content centered, footer at bottom). The block CSS ships
globally, so a `frame-shell` slide written as inline HTML with a block's classes renders
like the block; that is how new slides use blocks, since the visual editor can edit it.
The catalogue, with the HTML for each block, is
`.agents/skills/prezzi-dev/references/blocks/README.md`.

## Shipped layouts

### agenda

- `agenda` — one layout, three modes via the per-item `marker`: type a time (`09:30`)
  for a schedule, set `numbered: true` for auto `01/02/03` numerals, or omit the marker
  for a plain list (markerless rows collapse full-width). Markers render tabular-accent
  in the left column.

All agenda variants accept an optional `columns: 1 | 2` frontmatter field for one- or
two-column layouts.

### cover family

- `cover-classic` — opening slide with title block left and Syv logo right.
- `cover-centered` — opening slide with chip + centered title + subtitle + brand mark
  at the bottom.

### section family

- `section-letter` — chapter break with a single letter or supplied marker.
- `section-numbered` — chapter break with a numeric `index` auto-zero-padded to two
  digits.

### exercise

- `exercise` — a hands-on workshop task: numbered steps left, optional "what to watch for" rail right, chip beside the eyebrow. Deliberately has no timebox field — timings drift between runs; keep them on the agenda slide or say them out loud.

### stat family

- `stat-grid` — 1-8 stats; 1-4 in a single row, 5-8 wrap onto two balanced rows with
  partial rows centered; numeral size adapts to row width. A single stat renders as the
  centered hero composition.
- `stat-prose` — one big stat left, prose paragraph right.

### question

- `question` — a single big question with an optional hint, for workshop prompts and
  section anchors.

### pull-quote

- `pull-quote` — big quote with attribution bar, speaker name, and muted role.

### case-card

- `case-card` — case study slide: eyebrow above title, prose left, check-mark outcomes
  right.

### compare

- `compare` — 2/3/4 columns side-by-side; supports per-column accent eyebrow.

### numbered-steps

- `numbered-steps` — ordered process list with auto-generated tabular numerals.

### image-full-bleed

- `image-full-bleed` — full-bleed image with optional solid caption bar (background
  and text color configurable per slide).

### quadrant-2x2

- `quadrant-2x2` — interactive 2×2 decision frame; click cells to switch the focused
  panel.

### customer-logos

- `customer-logos` — interactive logo grid; click cells to switch the focused project
  panel. Each cell's `logo` is an image path in the deck's own `public/`.

### plots

- `bar-chart` — raw-value bars; `variant: vertical` (default), `horizontal`, or `grouped`.
- `scatter-plot` — labeled x/y observations with required explicit axis bounds.
- `probability-bars` — probability distributions accepting proportions totaling 1 or percentage points totaling 100; validates totals and uses a fixed 0–100% axis.
- `dot-and-whisker` — estimates and low/high intervals; requires explicit bounds and an uncertainty definition.

All plot blocks use shared SVG rendering, semantic theme tokens, axis ticks, and visible validation messages. See `.agents/skills/prezzi-dev/references/blocks/plots.md` for frontmatter examples and usage constraints.

### miro-board

- `miro-board` — embeds a public Miro board as a live iframe (architecture diagrams etc.). Accepts a board URL or bare ID.

## Editable form: the same blocks as inline HTML

The visual editor edits elements on the `default` and cover layouts only, so a
deck that is edited in the browser writes its content slides as inline HTML
instead of block frontmatter. The compositions are the same: every block's
classes ship globally from `styles/index.css`, and the theme provides the
SlideFrame skeleton under the name `frame-shell`.

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow">Runden</div>
    <h1 class="frame-title-text">Dagens program</h1>
    <div class="frame-subtitle">Tre blokke før frokost.</div>
  </div>
  <div class="frame-content">
    <div class="agenda-list" style="--cols: 1; --row-pad: 1rem">
      <div class="agenda-row">
        <div class="agenda-marker">01</div>
        <div>
          <div class="row-title">Problemet</div>
          <div class="body-muted mt-2">Abonnenter oversvømmes af dokumenter.</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

Keep the markup to one HTML block per slide (no blank lines inside the shell)
so the editor can map every element back to its source. Mirror each block's
template for the inner markup: `compare-grid[data-count]`, `stat-grid[data-cols]`
with `stat-grid-num`, optional `stat-grid-label` and `stat-grid-cap`,
`section-letter-content`, `question-content` (add `is-centered` to centre),
`pull-quote-content`, `numbered-steps-list`, `exercise-body` with `exercise-steps`
and `exercise-notes`. A full-bleed image is `<img class="bleed-img" src="/x.png">`
alone on the slide; the footer hides as on the layout.

Layout standards both forms share: the content pane ends above the footer,
content centres vertically under the title, lists are not pinned to the top,
and stacked blocks keep a row gap.
