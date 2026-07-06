# cover-centered

Opening slide with everything centered. Chip-tag at the top of the group, title and subtitle below, brand mark anchored to the bottom of the slide.

## Frontmatter schema

```yaml
layout: cover-centered
title: string                  # required
subtitle: string               # optional — single line below the title
chip: string                   # optional — accent micro-label above the title
author: string                 # optional — appended after "Syv.ai · " in the bottom mark
```

## Example

```markdown
---
layout: cover-centered
chip: Talk · Uni
title: Hvor langt kan en lille model bringe os?
subtitle: Uni Tech Day · 12. november 2026
author: nicolai b. thomsen
---
```

## Notes

- The bottom brand mark is plain text (`Syv.ai · <author>`), not the logo image. This is the v4 cover-centered convention.
- No footer is shown on cover slides.
- Use middle-dots (`·`) for separators. Never em-dashes.
- Brand spelling is `Syv.ai`.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `chip` 40
- `title` 90
- `subtitle` 100
- `author` 60
