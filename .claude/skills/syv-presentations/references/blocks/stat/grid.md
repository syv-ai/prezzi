# stat-grid

Two, three, or four related figures side by side. Numeral size adapts down as the count grows so the grid stays balanced.

## Frontmatter schema

```yaml
layout: stat-grid
title: string                  # required
subtitle: string               # optional
stats:                         # required — array of length 2, 3, or 4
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
- Numeral size: 5rem at 2 stats, 4rem at 3 stats, 3.25rem at 4 stats. The grid clamps the caption to ~72% of the cell so it never bleeds past the number above.
- Use a 4-stat grid sparingly — the captions get tight. Three is the sweet spot.
- Quote `+30%` and `3–7%` in YAML so the parser doesn't misread them.
