# case-card

> **Layout form only.** There is no HTML form yet, so a `case-card` slide is not editable in the
> browser. Edit its frontmatter in `slides.md`.

A worked example in horizontal bands: eyebrow and title, then prose (with an image beside it when
one is given), then a row of up to three figures, then a band of check-marked outcomes. Every
band after the prose is optional and collapses when absent. For figures alone use `stat-grid`.

## Frontmatter

```yaml
layout: case-card
eyebrow: string        # required: the case label
title: string          # required: the case headline
prose: string          # required: one paragraph; inline HTML allowed
image: string          # optional: path in the deck's public/; shown 16:10, cropped
stats:                 # optional: 1–3 figures
  - value: string      # required: "40%", "9 mdr."
    caption: string    # optional: short label under the figure
outcomes:              # optional: up to 12 lines, each shown as "✓ <line>"
  - string
source: string         # optional: footer source line
```

## Example

```markdown
---
layout: case-card
eyebrow: 'Case · Kommunal sagsbehandling · 2026'
title: 'Sagsbehandling som et målbart loop.'
prose: 'Tre kommuner deler samme blanketflow. Et fælles vurderingslag kaldes fra hver kommunes egne systemer. Lille nok til drift, ikke en platform.'
stats:
  - value: 40%
    caption: kortere sagstid
outcomes:
  - Alle testsager godkendt
  - I drift i ni måneder
source: 'Kilde · Pilotrapport Q1 2026'
---
```

## Notes

- Bands always stack in the same order: prose (+ image), figures, outcomes.
- Outcomes flow into up to four columns, so even twelve stay two or three rows deep.
- The check marks are drawn by the layout; do not type them.
- Quote values that hold `: ` or start with a symbol.

## Text limits

- eyebrow 60 · title 90 · prose 700 · figure 8 · figure caption 70 · outcome 70 each · source 80
