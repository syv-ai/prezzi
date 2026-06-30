# stat-hero

A single large stat that earns the slide. The number is the visual anchor; the caption supports it in one sentence.

## Frontmatter schema

```yaml
layout: stat-hero
value: string                  # required — the figure ("74%", "$430B", "8t")
caption: string                # required — supporting text (single sentence)
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: stat-hero
value: 74%
caption: 'af danske organisationer betragter sig selv som <span class="accent">AI-modne</span>. Under halvdelen har en strategi.'
source: 'Kilde · Gartner CIO Survey 2025'
---
```

## Notes

- `caption` accepts inline HTML (uses `v-html`) — wrap key words in `<span class="accent">…</span>` for emphasis.
- The number is rendered very large in the accent color. Keep it short (a percentage, a money figure, a time interval).
- Source goes in the footer, not floating bottom-right.
- For long Danish compound words in the caption, place `&shy;` inside the word at sensible break points. The break activates only when needed.
