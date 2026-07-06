# numbered-steps

An ordered process broken into rows. Numerals (1..N) auto-generated and rendered tabular in the accent color.

## Frontmatter schema

```yaml
layout: numbered-steps
title: string                  # required
subtitle: string               # optional
steps:                         # required — array of at least one item
  - title: string              # required — the step heading
    body: string               # optional — one-sentence description
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: numbered-steps
title: Fire skridt fra idé til drift.
steps:
  - title: Definér problemet konkret.
    body: Hvilken beslutning bliver bedre?
  - title: Find data og guard rails.
    body: Hvad må modellen se og ikke se?
  - title: Byg det mindste loop der virker.
    body: Input, model, review, output. Intet mere.
  - title: Mål to ting.
    body: Korrekthed og adoption.
---
```

## Notes

- Numerals are derived from the array index — don't include them in the step titles.
- 3–5 steps is the sweet spot; more than 6 and the rows compress past readability.
- Step titles are short imperative phrases ending in a period. Body lines are one sentence each.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `steps[].title` 70
- `steps[].body` 180
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
