---
name: prezzi
description: >
  Use for any work on Syv.ai slide decks in this vault: a folder ending in .deck holding a
  slides.md, opened by the Prezzi plugin as a live deck. Covers creating a deck, writing
  slides in the Syv theme's HTML form, checking how slides render, and reporting problems
  with Prezzi itself to its repository (syv-ai/prezzi).
---

# Prezzi decks in a Holi vault

A deck is a folder named `<name>.deck` with a `slides.md` in it, plus whatever the deck uses
(`public/` for images, `components/` for Vue components, `style.css`, `layouts/`, `setup/`). Holi
shows the folder as one document and opens it as the live deck, served by the Prezzi plugin with
the Syv theme, the blocks addon and the visual editor. Edits made in the visual editor are
written to `slides.md` and sync like any other file, so read the file again before changing it.

Prezzi is [syv-ai/prezzi](https://github.com/syv-ai/prezzi). It vendors the Slidev engine and
holds the Syv theme (`packages/theme-syv`) and the blocks (`packages/blocks`). The version this
vault runs is pinned in `.holi/plugins/prezzi/manifest.json` (`version` and `commit`). For general
Slidev syntax, read the `slidev` skill; this one is about the Syv conventions and the vault.

## Where decks live

Keep decks under `prezzis/`, named `DD-MM-YYYY-<short-kebab>.deck` (the date of the talk), such as
`prezzis/12-06-2026-c25-summit.deck/`. Ask for the date and a short name when they are not clear;
do not invent them.

## Creating a deck

1. Make the folder `prezzis/<slug>.deck/` and copy `template.md` (beside this skill) to
   `slides.md` in it.
2. Replace the placeholders: `TITLE`, `SUBTITLE`, `PRESET` and `COLOR_SCHEMA`. The preset is
   `paper` (cream, Fraunces, editorial) or `night` (dark charcoal, Raleway, teal accent); the colour
   schema follows it: `light` for paper, `dark` for night. Ask which preset if the person has not
   said.
3. Tell the person it is ready: clicking the deck in the file tree opens it.

There is no install step: the theme and blocks come from the Prezzi plugin, not from the deck.
Do not add a `package.json` or `node_modules` to a deck.

## Writing slides

**Write slides as inline HTML on the `default` layout.** That is the only form the visual editor
can edit, and decks are edited in the browser during review. The theme's `frame-shell` is the
slide skeleton (a title zone, then a centred content pane above the footer):

```html
<div class="frame-shell">
  <div class="frame-title">
    <h1 class="frame-title-text">Title</h1>
    <div class="frame-subtitle">Optional subtitle</div>
  </div>
  <div class="frame-content">
    <div class="body-prose">Content.</div>
  </div>
</div>
```

- **Blocks** are the ready compositions (agenda, cover, section, stat, question, exercise,
  pull-quote, case-card, compare, numbered-steps, image-full-bleed, quadrant-2x2,
  customer-logos, miro-board). `references/blocks/html-form.md` has a copy-ready HTML snippet
  for each; `references/blocks/README.md` and each family's `index.md` say what each is for and
  its text limits. Copy the snippet and replace the text. Do not set `layout: <block>` on new
  slides: that frontmatter form is legacy and cannot be edited in the browser.
- **The cover is the headmatter**, not a slide of its own: `layout: cover` (or `cover-classic`,
  `cover-centered`) with `title` and `subtitle` in the first frontmatter block. A separate cover
  slide leaves a blank first page.
- **Quote a frontmatter value that holds `: `**, such as `title: 'Øvelse: vend bordet'`.
  Unquoted, YAML reads it as a mapping, not text, and the slide loses its title.
- **One HTML block per slide, with no blank lines inside it.** A blank line ends markdown's HTML
  mode and the rest of the slide renders as raw text.
- **No `<script>` in a slide**: it is ignored. Anything interactive or stateful is a Vue
  component in the deck's `components/<Name>.vue`, used as `<Name />`; Slidev picks it up by name.
  It takes its words from the slide (slot content, or literal text props), and marks each element
  that shows a text prop with `data-visual-prop="name"` (`name.N` for an item of a list), so the
  editor can save edits to it; an unmarked `string` or `string[]` prop stops the deck rendering.
- **Brand assets come from the theme**: `<SyvLogo />`, `<SyvCustomerLogo name="logo-NN" />`.
  The deck's own images go in its `public/` and are referenced as `/file.png`.
- **Colours and fonts are tokens** (`var(--accent)`, `var(--fg)`, `var(--font-display)`), never
  literals, so a slide renders in both presets.
- **Text is plain text or text with the inline formatting tags** `<strong>`, `<em>`, `<u>`, `<s>`
  and `<span style="font-size: …; color: …">`, written bare (no class or other attribute on
  them). The visual editor can edit and format that text (nav bar controls, Ctrl/Cmd+B/I/U,
  Ctrl/Cmd+Shift+X); any other child markup, such as a link or `<b>`, locks the element's text.
  A bullet list stays editable when it is a `<div>`'s whole content as one bare `<ul>` of bare
  `<li>` items without line breaks (`<div class="body-prose"><ul><li>…</li><li>…</li></ul></div>`);
  typing "- " at the start of a `<div>`'s text makes one.
- **A component that animates in JS** (`requestAnimationFrame`, timers) shows its end state
  when `useNav().isPrintMode` is true (import `useNav` from `@slidev/client`), so exports
  catch it finished. CSS animations and transitions need nothing: exports finish them.
- **Images from a prompt**: the editor's + menu → **Billede fra prompt** draws an image with
  the machine's own model and inserts it like an uploaded file (saved in the deck's
  `public/uploads/`). The model is set in `~/.config/prezzi/config.json`, never in the deck:
  `{ "image": { "provider": "huggingface" | "openai" | "elevenlabs", "key": "…", "url": "…", "model": "…" } }`
  (`url` and `model` optional; `openai` takes any OpenAI-compatible images API as `url`, and
  Hugging Face defaults to `Tongyi-MAI/Z-Image-Turbo`). `PREZZI_IMAGE_PROVIDER`, `_URL`,
  `_KEY` and `_MODEL` override the file. Never write or ask for the key in a deck file; point
  the user to that file instead.
