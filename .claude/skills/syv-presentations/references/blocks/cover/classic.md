# cover-classic

Opening slide with a two-column composition: title block left, Syv logo right.

## Frontmatter schema

```yaml
layout: cover-classic
title: string                  # required
subtitle: string               # optional — single line below the title (organization, date, both)
chip: string                   # optional — accent micro-label above the title
```

## Example

```markdown
---
layout: cover-classic
chip: Workshop
title: Fra vibe coding til agentic coding.
subtitle: the client · 19. juni 2026
---
```

## Notes

- The brand mark renders as `<SyvLogo>`, preset-aware (light asset under `night`, dark under `paper`).
- No footer is shown on cover slides.
- Use middle-dots (`·`) for separators in the subtitle. Never em-dashes.
- Brand spelling is `Syv.ai`.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `chip` 40
- `title` 90
- `subtitle` 100
