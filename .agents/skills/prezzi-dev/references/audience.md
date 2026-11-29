# Audience participation: polls, word clouds, Q&A and quizzes

The audience joins from their phones, answers, and the results show live on the slide. It
runs only in the live deck (dev server, or a deck opened in Holi). Exports show the saved
final results instead.

## Turning it on

1. **Deck**: add `audience: true` to the headmatter. Without it nothing connects and the
   audience elements render as plain slides.
2. **Machine, once**: the join server's address and token in `~/.config/prezzi/config.json`:

   ```json
   { "join": { "url": "https://join.example.com", "token": "…" } }
   ```

   The relay is [syv-ai/join](https://github.com/syv-ai/join) (MIT); deploy your own and point
   the URL at it. `PREZZI_JOIN_URL` and `PREZZI_JOIN_TOKEN` override the file. Never put the
   token in a deck. For local development run the relay from this checkout's dependency:
   `JOIN_HOST_TOKENS=dev node node_modules/@syv/join/dist/server.js` and point the URL at
   `http://localhost:8080` with token `dev`.
3. **The talk** is run from presenter view, with next/previous only (see below).

## Running the talk

Editing the deck never opens a room. The talk runs from presenter view, and the projected
window shows only slides: no session status or controls in it.

1. **Before the talk**, **Test with phone** in the deck's nav bar opens the room in **Rehearsal**
   (rehearsal), so you can try it with your own phone. Rehearsal answers are kept apart and never
   shown in exports. **Stop publikum** closes the room. While the editor is locked, the nav bar
   shows only the status.
2. **Pop out presenter view** (the nav bar's pop-out menu, **Presenter view**) and the
   slides window for the projector (**Slides**). Presenter view opens the room in **Rehearsal**, or
   takes over the room already open. Its panel, above the notes, shows Rehearsal, Live or
   Ended, the connection, how many phones are connected, the code and the join address.
3. **Go live** in the panel starts the real session in the same room and code: phones stay
   connected, the answers start over, and phones that answered in rehearsal can answer again.
   Forgot it? When an audience slide comes on screen while presenter view is open, the session
   goes live by itself, and the panel offers **Tilbage til øvelse** for 60 s ("Gået live ved
   slide N"), which moves the answers since then back into the rehearsal. Opening presenter
   view on an audience slide does not go live; moving to one does.
4. **Polls, word clouds and Q&A** open when their slide is shown. The panel shows the answers
   so far and **Nulstil** (asks twice) for the element on screen. For a Q&A it lists the
   questions with their votes, each with **Skjul**, which hides it from the slide and the phones.
5. **A quiz** takes one click step: arriving shows the question, and phones show "Gør dig klar"
   with the options. **Next** starts the countdown. The answers are revealed at 0, or as soon as
   every connected phone has answered ("Alle har svaret" in the panel). **Next** again leaves the
   slide, and **Previous** never restarts or resets a started quiz.
6. **The end slide** (the first slide with `layout: end`, or the last slide) shows phones
   "Tak for i dag", and the room closes itself 30 min later, unless an earlier slide is shown
   again. **End now** in the panel (asks twice) closes it at once.

If the join server can't be reached, the panel says so and keeps retrying, and audience slides
show the question and options without a QR code. If the dev server restarts during a talk, it
reconnects to the same room by itself (same code and QR code, still in Rehearsal or Live) for 12
hours after the room was opened, unless it was closed.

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
| `<AudienceQA audience-id>` | the prompt | `max="4"` questions shown; hide one from presenter view's panel (**Skjul**) |
| `<AudienceQuiz audience-id>` | question (`h2`, images allowed), options (`ul > li`), `data-correct` on the right one | `seconds="20"` |
| `<AudienceLeaderboard>` | a heading | `top="10"`; quiz points summed over the session; only people with points |
| `<AudienceJoin>` | heading and text | shows a big QR code, the code and the address |

Every element except the leaderboard and the join slide shows its QR code and room code in a
column beside it while live; `no-join` turns it off. A quiz waits for **Next** (its click step), counts down on
the slide and on phones, then reveals the right answer and how many picked each option. On
phones the right option stands out and a wrong pick is struck through; a right one shows its
points. Points run from 1000 for an instant answer down to 500 at the bell; wrong answers score 0.
Phones that were locked or away get the current question, and a revealed quiz with their result,
as soon as they are looked at again.

`<BarChart :values="[…]">`, `<WordCloud :words="[…]">` and `<RankedList :items="[…]">` draw
the results, and also work on ordinary data slides.

## Results and privacy

Answers are saved to `<deck>/audience/<date>-<code>.json`, and a rehearsal's to
`<date>-<code>-oevelse.json` beside it: anonymous names (random, such as
`modig-odder`, or whatever a person typed), answers including free text, and times. No IP
addresses or device data. The folder is gitignored in this repo; in a Holi vault it syncs
with the vault. The join server keeps nothing on disk.

## Rehearsing

`prezzi audience simulate <code> --phones 30` joins a room with fake phones that answer every
question a few seconds apart. Use it in rehearsal, after **Test with phone** or with presenter
view open; once live, their answers count.
