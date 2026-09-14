# exercise

A hands-on workshop exercise: numbered steps on the left, an optional "what to watch for" rail on the right, and a chip beside the eyebrow naming the exercise.

Use it for the slide that follows the one introducing a concept — the participants now do the thing. For a discussion prompt with no procedure, use `question` instead; for a process the presenter narrates rather than the room performs, use `numbered-steps`.

## Frontmatter schema

```yaml
layout: exercise
label: string                  # optional — chip beside the eyebrow, e.g. "Øvelse 1"
eyebrow: string                # optional — the concept being practised
title: string                  # required — the task, phrased as an instruction
subtitle: string               # optional — one line on why the exercise exists
notesTitle: string             # optional — heading for the right rail
steps:                         # required — 1–6 numbered steps
  - title: string              # required — the action
    body: string               # optional — how, or the exact words to type (inline HTML allowed)
notes:                         # optional — up to 4; omit and steps run full width
  - title: string              # required
    body: string               # optional (inline HTML allowed)
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: exercise
label: Øvelse 1
eyebrow: improve-code-design
title: Kør et design-review med en skill I ikke selv har skrevet.
subtitle: Skill'en er den samme fil uanset værktøj.
notesTitle: Hvad I skal lægge mærke til
steps:
  - title: Læg skill'en hvor Copilot leder
    body: Kopiér mappen til <span class="tabular">.claude/skills/improve-code-design/</span>.
  - title: Bed om et review i almindeligt sprog
    body: Ingen skråstreg, intet skill-navn.
notes:
  - title: Beskrivelsen er triggeren
    body: Aktiveres den ikke — skærp <span class="tabular">description</span>, ikke instruktionerne.
---
```

## Notes

- **No timebox field.** Timings drift between runs of the same workshop and go stale in the deck; say them out loud or put them on the agenda slide, which is the one place a change stays consistent.
- Numerals come from the array index — don't put them in the step titles.
- Step titles are short imperative phrases; the body carries the exact words to type, in `«…»`.
- `steps[].body` and `notes[].body` render as HTML, so inline `<span class="tabular">` for paths and commands works. Step and note *titles* are plain text.
- Four steps and three notes is the comfortable shape. Six steps fits; beyond that split into two exercises.
- Omit `notes` entirely for a bare procedure — the steps then take the full width.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `label` 16 · `notesTitle` 60
- `steps[].title` 70 · `steps[].body` 160 — max 6 steps
- `notes[].title` 60 · `notes[].body` 160 — max 4 notes
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
