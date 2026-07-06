# question

A single big question that anchors a workshop exercise or sets up the next section. Optional hint below.

## Frontmatter schema

```yaml
layout: question
question: string               # required — the question text
hint: string                   # optional — muted prompt below the question
eyebrow: string                # optional — accent micro-label above (e.g. "Øvelse · 8 min")
```

## Example

```markdown
---
layout: question
eyebrow: Øvelse · 8 min
question: 'Hvad ville det betyde for jer hvis hver kollega fik otte timer fri om ugen?'
hint: 'Skriv tre konkrete ting ned, hver for sig.'
---
```

## Notes

- Question is upright in both presets (no italics) — the typographic restraint is deliberate.
- The question lives in the SlideFrame content zone (not the title zone) because the question is the entire slide.
- Quote the YAML strings to avoid surprises with apostrophes and special characters.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `question` 200
- `hint` 160
- `eyebrow` 60
