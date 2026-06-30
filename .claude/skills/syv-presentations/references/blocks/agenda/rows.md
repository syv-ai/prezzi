# agenda-rows

Agenda where each item is anchored by an accent bullet. Use for plain ordered-but-untimed lists (themes, sections, talking points).

## Frontmatter schema

```yaml
layout: agenda-rows
title: string                # optional — the slide heading (omit if you want no title row)
subtitle: string             # optional — short subline below the title
eyebrow: string              # optional — accent micro-label above the title
source: string               # optional — footer source line
columns: 1 | 2               # optional — number of columns (default 1)
items:                       # required — at least one item
  - title: string            # required — the row's main line
    body: string              # optional — supporting detail (1 sentence)
```

## Example

```markdown
---
layout: agenda-rows
title: Dagens program
items:
  - title: Hvem er vi og hvad gør vi i dag
    body: 10 minutter med formål og rammer.
  - title: Det vi vil dykke ned i
    body: Tre konkrete spor med plads til spørgsmål undervejs.
  - title: Næste skridt og opsamling
    body: 5 minutter med konkrete take-aways.
---
```

## Notes

- Works under both `paper` and `night` presets.
- 3–5 items per column is the comfortable range; with `columns: 2` you can fit 6–10 items before it compresses.
- If you want sequence numerals, use `agenda-numbered`. If you want times, use `agenda-time`.
