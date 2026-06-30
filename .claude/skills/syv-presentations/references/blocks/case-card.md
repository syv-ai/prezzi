# case-card

Real customer example. Accent eyebrow above the title; prose left and check-mark outcomes right in the body; source line in the footer.

## Frontmatter schema

```yaml
layout: case-card
eyebrow: string                # required — the case label (e.g. "Case #2 · Region Nord · København · 2026")
title: string                  # required — the case headline
prose: string                  # required — the case description (one paragraph, accepts inline HTML)
outcomes:                      # required — array of strings; each rendered as a "✓ <line>" row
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
outcomes:
  - 40% kortere sagstid
  - 10/10 borgere godkender
  - Drift i 9 mdr.
source: 'Kilde · Region Nord Pilotrapport Q1 2026'
---
```

## Notes

- `prose` accepts inline HTML so you can highlight phrases with `<span class="accent">…</span>`.
- Outcomes are best at 3 items; the layout accepts more but the right column gets crowded past 5.
- The check marks (`✓`) are layout-rendered — do not type them into the outcome strings.
- Source goes in the footer.
