# agenda

A list of rows with an accent marker on the left: a session schedule, a numbered sequence of
topics, or a plain list. Pick `numbered-steps` instead for a process the presenter explains step
by step, and `exercise` for steps the room performs.

The marker sets the mode, row by row:

| Mode | Marker | Use when |
|---|---|---|
| Schedule | a time you type: `09:30`, or a range `09:30–10:15` | The items happen at clock times |
| Numbered | `01`, `02`, `03` you type | The items are a sequence |
| Plain | none: leave out the marker and add `no-marker` to the row | A topic list |

Modes can mix on one slide.

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Dagens program</h1>
  </div>
  <div class="frame-content">
    <div class="agenda-list" style="--cols: 1; --row-pad: 1rem">
      <div class="agenda-row">
        <div class="agenda-marker">09:00</div>
        <div>
          <div class="row-title">Velkomst</div>
          <div class="body-muted mt-2">Hvem er vi, hvad vil vi nå.</div>
        </div>
      </div>
      <div class="agenda-row">
        <div class="agenda-marker">09:30</div>
        <div>
          <div class="row-title">Øvelse 1</div>
        </div>
      </div>
      <div class="agenda-row no-marker">
        <div>
          <div class="row-title">Frokost</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

## Knobs

- `--cols` on `agenda-list`: 1 for up to five rows, 2 for up to ten, 3 beyond.
- `--row-pad` by rows per column: 1 or 2 rows → `2rem`, 3 → `1.55rem`, 4 → `1rem`, 5 or more →
  `0.6rem`.
- `no-marker` on a row drops the marker column; that row's title then starts at the left edge.
- The `body-muted mt-2` line under a title is optional. Rows without it keep the same height, so
  the markers stay evenly spaced.

## Notes

- Markers are tabular figures in the accent colour. Same-width markers (`HH:MM`, `01`) line their
  titles up; ragged ones do not.
- Four to seven rows read comfortably. A full day with ten dense entries is better split over two
  slides.
- If each step has real weight of its own, give it its own slide instead.

## Text limits

- marker 16 · row title 60 · row line 150
