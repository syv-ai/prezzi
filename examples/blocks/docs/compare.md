# compare

Two to four concepts side by side, each with an eyebrow, a heading and a body, separated by thin
rules. One column can be marked as the answer. For an ordered sequence use `numbered-steps`; for
two axes use `quadrant-2x2`.

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Tre måder at arbejde med AI på.</h1>
    <div class="frame-subtitle">Fra hjælp i øjeblikket til hele kæden.</div>
  </div>
  <div class="frame-content">
    <div class="compare-grid" data-count="3">
      <div class="compare-col">
        <div class="eyebrow compare-eb">Niveau 1</div>
        <h3 class="compare-title">Assistent</h3>
        <div class="compare-body">Du spørger, den svarer. Intet huskes til næste gang.</div>
      </div>
      <div class="compare-col has-rule">
        <div class="eyebrow compare-eb">Niveau 2</div>
        <h3 class="compare-title">Workflow</h3>
        <div class="compare-body">Faste opskrifter på jeres data. Forudsigeligt og målbart.</div>
      </div>
      <div class="compare-col has-rule">
        <div class="eyebrow compare-eb accent">Niveau 3</div>
        <h3 class="compare-title">Agent</h3>
        <div class="compare-body">Modellen planlægger, udfører og tjekker sit eget arbejde.</div>
      </div>
    </div>
  </div>
</div>
```

## Knobs

- `data-count` on `compare-grid`: the number of columns, 2, 3 or 4.
- `has-rule` on every column after the first draws the rule between columns.
- `accent` on one column's eyebrow highlights that column. Use it on one column at most.

## Notes

- Columns are equal width. Two or three read best; at four the bodies get tight.
- Eyebrows are one or two words, parallel across columns.

## Text limits

- eyebrow 30 · heading 40 · body 300
