# question

One big question that anchors a discussion or opens a section, with an optional hint under it. If
the room is meant to follow steps, use `exercise`. To collect answers on phones, use the audience
components ([audience.md](../../../.agents/skills/prezzi-dev/references/audience.md)).

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow">Runden</div>
  </div>
  <div class="frame-content">
    <div class="question-content">
      <h2 class="question-text">Hvilken opgave løser I stadig i hånden, som I undrer jer over er manuel?</h2>
      <div class="question-hint">Ingen diskussion endnu, bare indsamling.</div>
    </div>
  </div>
</div>
```

## Knobs

- `is-centered` on `question-content` centres the question on the slide. Without it the question
  is left-aligned.
- The eyebrow (and so the whole `frame-title`) is optional, as is the hint.

## Notes

- The question is upright in both presets, never italic.
- The question is the slide: it sits in the content pane, not the title zone.

## Text limits

- eyebrow 60 · question 200 · hint 160
