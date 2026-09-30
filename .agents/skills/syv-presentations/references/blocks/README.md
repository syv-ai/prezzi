# Blocks catalogue

Pre-built Slidev layouts shipped by `@syv/slidev-blocks`. Use these in any deck that declares the addon:

```yaml
addons:
  - '@syv/slidev-blocks'
```

All content layouts use `<SlideFrame>` from the theme for the universal slide chrome (title at top, content centered vertically, footer with logo + page number + optional source). Block authors fill the slots; they do not manage alignment manually.

Universal frontmatter fields available on every content block:

- `title?` — sits at the top of the body (only for layouts that pass it through to SlideFrame; agenda/stat/compare/case-card do, section / pull-quote / question / quadrant render their own headlines in the content slot or have no title)
- `subtitle?` — directly under the title
- `eyebrow?` — accent micro-label above the title
- `source?` — rendered in the footer next to the page number

Per-block schemas extend this set with their own fields.

## Content bounds

Every block validates its frontmatter at render time — array counts (e.g. 2-4 `columns`) **and text lengths**. Exceeding a bound replaces the slide with a visible block-validation error banner (also `console.error`ed), so overruns can't ship silently. Text limits count visible characters: HTML tags (accent spans), soft hyphens, and entities are free.

Shared bounds for the SlideFrame pass-through fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80. Blocks that render their own headline use the same numbers where they apply (sections and covers are tighter — see each block's "Text limits" section).

## Families

- **agenda** (`agenda/index.md`) — one layout, three modes (schedule / numbered / plain) via the per-item marker and `numbered`.
- **cover** (`cover/index.md`) — opening slide. Variants: `cover-classic`, `cover-centered`.
- **section** (`section/index.md`) — chapter break. Variants: `section-letter`, `section-numbered`.
- **stat** (`stat/index.md`) — slides centered on a figure. Variants: `stat-grid` (1-8 stats; 1-4 in one row, 5-8 wrap to two rows; a single stat is the hero composition), `stat-prose`.
- **question** (`question.md`) — single big question for workshop prompts.
- **pull-quote** (`pull-quote.md`) — big quote with attribution.
- **case-card** (`case-card.md`) — customer case study with prose + outcomes.
- **compare** (`compare.md`) — 2/3/4 concepts side-by-side.
- **numbered-steps** (`numbered-steps.md`) — ordered process list.
- **image-full-bleed** (`image-full-bleed.md`) — full-bleed image + optional caption bar.
- **quadrant-2x2** (`quadrant-2x2.md`) — interactive 2×2 decision frame.
- **customer-logos** (`customer-logos.md`) — interactive logo grid.
- **plots** (`plots.md`) — four raw-data chart layouts: bar variants, scatter, probability bars, and dot-and-whisker.
- **miro-board** (`miro-board.md`) — embed a public Miro board as a live iframe (architecture diagrams).

Each family with multiple variants has an `index.md` comparing them and a per-variant page; single-block families have a flat page in this directory.

## Interactive blocks

`quadrant-2x2` and `customer-logos` hold state in a Vue `ref` inside the layout file (initialized from frontmatter `focus`). Click-to-switch reacts immediately. State does not persist across slide navigation — every visit re-mounts the layout and re-reads `focus`. PNG exports capture the initial-focus state only.

## Soft hyphens for compound words

Danish compound nouns (`markedsstørrelse`, `infrastruktur`) often overflow narrow columns. Drop `&shy;` inside the word at a sensible break point: `markeds&shy;størrelse`. The break only activates when the column is too narrow to fit the full word; otherwise the soft hyphen is invisible. This works in every content block because the theme applies `hyphens: manual` globally.
