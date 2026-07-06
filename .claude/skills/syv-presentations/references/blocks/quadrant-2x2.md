# quadrant-2x2

Interactive two-axis decision frame. Four cells in a 2×2 grid with axis labels; a side panel shows the focused cell's title and body. Click any cell to switch.

## Frontmatter schema

```yaml
layout: quadrant-2x2
title: string                  # required — the slide heading
axisX: string                  # required — horizontal axis label (shown below the grid)
axisY: string                  # required — vertical axis label (shown rotated, left of the grid)
focus: string                  # optional — the `key` of the cell to focus on load (defaults to the first cell)
cells:                         # required — exactly 4 items, in grid order
  - key: string                # required — unique identifier
    label: string              # required — short text shown in the cell
    title: string              # required — panel heading when focused
    body: string               # required — panel description when focused
source: string                 # optional — footer source line
```

**Cell order is significant.** The four `cells` map to grid positions left-to-right, top-to-bottom: `[top-left, top-right, bottom-left, bottom-right]`. If you set `axisX: Gennemførlighed` and `axisY: Værdi`, then the conventional reading is high-Y/low-X at top-left, high-Y/high-X at top-right, low-Y/low-X at bottom-left, low-Y/high-X at bottom-right.

## Example

```markdown
---
layout: quadrant-2x2
title: Hvor skal vi starte?
axisX: Gennemførlighed
axisY: Værdi
focus: poc
cells:
  - key: strat
    label: Strategisk men dyrt
    title: Strategisk men dyrt
    body: 'Stort potentiale, lang vej. Reservér til år to.'
  - key: poc
    label: PoC her
    title: Start her.
    body: 'Højt værdiudbytte, gennemførligt nu. Første PoC peger her.'
  - key: low
    label: Lavt udbytte
    title: Lavt udbytte
    body: 'Ringe gevinst og svært at bygge. Skip.'
  - key: quick
    label: Quick wins
    title: Quick wins
    body: 'Lettilgængelige, men kortlivede. Tag dem hvis I har overskud.'
---
```

## Notes

- State lives in a Vue `ref` inside the layout. Reactivity is automatic — no DOM listeners.
- `focus` initializes the active cell on load. If unset, the first cell wins. If the `focus` key doesn't match any cell, the panel is empty until the user clicks something.
- Clicking a cell during a live presentation switches the focus — useful for walking the audience through the four quadrants in any order.
- This is an interactive block; static PNG exports show only the initial-focus state.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `axisX` / `axisY` 40
- `cells[].label` 40
- `cells[].title` 60
- `cells[].body` 300
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
