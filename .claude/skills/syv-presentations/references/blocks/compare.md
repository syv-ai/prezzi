# compare

Two, three, or four concepts side by side. Each column has a small eyebrow, a heading, and a body. Left-rules separate the columns. One column can be highlighted by setting `accent: true` on its entry (its eyebrow renders in the accent color).

## Frontmatter schema

```yaml
layout: compare
title: string                  # required
subtitle: string               # optional
columns:                       # required — array of length 2, 3, or 4
  - eyebrow: string            # required — column label
    title: string              # required — column headline
    body: string               # required — column description (accepts inline HTML)
    accent: boolean            # optional — when true, the eyebrow renders in the accent color
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: compare
title: Tre måder at arbejde med AI på.
columns:
  - eyebrow: Niveau 1
    title: Co-pilot.
    body: 'Du beder. Den svarer. Hurtig hjælp i øjeblikket, men intet huskes.'
  - eyebrow: Niveau 2
    title: Workflow.
    body: 'Faste opskrifter på dine data. Forudsigeligt og målbart.'
  - eyebrow: Niveau 3
    title: Agentic.
    body: 'Modellen ejer hele kæden. Planlægger, eksekverer, verificerer.'
    accent: true
---
```

## Notes

- The grid is `repeat(N, 1fr)` so every column has equal width. Best at 2 or 3 columns; at 4 the body text gets tight.
- Use `accent: true` on at most one column — it's the "answer" you're guiding the audience to.
- `body` accepts inline HTML for inline accent spans and soft hyphens (`&shy;`).
- Eyebrows are short tags (1–2 words). For numbered sequences (Niveau 1 / 2 / 3) keep them consistent across columns.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `columns[].eyebrow` 30
- `columns[].title` 40
- `columns[].body` 300
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