- **Audience participation** (polls, word clouds, Q&A, quizzes answered from phones): the
  `Audience*` components around plain HTML, with `audience: true` in the headmatter.
  `references/audience.md` has the forms, the set-up and what is stored.
- **Layouts the theme has**: `default`, `cover`, `end`, `two-cols`, `section`, plus the blocks.
  Anything else falls back to Slidev's default theme with a light background that clashes.

## Voice

Danish first for Danish audiences. Short sentences, concrete numbers: lead with the figure and
explain it in one tight sentence. No marketing adjectives. Let slides breathe. Speaker notes
(`<!-- ... -->` at the end of a slide) are direction, not a script. Use soft hyphens
(`markeds&shy;størrelse`) in long Danish compounds that would overflow a column. These are
defaults; follow the person when they ask for something else.

## Presenting

A deck can be presented in its Holi tab. For a talk with a projector, the nav bar's pop-out
button (next to Export) opens a view in the default browser, at the current slide:
**Præsentationsvisning** (presenter view: notes, the next slide and the audience),
**Slides** (slides only, for the projector: drag the window there and make it fullscreen) or
**Noter** (only the notes, for a tablet). The views follow each other. The deck's server lives in
its Holi tab, so keep that tab open while presenting; if it closes, presenter view says so and
carries on when the tab is opened again.

For a deck with audience participation, presenter view opens the room in Øvelse and its panel,
above the notes, runs the session: **Gå live**, then next/previous only (a quiz starts on Next,
the end slide thanks the phones), and **Afslut nu**. **Test med telefon** in the deck's nav bar
tries the room before the talk. `references/audience.md` has the whole flow.

## Exporting and sharing a deck

The person exports from the deck itself: the download button in the deck's nav bar offers
**HTML** (one file that opens in any browser and keeps click steps, transitions and animated
components: the way to share a deck as it is presented), **PDF** (a page per slide), **PDF
med klik-trin** (a page per click step) and **PowerPoint** (each slide as an image, with its
speaker notes, for whoever needs a .pptx; it cannot be edited as slides). Holi then asks where
to save it. Point them there.

When they ask you to export instead, run Prezzi's CLI on the deck folder and write the file
where they want it, outside the deck folder:

```sh
PREZZI="$(holi community path prezzi)"
node "$PREZZI/packages/cli/bin/prezzi.mjs" export prezzis/<slug>.deck \
  --format html --output ~/Downloads/<name>.html
```

`--format` is `html`, `pdf`, `pptx` or `png`; `--with-clicks` gives pdf/png/pptx a page per
click step; `--range 3-10` exports only those slides (not html); `--without-notes` leaves
speaker notes out of the html. `node "$PREZZI/packages/cli/bin/prezzi.mjs"
--help` lists everything. HTML takes about half a minute and is typically 10–25 MB (images are
re-encoded to slide size); a PDF keeps images at full size.

## Checking how slides look

A successful edit is not evidence that a slide looks right. Render it and look:

```sh
PREZZI="$(holi community path prezzi)"
OUT="$(mktemp -d)"
node "$PREZZI/bin/holi-slidev.mjs" export prezzis/<slug>.deck/slides.md \
  --format png --output "$OUT" --range 3-5
```

This writes `1.png`, `2.png`, ... (2560x1440) for the slides in the range into `$OUT`, outside the
vault. Open them to check layout, overflow and alignment. "slide failed to load" lines for slides
outside the range are noise. Never write exports, `dist/` or PNGs inside the deck folder.

For a quick compile check of every slide (Vue parse errors, missing components):

```sh
node "$PREZZI/bin/holi-slidev.mjs" build prezzis/<slug>.deck/slides.md --out "$(mktemp -d)"
```

`holi community path prezzi` fails when Prezzi is not installed, allowed and set up on this
machine; say so and point the person to Settings, Plugins, Community plugins.

## When Prezzi itself is wrong

Some problems are not the deck's: a block that renders wrong in one preset, a layout or token the
theme lacks, the visual editor mangling `slides.md`, the engine failing on valid markdown. Those
belong to Prezzi, at **syv-ai/prezzi**. Problems with how Holi hosts it (the deck's tab, its
server not starting, installing or updating the plugin) belong to Holi, at **syv-ai/holi**.

When you find one:

1. Work around it in the deck where you can, and say that you did.
2. Tell the person what is wrong and that it is Prezzi's (or Holi's), and offer to file an issue.
   Only file it when they say yes.
3. File it with the GitHub CLI:

   ```sh
   gh issue create -R syv-ai/prezzi --title "<what is wrong, in a line>" --body-file <file>
   ```

   The body says what happened and what was expected, the smallest slide markup that shows it,
   the preset, and the Prezzi `version` and `commit` from `.holi/plugins/prezzi/manifest.json`.
   Attach nothing from the deck the person has not agreed to share.

Recurring patterns are Prezzi's too: when the same styling or markup appears on several slides,
or a new layout is being faked with nested divs, say so and offer to file it as a candidate
block or theme addition rather than copying it again.
