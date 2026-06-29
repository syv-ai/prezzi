# agenda-rows

Agenda where each item has an eyebrow tag (not a sequence number or time). Use for categorical breakdowns like *Intro / Main / Wrap-up*.

## Frontmatter schema

```yaml
layout: agenda-rows
title: string                # required — the slide heading
subtitle: string             # optional — short subline below the title
items:                       # required — at least one item
  - eyebrow: string          # required — a short tag (1–2 words)
    title: string            # required — the row's main line
    body: string             # optional — supporting detail (1 sentence)
```

## Example

```markdown
---
layout: agenda-rows
title: Dagens program
items:
  - eyebrow: Intro
    title: Hvem er vi og hvad gør vi i dag
    body: 10 minutter med formål og rammer.
  - eyebrow: Hoveddel
    title: Det vi vil dykke ned i
    body: Tre konkrete spor med plads til spørgsmål undervejs.
  - eyebrow: Afslutning
    title: Næste skridt og opsamling
    body: 5 minutter med konkrete take-aways.
---
```

## Notes

- Works under both `paper` and `night` presets.
- 3–5 items is the comfortable range; more than 6 and the rows compress visibly.
- If you want sequence numerals, use `agenda-numbered` instead — don't put `01` / `02` in the eyebrow field.
