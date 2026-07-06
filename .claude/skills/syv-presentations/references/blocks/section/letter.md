# section-letter

Chapter break. Big accent letter (or number) centered, display title below, optional subtitle.

## Frontmatter schema

```yaml
layout: section-letter
marker: string                 # required — the letter or number ("A", "B", "01")
title: string                  # required — the section title
subtitle: string               # optional — short subline
source: string                 # optional — footer source line (rarely used here)
```

## Example

```markdown
---
layout: section-letter
marker: B
title: Hvor agenter bryder sammen.
subtitle: Tre eksempler fra det sidste kvartal.
---
```

## Notes

- `marker` is rendered in the accent color in the display typeface.
- Footer is shown (logo + page number).
- Section dividers do not use SlideFrame's title-zone; the title is part of the centered group with the marker.
- The layout sets `inheritAttrs: false` so unhandled frontmatter keys (like `subtitle`) do not leak into SlideFrame's title-zone via Vue 3 attribute fallthrough.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `marker` 2
- `title` 90
- `subtitle` 140
- `source` 80
