# agenda

Slides that introduce a sequence — a session schedule, a list of discussion points, the steps of a process. One layout, three modes, chosen by the left marker:

| Mode | Left marker | Use when |
|---|---|---|
| **Schedule** | a time you type (`09:30`, or a range `09:30–10:15`) | Items are *scheduled* — workshops, programs, anything with clock times. |
| **Numbered** | auto `01 / 02 / 03` via `numbered: true` | Items are an explicit *sequence*. Numerals are generated (reorder-safe) — you don't write them. |
| **Plain** | none — omit the marker | A plain topic list. Rows with no marker collapse to full width. |

Modes can mix within one slide: give some items a marker and leave others blank; each markerless row collapses on its own (the titles of marked and unmarked rows do not share a left edge). `numbered: true` overrides any per-item markers.

## Frontmatter schema

```yaml
layout: agenda
title: string                # optional — the slide heading
subtitle: string             # optional
eyebrow: string              # optional — accent micro-label above the title
source: string               # optional — footer source line
numbered: true               # optional — auto-number rows 01, 02, 03…
columns: 1 | 2 | 3           # optional — force column count (auto: 5 per column, up to 3)
items:                       # required — at least one item
  - marker: string           # optional — a time, a range, a letter; omit for a plain row
    title: string            # required
    body: string             # optional
```

## Examples

Schedule (type the times):

```markdown
---
layout: agenda
title: Dagens program
subtitle: Halvdagsworkshop
items:
  - marker: '09:00'
    title: Velkommen og ramme
    body: Hvem er vi, hvad vil vi nå.
  - marker: '09:30'
    title: AI på 30 sekunder
    body: Definitioner, kapabiliteter, faldgruber.
  - marker: '11:00'
    title: Hands-on øvelse
    body: I små grupper på jeres egne cases.
  - marker: '12:30'
    title: Frokost
  - marker: '13:30'
    title: Plenum og næste skridt
---
```

Numbered (markers generated automatically):

```markdown
---
layout: agenda
numbered: true
title: Dagens samtale
items:
  - title: Hvor står I i dag
    body: Den korte version af AI-modenhed.
  - title: Hvad ville det give jer
    body: Tre konkrete brugsscenarier.
  - title: Næste skridt
    body: Hvad gør vi konkret de næste 30 dage.
---
```

## Notes

- **Always quote times in YAML** — `'09:00'` not `09:00`. Unquoted, YAML 1.1 parses `09:00` as a sexagesimal number (= 540) and the row renders `540`. Slidev's YAML parser is YAML 1.1 unless configured otherwise.
- Markers render tabular-figure aligned in the accent color. Same-width markers (`HH:MM`, zero-padded numerals) line their titles up; ragged-width markers (mixed-length ranges) will not.
- 4–7 items fits comfortably in one column. Auto-columns kick in past 5 items (up to 3 columns); for full-day schedules with 10+ dense entries, consider splitting across slides.
- If a sequence has more semantic weight (discrete phases with their own subtitles), promote each phase to its own slide rather than forcing them into one agenda.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `items[].marker` 16
- `items[].title` 60
- `items[].body` 150
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
