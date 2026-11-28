# numbered-steps

An ordered process, one row per step, with a plain accent numeral. The presenter walks through
it. For steps the audience performs, use `exercise`; for a schedule or topic list, use `agenda`.

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Fire skridt fra idé til drift.</h1>
  </div>
  <div class="frame-content">
    <div class="numbered-steps-list" style="--cols: 1; --row-pad: 1rem">
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">1</div>
        <div>
          <div class="numbered-steps-title">Definér problemet konkret.</div>
          <div class="numbered-steps-desc">Hvilken beslutning bliver bedre?</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">2</div>
        <div>
          <div class="numbered-steps-title">Find data og grænser.</div>
          <div class="numbered-steps-desc">Hvad må modellen se, og hvad må den ikke?</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">3</div>
        <div>
          <div class="numbered-steps-title">Byg det mindste loop, der virker.</div>
          <div class="numbered-steps-desc">Input, model, review, output.</div>
        </div>
      </div>
      <div class="numbered-steps-row">
        <div class="numbered-steps-num">4</div>
        <div>
          <div class="numbered-steps-title">Mål to ting.</div>
          <div class="numbered-steps-desc">Korrekthed og brug.</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

## Knobs

- `--cols` on `numbered-steps-list`: 1 for up to six steps, 2 for up to twelve.
- `--row-pad` by steps per column, as for `agenda`: 1 or 2 → `2rem`, 3 → `1.55rem`, 4 → `1rem`,
  5 or more → `0.6rem`.
- The `numbered-steps-desc` line is optional.

## Notes

- Three to five steps is the comfortable range.
- Step titles are short imperative phrases; the line under each is one sentence.

## Text limits

- step title 70 · step line 180
