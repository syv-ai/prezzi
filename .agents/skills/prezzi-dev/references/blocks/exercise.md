# exercise

A hands-on task: numbered steps on the left, an optional "watch for" rail on the right, and a
chip in the eyebrow line naming the exercise. It follows the slide that introduces a concept; now
the room does it. For a discussion prompt without a procedure use `question`; for a process the
presenter narrates use `numbered-steps`.

## HTML

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow"><span class="chip is-accent exercise-chip">Øvelse 1</span><span>Flaskehalse</span></div>
    <h1 class="frame-title-text">Følg én opgave fra idé til produktion.</h1>
    <div class="frame-subtitle">I teams på tre.</div>
  </div>
  <div class="frame-content">
    <div class="exercise-body has-notes">
      <ol class="exercise-steps">
        <li class="exercise-step">
          <div class="exercise-num">1</div>
          <div>
            <div class="exercise-step-title">Vælg en rigtig opgave</div>
            <div class="exercise-step-body">Én, I kender detaljerne i.</div>
          </div>
        </li>
        <li class="exercise-step">
          <div class="exercise-num">2</div>
          <div>
            <div class="exercise-step-title">Tegn vejen fra idé til produktion</div>
            <div class="exercise-step-body">Hvert led er en kasse.</div>
          </div>
        </li>
      </ol>
      <div class="exercise-notes rule-left">
        <div class="eyebrow exercise-notes-title">Læg mærke til</div>
        <div class="exercise-note">
          <div class="exercise-note-title">Køer, ikke folk</div>
          <div class="exercise-note-body">Flaskehalsen er sjældent en person.</div>
        </div>
      </div>
    </div>
  </div>
</div>
```

## Knobs

- `has-notes` on `exercise-body` plus the `exercise-notes` rail. Drop both and the steps take the
  full width.
- The chip and the eyebrow text are separate `<span>`s, so each stays editable. Either can go.
- The `exercise-step-body` and `exercise-note-body` lines are optional.

## Notes

- Do not put timings on the slide. They drift between runs; say them, or put them on the agenda.
- Step titles are short imperative phrases. The line under a step can carry the exact words to
  type.
- Four steps and up to three notes is the comfortable shape. Six steps fit; beyond that, split the
  exercise.

## Text limits

- chip 16 · rail heading 60 · step title 70 · step line 160 (at most six steps) · note title 60 ·
  note line 160 (at most four notes)
