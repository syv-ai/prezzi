# stat-grid

Figures in a row, each with an optional label and a short caption. One figure is the hero
composition: a single large number for the one thing the audience should remember. Pick
`stat-prose` when one figure needs a paragraph rather than a caption.

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Succeskriterier</h1>
    <div class="frame-subtitle">Målt på annoterede testdata.</div>
  </div>
  <div class="frame-content">
    <div class="stat-grid" data-cols="2">
      <div class="stat-grid-cell">
        <div class="stat-grid-num">&gt; 80 %</div>
        <div class="stat-grid-label">Precision</div>
        <div class="stat-grid-cap">Andelen af viste dokumenter, der er relevante.</div>
      </div>
      <div class="stat-grid-cell">
        <div class="stat-grid-num">&gt; 70 %</div>
        <div class="stat-grid-label">Recall</div>
        <div class="stat-grid-cap">Andelen af relevante dokumenter, der bliver fundet.</div>
      </div>
    </div>
  </div>
</div>
```

## Knobs

- `data-cols` on `stat-grid`: the number of figures for one to four. Use `3` for five or six
  figures and `4` for seven or eight; they wrap to a second row, and a partial row centres
  itself.
- The figure shrinks as the row fills: 8rem alone, 5rem two across, 4rem three across, 3.25rem
  four across.
- `stat-grid-label` is optional. With it, the caption under it turns muted.
- Add `v-countup` to a `stat-grid-num` to count it up when the slide opens:
  `<div class="stat-grid-num" v-countup>6.214</div>`.

## Notes

- Three figures is the comfortable row. At four, captions get tight; at seven or eight, keep
  captions to a few words.
- A hero figure (`data-cols="1"`) usually goes without a slide title.
- Put the source in the slide's `source:` frontmatter, not under the figures.

## Text limits

- figure 8 · caption 120 (200 for a single hero figure) · at most eight figures
