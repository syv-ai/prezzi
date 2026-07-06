# agenda-numbered

Agenda where each item is part of an explicit sequence. The layout renders zero-padded numerals (`01`, `02`, `03`…) automatically — you don't write them.

## Frontmatter schema

```yaml
layout: agenda-numbered
title: string                # optional — the slide heading
subtitle: string             # optional
eyebrow: string              # optional — accent micro-label above the title
source: string               # optional — footer source line
columns: 1 | 2               # optional — number of columns (default 1)
items:                       # required — at least one item
  - title: string            # required
    body: string             # optional
```

## Example

```markdown
---
layout: agenda-numbered
title: Dagens samtale
items:
  - title: Hvor står I i dag
    body: Den korte version af AI-modenhed.
  - title: Hvad ville det give jer
    body: Tre konkrete brugsscenarier.
  - title: Næste skridt
    body: Hvad gør vi konkret de næste 30 dage.
---
```

## Notes

- Numerals are tabular-figure aligned and rendered in the accent color (`var(--accent)`).
- 3–6 items is comfortable; beyond that consider splitting across two slides.
- If your sequence has more semantic weight (e.g. discrete phases with their own subtitles), promote each phase to its own slide instead of forcing them into one numbered agenda.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `items[].title` 60
- `items[].body` 150
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
