# case-card

Real customer example. Accent eyebrow above the title; prose left; an aside column right that adapts to what the case has — an image, key stats, check-mark outcomes, or any combination. Source line in the footer.

## Frontmatter schema

```yaml
layout: case-card
eyebrow: string                # required — the case label (e.g. "Case #2 · Region Nord · København · 2026")
title: string                  # required — the case headline
prose: string                  # required — the case description (one paragraph, accepts inline HTML)
image: string                  # optional — deck-local public/ path; rendered 16:10, cropped to fit
stats:                         # optional — array of 1-3 key figures, shown as a row of accent numbers
  - value: string              # required — the figure ("40%", "9 mdr.")
    caption: string            # optional — short label under the figure
outcomes:                      # optional — array of strings; each rendered as a "✓ <line>" row
  - string
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: case-card
eyebrow: 'Case #2 · Region Nord · København · 2026'
title: 'Region Nord: sagsbehandling som målbart loop.'
prose: 'Tre kommuner, samme blanketflow. Region Nord byggede et fælles vurderingslag som hver kommune kalder via deres egne systemer. Kort til drift, ikke en platform.'
stats:
  - value: 40%
    caption: kortere sagstid
outcomes:
  - 10/10 borgere godkender
  - Drift i 9 mdr.
source: 'Kilde · Region Nord Pilotrapport Q1 2026'
---
```

## Notes

- The aside column stacks whatever is present in a fixed order: image, then stats, then outcomes. With none of the three, the prose sits alone at reading width.
- `prose` accepts inline HTML so you can highlight phrases with `<span class="accent">…</span>`.
- Outcomes are best at 3 items; past 5 they flow into two columns, past 10 three. Max 12.
- Stats max out at 3 — a larger set belongs on a `stat-grid` slide.
- The check marks (`✓`) are layout-rendered — do not type them into the outcome strings.
- Source goes in the footer.
