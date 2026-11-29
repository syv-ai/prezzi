# Writing slides for prezzi

The rules for a deck's `slides.md`, whatever theme it uses. They exist for one reason: the
visual editor can only save what it finds as plain HTML text in `slides.md`, and decks are
edited in the browser. A slide that breaks a rule still renders; it just stops being editable,
and the editor outlines the locked text and says where it lives.

## The deck

- **Headmatter** names the theme and makes `default` the layout of every slide:

  ```yaml
  ---
  theme: default        # any Slidev theme; the examples use `syv`
  title: Launch review
  defaults:
    layout: default
  ---
  ```

  `prezzi new --theme <name>` writes this for you, or the theme's own starter when it ships
  one (`template/slides.md` in the theme package).
- **prezzi itself is not declared.** The engine loads `@prezzi/core` (the editor, export,
  audience, presenter views) for every deck.
- **Quote a frontmatter value that holds `: `**: `title: 'Øvelse: vend bordet'`. Unquoted, YAML
  reads it as a mapping and the slide loses its title.
- **A theme's layouts** (a cover, an end slide) are fine where the theme offers them. Their
  frontmatter text is editable where the layout marks it (`data-frontmatter`, see
  `packages/core/README.md`); other layouts' text is edited in `slides.md`.

## A slide

A content slide is one HTML block on the `default` layout:

```html
<h2>What changed</h2>
<p>Two releases a week instead of one a month.</p>

<!--
Speaker notes go here, after the HTML, separated by a blank line.
-->
```

- **No blank line inside an HTML block.** Markdown-it ends HTML mode at a blank line and the
  rest renders as raw text the editor cannot map back to source. Wrap a slide's content in one
  element when it spans several (`<div class="…">…</div>`), with no blank lines inside.
- **Markdown text is not editable** in the browser. Write slide text as HTML.
- **Slide frontmatter** may carry `title:` (the name in the slide list) and anything the theme
  reads, such as a `source:` line for its footer.
- A theme can give you a skeleton class and ready compositions (the example theme's
  `frame-shell` and the example blocks); use them when the deck's theme has them.

## Text

Every word on a slide lives in `slides.md`, in an element that holds plain text, or text with
these inline tags written bare (no class or other attribute):

- `<strong>`, `<em>`, `<u>`, `<s>`
- `<span style="font-size: …; color: …">`, with only those two properties

```html
<p>We went from <strong>12</strong> to <span style="color: var(--prezzi-accent)">3 days</span>.</p>
```

That is exactly what the editor writes when someone formats a selection (nav bar, or
Ctrl/Cmd+B/I/U, Ctrl/Cmd+Shift+X), so it can edit it again. Any other child markup (`<b>`, a
link, a class on an inline tag, a comment) locks the element. Style through a class on the
element itself instead.

**Bullet lists**: an element whose whole content is one bare `<ul>` of bare `<li>` items, each
one line of plain or formatted text. Typing "- " at the start of a `<div>`'s text makes one;
Enter adds an item. An `<ol>`, a class on the list, nesting or text beside the list locks it.

```html
<div><ul><li>Faster <strong>releases</strong></li><li>Fewer rollbacks</li></ul></div>
```

**SVG `<text>` is not editable.** Place labels as HTML over the graphic when they may change.

## Behaviour and components

Pick the lightest tool that keeps the text in `slides.md`:

1. **HTML and CSS.** Lists, grids, timelines and box diagrams are repeated markup. Repeat the
   markup; don't loop over an array. Reveals are `v-click` / `v-clicks` on the HTML itself.
2. **Directives** for behaviour on an element that keeps its text. prezzi ships `v-countup`:
   `<div v-countup>6.214</div>` counts up each time the slide opens
   (`v-countup="{ duration: 3200, delay: 400 }"` to tune it).
3. **Components** only for graphics computed from data and for stateful mockups. A deck
   component lives in the deck's `components/<Name>.vue` and is used as `<Name />`. It takes
   its words from the slide, as slot content or as literal text props:

   ```html
   <MaturityStairs :focus="3"><p class="stair-label">From 2 to 3</p></MaturityStairs>
   <Flow title="How a case moves" :steps="['Report', 'Triage', 'Close']" />
   ```

   Each element that shows a text prop is marked, with the prop as its only content:

   ```vue
   <h3 data-visual-prop="title">{{ title }}</h3>
   <li v-for="(step, i) in steps" :key="i" :data-visual-prop="`steps.${i}`">{{ step }}</li>
   ```

   The editor saves an edit back to `title="…"` or to that item of `:steps`. Only literal
   values save; `:steps="list"` stays locked. A component that shows a `string` or `string[]`
   prop without the marker fails to load, naming the file and line. Never put slide text in a
   component's template or script.

- **`<script>` in a slide is ignored.** Slides compile as Vue templates. Use a directive or a
  component.
- **A component that animates in JS** (`requestAnimationFrame`, timers) shows its end state
  when `useNav().isPrintMode` is true (`import { useNav } from '@slidev/client'`), or exports
  catch it mid-way. CSS animations and transitions need nothing.

## Look

- **Colours follow the theme** when they are variables: the theme's own, or prezzi's
  `--prezzi-fg`, `--prezzi-muted`, `--prezzi-accent` and friends, which every theme maps
  (`packages/core/README.md`). The editor's colour menu writes these.
- **Images** go in the deck's `public/` and are referenced as `/file.png`. Logos are deck
  images too.
- **Soft hyphens** for long compounds that would overflow a column:
  `markeds&shy;størrelse`. Themes that set `hyphens: manual` break there only when needed.

## In the editor

- **+ menu**: a text box, **Image from file**, **Image from prompt** (drawn by the machine's
  image model) and the audience elements. Inserted elements are written to
  `slides.md` as HTML.
- **Images from a prompt** are drawn by a model configured per machine in
  `~/.config/prezzi/config.json`, never in a deck:
  `{ "image": { "provider": "huggingface" | "openai" | "elevenlabs", "key": "…", "url": "…", "model": "…" } }`
  (`url` and `model` optional; Hugging Face defaults to `Tongyi-MAI/Z-Image-Turbo`; `openai`
  is any OpenAI-compatible images API). `PREZZI_IMAGE_PROVIDER`, `_URL`, `_KEY` and `_MODEL`
  override the file. Never write a key into a deck.
- **Audience participation** (polls, word clouds, Q&A, quizzes from phones): `audience.md`.
- **prezzi's own text** (editor, presenter view, audience elements) is English unless the deck
  says `language: da` in its headmatter or the machine sets `"language": "da"` in
  `~/.config/prezzi/config.json`.

## Check it

A successful edit is not evidence that a slide looks right. Render the slides you changed to
PNG and look at them: overflow, alignment, nothing shown as raw text. How to render depends on
where the deck lives; the skill that sent you here says how.
