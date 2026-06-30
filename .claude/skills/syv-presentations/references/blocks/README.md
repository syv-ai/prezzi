# Blocks catalogue

Pre-built Slidev layouts shipped by `@syv/slidev-blocks`. Use these in any deck that declares the addon:

```yaml
addons:
  - '@syv/slidev-blocks'
```

All content layouts use `<SlideFrame>` from the theme for the universal slide chrome (title at top, content centered vertically, footer with logo + page number + optional source). Block authors fill the slots; they do not manage alignment manually.

Universal frontmatter fields available on every content block:

- `title?` — sits at the top of the body (only for layouts that pass it through to SlideFrame; agenda variants do, section / stat / question render their own headlines in the content slot)
- `subtitle?` — directly under the title
- `eyebrow?` — accent micro-label above the title
- `source?` — rendered in the footer next to the page number

Per-block schemas extend this set with their own fields (the agenda variants add `items` and `columns`, stat-hero adds `value` and `caption`, etc.).

## Families

- **agenda** (`agenda/index.md`) — three variants: `agenda-rows`, `agenda-numbered`, `agenda-time`.
- **cover** (`cover/index.md`) — opening slide. One variant: `cover-classic`.
- **section** (`section/index.md`) — chapter break. One variant: `section-letter`.
- **stat** (`stat/index.md`) — slides centered on a figure. One variant: `stat-hero`.
- **question** (`question.md`) — single big question for workshop prompts. One block.
- **miro-board** (`miro-board.md`) — embed a public Miro board as a live iframe (architecture diagrams). One block.

Each family has an `index.md` comparing its variants and a per-variant page with the frontmatter schema and a copy-pasteable example.

## Soft hyphens for compound words

Danish compound nouns (`markedsstørrelse`, `infrastruktur`) often overflow narrow columns. Drop `&shy;` inside the word at a sensible break point: `markeds&shy;størrelse`. The break only activates when the column is too narrow to fit the full word; otherwise the soft hyphen is invisible. This works in every content block because the theme applies `hyphens: manual` globally.
