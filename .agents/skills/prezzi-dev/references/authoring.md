# Writing slides

The rules for a deck's `slides.md`, wherever the deck lives. They exist for one reason: the
visual editor can only save what it finds as plain HTML text in `slides.md`, and decks are
edited in the browser during review. A slide that breaks a rule still renders; it just stops
being editable, and the editor outlines the locked text and says where it lives.

## The deck

- **Headmatter** comes from the template (`presentations/_template/slides.md`): `theme: syv`,
  `themeConfig.preset`, `addons: ['@syv/slidev-blocks']`, fonts, and `defaults.layout: default`.
  Keep it.
- **Preset**: `paper` (cream, Fraunces, editorial) or `night` (charcoal, Raleway, teal accent).
  `colorSchema` follows it: `light` for paper, `dark` for night. The preset flips live when
  `themeConfig.preset` changes.
- **The cover is the headmatter**, not a slide of its own: `layout: cover` (or `cover-classic`,
  `cover-centered`) with `title` and `subtitle` in the first frontmatter block. A separate cover
  slide leaves a blank first page.
- **The last slide** is `layout: end` with a `message`.
- **Quote a frontmatter value that holds `: `**: `title: 'Øvelse: vend bordet'`. Unquoted, YAML
  reads it as a mapping and the slide loses its title.

## A slide

Every content slide is one HTML block on the `default` layout, built on the theme's
`frame-shell` skeleton: a title zone, then a centred content pane that ends above the footer.

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow">Optional eyebrow</div>
    <h1 class="frame-title-text">Title</h1>
    <div class="frame-subtitle">Optional subtitle.</div>
  </div>
  <div class="frame-content">
    <div class="body-prose">Content.</div>
  </div>
</div>

<!--
Speaker notes go here, after the shell, separated by a blank line.
-->
```

- **No blank line inside the block.** Markdown-it ends HTML mode at a blank line and the rest
  renders as raw text the editor cannot map back to source.
- **No `layout:` on content slides.** The block layouts (`layout: compare` and friends) are the
  legacy form and cannot be edited. Write the block's HTML instead: `blocks/README.md` lists
  every block and its page has the snippet.
- **Slide frontmatter** may still carry `title:` (the name in the slide list) and `source:`
  (the footer source line).

## Text

Every word on a slide lives in `slides.md`, in an element that holds plain text, or text with
these inline tags written bare (no class or other attribute):

- `<strong>`, `<em>`, `<u>`, `<s>`
- `<span style="font-size: …; color: …">`, with only those two properties; prefer tokens:
  `color: var(--accent)`

```html
<p class="body-prose">Vi gik fra <strong>12</strong> til <span style="color: var(--accent)">3 dage</span>.</p>
```

That is exactly what the editor writes when someone formats a selection (nav bar, or
Ctrl/Cmd+B/I/U, Ctrl/Cmd+Shift+X), so it can edit it again. Any other child markup (`<b>`, a
link, a class on an inline tag, a comment) locks the element. Style through a class on the
element itself instead.

**Bullet lists**: a `<div>` whose whole content is one bare `<ul>` of bare `<li>` items, each
one line of plain or formatted text. Typing "- " at the start of a `<div>`'s text makes one;
Enter adds an item. An `<ol>`, a class on the list, nesting or text beside the list locks it.

```html
<div class="body-prose"><ul><li>Hurtigere <strong>levering</strong></li><li>Færre fejl</li></ul></div>
```

**SVG `<text>` is not editable.** Place labels as HTML over the graphic when they may change.

## Behaviour and components

Pick the lightest tool that keeps the text in `slides.md`:

1. **HTML and CSS.** Lists, grids, timelines and box diagrams are repeated markup styled by
   theme classes. Repeat the markup; don't loop over an array. Reveals are `v-click` /
   `v-clicks` on the HTML itself.
2. **Theme directives** for behaviour on an element that keeps its text.
   `<div class="stat-grid-num" v-countup>6.214</div>` counts up each time the slide opens
   (`v-countup="{ duration: 3200, delay: 400 }"` to tune it).
3. **Components** only for graphics computed from data and for stateful mockups. A deck
   component lives in the deck's `components/<Name>.vue` and is used as `<Name />`. It takes
   its words from the slide, as slot content or as literal text props:

   ```html
   <MaturityStairs :focus="3"><p class="stair-label">Fra 2 til 3</p></MaturityStairs>
   <Flow title="Sådan går en sag" :steps="['Indberet', 'Triagér', 'Luk']" />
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

- **Colours and fonts are tokens** (`var(--accent)`, `var(--fg)`, `var(--muted)`,
  `var(--font-display)`), never literals, so a slide renders in both presets.
- **Layouts**: the theme has `default`, `cover`, `end`, `two-cols` and `section`, plus the
  blocks. Anything else falls back to Slidev's default theme, whose light background clashes.
- **Brand**: `<SyvLogo />` picks the logo for the preset. The footer is automatic.
- **Images** go in the deck's `public/` and are referenced as `/file.png`. Customer logos are
  deck images too.
- **Soft hyphens** for long compounds that would overflow a column: `markeds&shy;størrelse`.
  The theme sets `hyphens: manual`, so the break only shows when needed.
- **SVG labels and Fraunces**: an `<svg>` inherits the slide font, and Fraunces' optical axes
  render labels larger than their `font-size`. On the `<svg>`, set a system `font-family` and
  `font-variation-settings: normal`, and size labels with `style="font-size: 11px"`.

## Voice

Defaults; follow the person when they ask for something else.

- Write in the audience's language. Syv's own decks are Danish.
- Short sentences. Lead with the figure, then explain it in one tight sentence.
- No marketing adjectives: replace them with a number, an example or proof, or cut the line.
- Let slides breathe. One point per slide.
- Speaker notes are direction, not a script ("Hold det kort", "Lad tallet stå").

## In the editor

- **+ menu**: a textbox, **Billede fra fil**, **Billede fra prompt** and the audience
  elements. Inserted elements are written to `slides.md` as HTML.
- **Billede fra prompt** draws an image with the machine's own image model and saves it to the
  deck's `public/uploads/`. The model is configured per machine in
  `~/.config/prezzi/config.json`, never in a deck:
  `{ "image": { "provider": "huggingface" | "openai" | "elevenlabs", "key": "…", "url": "…", "model": "…" } }`
  (`url` and `model` optional; Hugging Face defaults to `Tongyi-MAI/Z-Image-Turbo`; `openai`
  is any OpenAI-compatible images API). `PREZZI_IMAGE_PROVIDER`, `_URL`, `_KEY` and `_MODEL`
  override the file. Never write a key into a deck.
- **Audience participation** (polls, word clouds, Q&A, quizzes from phones): `audience.md`.

## Check it

A successful edit is not evidence that a slide looks right. Render the slides you changed to
PNG and look at them: overflow, alignment, both presets when a slide uses tokens in new ways.
How to render depends on where the deck lives; the skill that sent you here says how.
