# section-numbered

Chapter break with a numeric marker. The layout takes `index: <number>` and renders it zero-padded to two digits in the accent color.

## Frontmatter schema

```yaml
layout: section-numbered
index: number                  # required — the section number (e.g. 4 renders as "04")
title: string                  # required — the section title
subtitle: string               # optional — short subline
source: string                 # optional — footer source line (rarely used here)
```

## Example

```markdown
---
layout: section-numbered
index: 4
title: Vores tilgang.
subtitle: Fra opdagelse til drift.
---
```

## Notes

- `index` accepts any non-negative integer; values above 99 simply render with no padding (e.g. `100`).
- The marker is in the accent color in the display typeface.
- Visually identical to `section-letter` except for the marker format.
- Footer is shown (logo + page number).

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `title` 90
- `subtitle` 140
- `source` 80
