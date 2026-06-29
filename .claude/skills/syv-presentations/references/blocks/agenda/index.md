# Agenda family

Slides that introduce a sequence — a session schedule, a list of discussion points, the steps of a process. Three variants; pick by the leading column.

| Variant | Leading column | Use when |
|---|---|---|
| [`agenda-rows`](rows.md) | none (eyebrow only) | Topics are *categorical*, not sequenced or timed. The eyebrow is a short tag (`Intro`, `Hovedet`, `Afslutning`). |
| [`agenda-numbered`](numbered.md) | `01 / 02 / 03` (accent) | Items are an explicit *sequence* — first, second, third. Generated automatically. |
| [`agenda-time`](time.md) | `HH:MM` (accent) | Items are *scheduled* — workshops, programs, anything with clock times. |

All three share the same outer grid: title + optional subtitle on the left, list of items on the right. Each variant is its own self-contained layout (no shared Vue components between siblings); visual consistency comes from the theme's editorial primitives.

If none of the three fits, write the slide as plain markdown on the default layout rather than forcing a variant. Then mention to the user that a new variant might be worth adding to the family.
