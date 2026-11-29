# quadrant-2x2

> **Layout form only.** There is no HTML form yet, so a `quadrant-2x2` slide is not editable in
> the browser. Edit its frontmatter in `slides.md`.

A two-axis decision frame: four cells with axis labels and a side panel. Clicking a cell shows its
title and text in the panel, so you can walk the room through the quadrants in any order. For
options without axes, use `compare`.

## Frontmatter

```yaml
layout: quadrant-2x2
title: string          # required
axisX: string          # required: horizontal axis label, under the grid
axisY: string          # required: vertical axis label, left of the grid
focus: string          # optional: key of the cell shown first (default: the first cell)
cells:                 # required: exactly 4, in grid order
  - key: string        # required: unique id
    label: string      # required: short text in the cell
    title: string      # required: panel heading
    body: string       # required: panel text
source: string         # optional: footer source line
```

**Cell order is grid order**: top-left, top-right, bottom-left, bottom-right. With
`axisX: Gennemførlighed` and `axisY: Værdi`, top-right is high value and feasible.

## Example

```markdown
---
layout: quadrant-2x2
title: Hvor skal vi starte?
axisX: Gennemførlighed
axisY: Værdi
focus: start
cells:
  - key: strategic
    label: Strategisk, men dyrt
    title: Strategisk, men dyrt
    body: 'Stort potentiale, lang vej. Gem det til år to.'
  - key: start
    label: Start her
    title: Start her.
    body: 'Høj værdi og gennemførligt nu. Den første pilot ligger her.'
  - key: skip
    label: Lavt udbytte
    title: Lavt udbytte
    body: 'Lille gevinst og svært at bygge. Spring over.'
  - key: quick
    label: Hurtige gevinster
    title: Hurtige gevinster
    body: 'Lette at tage, men kortlivede. Tag dem, hvis der er overskud.'
---
```

## Notes

- If `focus` matches no cell, the panel is empty until someone clicks.
- Focus is not kept across slide changes: each visit starts from `focus`.
- Exports show the cell named by `focus`.

## Text limits

- axis labels 40 · cell label 40 · panel title 60 · panel text 300 · title 90 · source 80
