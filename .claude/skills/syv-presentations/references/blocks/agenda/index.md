# Agenda family

Slides that introduce a sequence — a session schedule, a list of discussion points, the steps of a process. Two variants; pick by the leading column.

| Variant | Leading column | Use when |
|---|---|---|
| [`agenda-numbered`](numbered.md) | `01 / 02 / 03` (accent) | Items are a *sequence* or a plain topic list. Numerals are generated automatically. |
| [`agenda-time`](time.md) | `HH:MM` (accent) | Items are *scheduled* — workshops, programs, anything with clock times. |

Both share the same outer grid: title + optional subtitle on the left, list of items on the right. Each variant is its own self-contained layout (no shared Vue components between siblings); visual consistency comes from the theme's editorial primitives.

If neither fits, write the slide as plain markdown on the default layout rather than forcing a variant. Then mention to the user that a new variant might be worth adding to the family.
