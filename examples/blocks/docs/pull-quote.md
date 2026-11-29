# pull-quote

A quote that owns the slide: a large opening mark, the quote, then an accent bar with the
speaker's name and a muted line under it. No slide title.

## HTML

```html
<div class="frame-shell">
  <div class="frame-content">
    <div class="pull-quote-content">
      <div class="pull-quote-mark">&ldquo;</div>
      <div class="pull-quote-text">We can know more than we can tell.</div>
      <div class="pull-quote-attr-line">
        <span class="pull-quote-attr-bar"></span>
        <span class="pull-quote-attr-name">Michael Polanyi</span>
      </div>
      <div class="pull-quote-role">The Tacit Dimension, 1966</div>
    </div>
  </div>
</div>
```

## Knobs

- Leave out `pull-quote-attr-line` for an unattributed quote, and `pull-quote-role` when there is
  no second line.

## Notes

- The opening mark is its own element; do not wrap the quote text in quote marks as well.
- Under about 140 characters reads best; longer quotes crowd the type.

## Text limits

- quote 240 · name 50 · role 70
