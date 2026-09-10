# case-card

Real customer example, composed as horizontal bands: eyebrow + title, then prose (with the image beside it when one is given), then a stats band, then a check-mark outcomes band. Every band beyond the prose is optional and collapses when absent. Source line in the footer.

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

- Bands stack in a fixed order: prose (+ image right, when given), stats, outcomes. Absent bands collapse — image, stats and outcomes are all optional.
- `prose` accepts inline HTML so you can highlight phrases with `<span class="accent">…</span>`.
- Outcomes flow into up to four columns across the full width, so even 8-12 items stay two or three rows deep. Max 12.
- Stats max out at 3 — a larger set belongs on a `stat-grid` slide.
- The check marks (`✓`) are layout-rendered — do not type them into the outcome strings.
- Source goes in the footer.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `title` 90
- `eyebrow` 60
- `source` 80
- `prose` 700
- `outcomes[]` 70 each
- `stats[].value` 8
- `stats[].caption` 70
