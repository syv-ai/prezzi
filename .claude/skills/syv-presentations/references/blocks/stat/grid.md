# stat-grid

One to eight figures. One to four sit in a single row; five to eight wrap onto two balanced rows (five–six as three across, seven–eight as four across), with any partial row centered. Numeral size adapts down as the row width grows so the grid stays balanced. A single stat renders as the hero composition: one 8rem number, caption tracking its width — use it for the one number the audience should remember.

## Frontmatter schema

```yaml
layout: stat-grid
title: string                  # optional (usually omitted for a single hero stat)
subtitle: string               # optional
stats:                         # required — array of length 1–8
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
- Numeral size follows the row width: 8rem for a lone hero, 5rem two across, 4rem three across (also the 5-6 case), 3.25rem four across (also the 7-8 case). The grid clamps the caption so it never bleeds past the number above.
- Use a 4-stat grid sparingly — the captions get tight. Three is the sweet spot. Five to eight are for dense scorecards; keep captions to two or three words at that size.
- Quote `+30%` and `3–7%` in YAML so the parser doesn't misread them.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `stats[]` array length 1–8 (over eight renders the banner — split across slides)
- `stats[].value` 8
- `stats[].caption` 120 (200 when there is a single hero stat)
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
