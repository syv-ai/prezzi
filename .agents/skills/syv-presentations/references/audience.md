# Audience participation: polls, word clouds, Q&A and quizzes

The audience joins from their phones, answers, and the results show live on the slide. It
runs only in the live deck (dev server, or a deck opened in Holi). Exports show the saved
final results instead.

## Turning it on

1. **Deck**: add `audience: true` to the headmatter. Without it nothing connects and the
   audience elements render as plain slides.
2. **Machine, once**: the join server's address and token in `~/.config/prezzi/config.json`:

   ```json
   { "join": { "url": "https://join.syv.ai", "token": "…" } }
   ```

   `PREZZI_JOIN_URL` and `PREZZI_JOIN_TOKEN` override it. Never put the token in a deck. For
   local development run a relay from `@syv/join`:
   `JOIN_HOST_TOKENS=dev node node_modules/@syv/join/dist/server.js` and point the URL at
   `http://localhost:8080` with token `dev`.
3. **The talk**: press **Start publikum** in the nav bar. Nothing connects before that, so
   editing or clicking through the deck never opens a room. **Start øvelse** opens a rehearsal
   room whose answers are kept apart and never shown in exports. **Stop publikum** ends it.

If the dev server restarts during a talk, it reconnects to the same room by itself (same code
and QR code) for 12 hours after the room was opened, unless it was stopped.

## Writing the slides

Each element is a component around plain HTML in `slides.md`, so the editor can change every
word. Insert them from the editor's + menu (Afstemning, Ordsky, Spørgsmål, Quizspørgsmål,
Deltag) or write them by hand. `audience-id` is six lowercase letters or digits and keys the
results; copies made in the editor get a new one. Use one audience element per slide.

The question is the slide's headline: no frame title above it (a title like "Afstemning" over
"Hvad bruger I AI til i dag?" only repeats it and pushes the element into the footer). The
element goes in `frame-content`, which centres it in the slide's height.

```html
<div class="frame-shell">
<div class="frame-content">
<AudiencePoll audience-id="k3f9xy">
  <h2>Hvad bruger I AI til i dag?</h2>
  <ul>
    <li>Skrivning</li>
    <li>Research</li>
    <li>Slet ikke</li>
  </ul>
</AudiencePoll>
</div>
</div>
```

| Component | Slot | Settings |
|---|---|---|
| `<AudiencePoll audience-id>` | question (`h2`), options (`ul > li`) | one vote per person, final once sent; `multi` lets people pick several (sent with Send) |
| `<AudienceCloud audience-id>` | the prompt | up to 3 different words per person, 30 characters each |
| `<AudienceQA audience-id>` | the prompt | `max="4"` questions shown; click one on the slide to hide it |
| `<AudienceQuiz audience-id>` | question (`h2`, images allowed), options (`ul > li`), `data-correct` on the right one | `seconds="20"` |
| `<AudienceLeaderboard>` | a heading | `top="10"`; quiz points summed over the session; only people with points |
| `<AudienceJoin>` | heading and text | shows a big QR code, the code and the address |

Every element except the leaderboard and the join slide shows its QR code and room code in a
column beside it while live; `no-join` turns it off. A quiz waits for **Start** in the nav bar, counts down on
the slide and on phones, then reveals the right answer and how many picked each option. On
phones the right option stands out and a wrong pick is struck through; a right one shows its
points. Points run from 1000 for an instant answer down to 500 at the bell; wrong answers score 0.
Phones that were locked or away get the current question, and a revealed quiz with their result,
as soon as they are looked at again.

`<BarChart :values="[…]">`, `<WordCloud :words="[…]">` and `<RankedList :items="[…]">` draw
the results, and also work on ordinary data slides.

## Results and privacy

Answers are saved to `<deck>/audience/<date>-<code>.json`: anonymous names (random, such as
`modig-odder`, or whatever a person typed), answers including free text, and times. No IP
addresses or device data. The folder is gitignored in this repo; in a Holi vault it syncs
with the vault. The join server keeps nothing on disk.

## Rehearsing

`prezzi audience simulate <code> --phones 30` joins a room with fake phones that answer every
question a few seconds apart. Use it in a room opened with **Start øvelse**.
