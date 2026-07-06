# agenda-time

Agenda with clock-time markers in the left column. Use for workshop programs, conference schedules, anything where the audience needs to know *when* things happen.

## Frontmatter schema

```yaml
layout: agenda-time
title: string                # optional — the slide heading
subtitle: string             # optional
eyebrow: string              # optional — accent micro-label above the title
source: string               # optional — footer source line
columns: 1 | 2               # optional — number of columns (default 1)
items:                       # required — at least one item
  - time: string             # required — free-form, typically 'HH:MM' (quote it so YAML doesn't parse it as a number)
    title: string            # required
    body: string             # optional
```

## Example

```markdown
---
layout: agenda-time
title: Dagens program
subtitle: Halvdagsworkshop
items:
  - time: '09:00'
    title: Velkommen og ramme
    body: Hvem er vi, hvad vil vi nå.
  - time: '09:30'
    title: AI på 30 sekunder
    body: Definitioner, kapabiliteter, faldgruber.
  - time: '11:00'
    title: Hands-on øvelse
    body: I små grupper på jeres egne cases.
  - time: '12:30'
    title: Frokost
  - time: '13:30'
    title: Plenum og næste skridt
---
```

## Notes

- **Always quote times in YAML** — `'09:00'` not `09:00`. Unquoted, YAML 1.1 parses `09:00` as a sexagesimal number (= 540) and the slide will render `540` instead of the time. The Slidev YAML parser is YAML 1.1 unless explicitly configured otherwise.
- Times render tabular-figure aligned in the accent color, mirroring how editorial designs use timestamps.
- 4–7 items fits comfortably. For full-day schedules with 10+ entries, split across two slides or use a quieter layout (raw table) — the visual emphasis is wrong for a dense day.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `items[].time` 12
- `items[].title` 60
- `items[].body` 150
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
