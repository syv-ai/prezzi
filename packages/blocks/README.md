# @syv/slidev-blocks

Slidev addon: pre-built slide layouts for Syv decks. Used as a Slidev addon — declare
in deck headmatter:

```yaml
addons:
  - '@syv/slidev-blocks'
```

All content layouts use `<SlideFrame>` from `slidev-theme-syv` for the universal slide
chrome (title at top, content centered, footer at bottom). Documentation for individual
blocks lives in the `syv-presentations` skill at
`.agents/skills/syv-presentations/references/blocks/`.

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
  panel.

### plots

- `bar-chart` — raw-value bars; `variant: vertical` (default), `horizontal`, or `grouped`.
- `scatter-plot` — labeled x/y observations with required explicit axis bounds.
- `probability-bars` — probability distributions accepting proportions totaling 1 or percentage points totaling 100; validates totals and uses a fixed 0–100% axis.
- `dot-and-whisker` — estimates and low/high intervals; requires explicit bounds and an uncertainty definition.

All plot blocks use shared SVG rendering, semantic theme tokens, axis ticks, and visible validation messages. See `.agents/skills/syv-presentations/references/blocks/plots.md` for frontmatter examples and usage constraints.

### miro-board

- `miro-board` — embeds a public Miro board as a live iframe (architecture diagrams etc.). Accepts a board URL or bare ID.
