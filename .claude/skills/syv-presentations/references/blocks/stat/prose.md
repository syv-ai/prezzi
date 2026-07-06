# stat-prose

One big figure left, a paragraph of context right. Use when a number needs explanation, not just a one-line caption.

## Frontmatter schema

```yaml
layout: stat-prose
title: string                  # required
value: string                  # required — the figure ("8t", "74%")
caption: string                # required — single short line under the figure
prose: string                  # required — supporting paragraph (accepts inline HTML)
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: stat-prose
title: Tiden bliver brugt et andet sted.
value: 8t
caption: 'Sparet pr. medarbejder, pr. uge.'
prose: 'Otte timer lyder voldsomt. Men ingen af de virksomheder vi har fulgt det første år har <span class="accent">afskediget medarbejdere</span>. Tiden er gået til kundekontakt, til at lukke backlogs, og til arbejde der altid blev nedprioriteret.'
source: 'Kilde · Syv kundeundersøgelse 2026'
---
```

## Notes

- Grid is 0.8fr / 1fr — the prose column gets slightly more room than the stat column.
- `prose` accepts inline HTML so you can highlight a phrase with `<span class="accent">…</span>`.
- The caption under the figure is clamped narrow (max-width 70%) so it does not bleed past the number above.
- Source goes in the footer, not floating bottom-right.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `value` 8
- `caption` 120
- `prose` 1200
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
