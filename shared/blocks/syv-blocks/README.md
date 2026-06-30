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

### section family

- `section-letter` — chapter break with a single letter or number marker, display title, optional subtitle.

### stat family

- `stat-hero` — one large stat with a caption below, centered.

### question

- `question` — a single big question with an optional hint, for workshop prompts and section anchors.

### miro-board

- `miro-board` — embeds a public Miro board as a live iframe (architecture diagrams etc.). Accepts a board URL or bare ID.
