# stat-grid

One to four figures side by side. Numeral size adapts down as the count grows so the grid stays balanced. A single stat renders as the hero composition: one 8rem number, caption tracking its width — use it for the one number the audience should remember.

## Frontmatter schema

```yaml
layout: stat-grid
title: string                  # optional (usually omitted for a single hero stat)
subtitle: string               # optional
stats:                         # required — array of length 1–4
  - value: string              # required — the figure ("$430B", "+30%")
    caption: string            # required — supporting text (one short sentence)
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: stat-grid
title: Branchen i tal.
subtitle: Tre tal at huske fra det forløbne kvartal.
source: 'Kilde · McKinsey, BCG, IDC 2025'
stats:
  - value: $430B
    caption: 'Forventet markeds&shy;størrelse i 2030.'
  - value: +30%
    caption: 'Årlig vækst i AI-inves&shy;teringer.'
  - value: 3–7%
    caption: 'Andel der reelt skalerer i produktion.'
---
```

## Notes

- `caption` accepts inline HTML (`v-html`) — drop `&shy;` for Danish compound-word breaks and `<span class="accent">…</span>` for emphasis.
- Numeral size: 8rem at 1 stat, 5rem at 2, 4rem at 3, 3.25rem at 4. The grid clamps the caption so it never bleeds past the number above.
- Use a 4-stat grid sparingly — the captions get tight. Three is the sweet spot.
- Quote `+30%` and `3–7%` in YAML so the parser doesn't misread them.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `stats[].value` 8
- `stats[].caption` 120 (200 when there is a single hero stat)
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
