# stat-prose

One large figure on the left with a short caption, a paragraph on the right. Use it when a number
only lands with context. For several figures, or one figure that speaks for itself, use
`stat-grid`.

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Tiden bliver brugt et andet sted.</h1>
  </div>
  <div class="frame-content">
    <div class="stat-prose-grid">
      <div class="stat-prose-stat">
        <div class="stat-prose-num">8 t</div>
        <div class="stat-prose-cap">Sparet pr. medarbejder, pr. uge.</div>
      </div>
      <div class="body-prose">Ingen af teamene har skåret ned. Tiden er gået til kundekontakt, til backloggen og til det arbejde, der altid blev skubbet.</div>
    </div>
  </div>
</div>
```

## Knobs

- Leave out the `body-prose` cell for a figure alone on the left.
- `v-countup` works on `stat-prose-num` as on any figure.

## Notes

- The columns split 0.8 : 1; the prose gets slightly more room.
- The caption is held to 70% of the figure's width so it never runs past it.
- Emphasise a phrase in the prose with `<strong>` or `<span style="color: var(--accent)">`.

## Text limits

- figure 8 · caption 120 · prose 1200
