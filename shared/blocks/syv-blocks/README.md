# @syv/slidev-blocks

Slidev addon: pre-built slide layouts for Syv decks. Used as a Slidev addon — declare in deck headmatter:

```yaml
addons:
  - '@syv/slidev-blocks'
```

All content layouts use `<SlideFrame>` from `slidev-theme-syv` for the universal slide chrome (title at top, content centered, footer at bottom). Documentation for individual blocks lives in the `syv-presentations` skill at `.claude/skills/syv-presentations/references/blocks/`.

## Shipped layouts

### agenda family

- `agenda-rows` — agenda with accent-bullet rows, no leading numerals.
- `agenda-numbered` — agenda with large tabular-accent index numerals (01/02/03).
- `agenda-time` — agenda with `HH:MM` time markers in the left column.

All agenda variants accept an optional `columns: 1 | 2` frontmatter field for one- or two-column layouts.

### cover family

- `cover-classic` — opening slide with title block left and Syv logo right.
- `cover-centered` — opening slide with chip + centered title + subtitle + brand mark at the bottom.

### section family

- `section-letter` — chapter break with a single letter or supplied marker.
- `section-numbered` — chapter break with a numeric `index` auto-zero-padded to two digits.

### stat family

- `stat-hero` — one large stat with a caption below, centered.
- `stat-grid` — 2/3/4 stats in a row; numeral size adapts to count.
- `stat-prose` — one big stat left, prose paragraph right.

### question

- `question` — a single big question with an optional hint, for workshop prompts and section anchors.

### pull-quote

- `pull-quote` — big quote with attribution bar, speaker name, and muted role.

### case-card

- `case-card` — case study slide: eyebrow above title, prose left, check-mark outcomes right.

### compare

- `compare` — 2/3/4 columns side-by-side; supports per-column accent eyebrow.

### numbered-steps

- `numbered-steps` — ordered process list with auto-generated tabular numerals.

### image-full-bleed

- `image-full-bleed` — full-bleed image with optional solid caption bar (background and text color configurable per slide).

### quadrant-2x2

- `quadrant-2x2` — interactive 2×2 decision frame; click cells to switch the focused panel.

### customer-logos

- `customer-logos` — interactive logo grid; click cells to switch the focused project panel.

### miro-board

- `miro-board` — embeds a public Miro board as a live iframe (architecture diagrams etc.). Accepts a board URL or bare ID.
