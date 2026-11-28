# section

A chapter break between major parts of a deck: a big accent marker centred above a display title
and an optional line under it. The page-number footer shows.

Two variants that differ only in their marker:

| Variant | Marker | Use when |
|---|---|---|
| `section-letter` | one or two letters: `A`, `B` | A / B / C chapter schemes |
| `section-numbered` | a number you type zero-padded: `01`, `02` | Numbered chapters, or a deck whose agenda is numbered |

Use one scheme throughout a deck.

## HTML

```html
<div class="frame-shell">
  <div class="frame-content">
    <div class="section-letter-content">
      <div class="section-letter-marker">A</div>
      <h1 class="section-letter-title">Tid og flaskehalse.</h1>
      <div class="section-letter-sub">Hvor ventetiden faktisk opstår.</div>
    </div>
  </div>
</div>
```

For the numbered one, swap `letter` for `numbered` in every class and write the number as the
marker:

```html
<div class="frame-shell">
  <div class="frame-content">
    <div class="section-numbered-content">
      <div class="section-numbered-marker">02</div>
      <h1 class="section-numbered-title">Vores tilgang.</h1>
      <div class="section-numbered-sub">Fra opdagelse til drift.</div>
    </div>
  </div>
</div>
```

## Notes

- No `frame-title`: the title belongs to the centred group.
- The sub line is optional.
- Match the agenda: if the agenda numbers its rows `01`–`03`, the section markers use the same
  numbers.

## Text limits

- letter marker 2 · title 90 · sub line 140
