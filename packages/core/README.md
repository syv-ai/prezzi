# @prezzi/core

prezzi's platform, as a [Slidev addon](https://sli.dev/guide/write-addon). The prezzi engine
loads it for every deck (`packages/slidev/node/integrations/addons.ts`), so a deck neither
declares nor installs it, and it works with any theme:

- **the visual editor**: select, edit, move, resize, rotate and format slide text in the
  browser, saved back to `slides.md`;
- **audience participation**: polls, word clouds, Q&A and quizzes answered from phones;
- **images**: upload one, or draw one from a prompt with the machine's own image model;
- **export** from the nav bar: HTML, PDF, PDF with click steps, PowerPoint;
- **presenter views**: presenter view, a slides-only stage view and notes, in other windows;
- the `v-countup` directive.

## Language

prezzi's own text (the editor, presenter view, the audience elements on slides) is English by
default. A deck picks another language with `language:` in its headmatter; a machine sets its
own default with `{ "language": "da" }` in `~/.config/prezzi/config.json` (or
`PREZZI_LANGUAGE=da`). The deck wins over the machine. Supported: `en`, `da`.

The messages are typed objects in `i18n/` (`en.ts` is the source of truth). To add a language,
copy `da.ts` to `<code>.ts`, translate it (the type check fails on a missing key), and register
it in `i18n/index.ts`. Code reads the active messages through `t` from `i18n/index.ts`, at the
moment the text is shown, never at module load.

## For theme authors: the contract

A theme does not need to do anything for core to work. To make core match the theme, and to
make the theme's own layouts editable, it uses these hooks. The example theme
(`examples/theme-syv`) implements all of them.

### Tokens

Core draws its own UI (selection outlines, handles, guides, the nav bar's menus and messages,
the audience elements) with these variables. Their defaults (`styles/index.css`) sit in
`:where()` at zero specificity and follow Slidev's light/dark mode, so a theme overrides them
by setting them on `:root`:

| Token | Used for |
| --- | --- |
| `--prezzi-bg`, `--prezzi-fg` | background and ink |
| `--prezzi-muted`, `--prezzi-subtitle` | secondary text |
| `--prezzi-accent` | selection, focus, highlights; defaults to `--slidev-theme-primary` |
| `--prezzi-surface`, `--prezzi-surface-strong` | panels and hovered items |
| `--prezzi-rule` | lines and borders |
| `--prezzi-danger` | errors |
| `--prezzi-font-display` | display text in audience elements |
| `--prezzi-chrome-surface`, `--prezzi-chrome-fg` | the nav bar and its menus |

```css
:root {
  --prezzi-accent: var(--my-theme-accent);
  --prezzi-fg: var(--my-theme-ink);
}
```

The editor's colour menu writes `var(--prezzi-accent)` and friends into slide text, so a
coloured word follows whatever theme the deck uses.

### Editable frontmatter text

The editor edits HTML on the `default` layout by itself. A theme's other layouts show text from
frontmatter (a cover's title); a layout makes such a field editable by marking the element and
using two helpers from `@prezzi/core/layout`:

```vue
<script setup lang="ts">
import { fieldHtml, fieldStyle } from '@prezzi/core/layout'
</script>

<template>
  <div class="slidev-layout cover">
    <!-- fieldHtml lets only escaped text and the inline formatting tags reach v-html. -->
    <h1 data-frontmatter="title" :style="fieldStyle($frontmatter, 'title')" v-html="fieldHtml($frontmatter.title)" />
  </div>
</template>
```

- `data-frontmatter="<field>"`: the editor saves edits to that field of the slide's
  frontmatter. Any plain key works (`title`, `subtitle`, `chip`, `tagline`); Slidev's own keys
  (`layout`, `src`, `hide`, …) and the editor's `visual*` keys are refused, as is a field that
  holds structured data.
- `fieldStyle($frontmatter, field)`: where the editor moved, scaled, rotated or resized the
  element (kept in frontmatter as `visualPos`, `visualScale`, `visualRotate`, `visualWidth`).
- `fieldHtml(value)`: the field as escaped text plus the inline formatting tags the editor
  writes. `fieldText(value)` is the same as plain text, for counting characters.
- `hasSlotContent(vnodes)`: whether a slot shows anything, for layouts that fall back to
  frontmatter when the slide has no body.

### Chrome

Mark theme chrome that sits on content slides (a footer, a page number) with
`data-visual-ignore`, so the editor never offers it for editing.

### A slide skeleton

When a slide's only top-level element is a positioned container (its computed `position` is
not `static`, as the example theme's `frame-shell` is), the + menu puts new elements inside it,
placed relative to its box. Otherwise they go at the top level of the slide. A theme gets this
by positioning its skeleton; nothing to declare.

### Extension points

Slidev loads these from every root (theme, addons, deck) side by side, so a theme adds its own
next to core's:

- `custom-nav-controls.vue`: controls in the nav bar (the example theme's preset toggle);
- `presenter-panel.vue`: a panel above the notes in presenter view (core's runs the audience);
- `setup/main.ts`, `setup/vite-plugins.ts`, `styles/`, `components/`, `layouts/`.

### A starter deck

A theme can ship `template/slides.md`. `prezzi new --theme <name>` starts the deck from it
instead of the generic starter; `__TEMPLATE_TITLE__`, `__TEMPLATE_SUBTITLE__` (YAML strings)
and `__TEMPLATE_THEME__` are filled in.

## The visual editor

In the dev server, click an element to select it, or press and drag to move it in one gesture.
Click selected source-backed HTML text again to type in it; while typing, dragging inside the
text selects characters, as in a text field, and the element moves by its border (the move
cursor shows along its edges and corners). Drag a dot around a selected element to resize it,
keeping the opposite edge or corner in place. Moving and resizing line up with the slide and
with other elements. The editor has one key, Cmd on a Mac and Ctrl elsewhere: hold it while
dragging to stop things lining up, or hold it to show a rotation pin above the selection and
drag the pin to rotate. Rotation snaps within 6° of each 45° step.

Changes save on release or after a short typing pause, to the deck's `slides.md`, with
source-revision checks: a conflict keeps the draft instead of overwriting it. Undo and redo
appear after an edit (Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y); history lasts for the browser
session and refuses to revert when the file changed outside the editor.

**Slide order.** In the slides overview (`o`), drag a slide to a new place; a bar marks where it
lands. From the keyboard, Alt/Option+Left/Right moves the highlighted slide one place and
Alt/Option+Up/Down one row; the highlight goes with it. Drawings go with their slide too. The
move cuts the slide out of `slides.md` with its frontmatter and notes and pastes it back
unchanged, and it takes part in undo and redo. A hidden slide travels with the slide before it.
The first slide holds the headmatter and stays first, and slides imported with `src:` stay with
their import.

**What can be edited.** Raw HTML on `default` slides: text, gestures, and copy, paste and
duplicate (Ctrl/Cmd+C/V/D). Frontmatter text that a layout marks with `data-frontmatter`: text
and gestures. Plain Markdown headings and paragraphs can be copied and duplicated, not edited.
Text a `.vue` file renders is locked, unless the component marks a text prop with
`data-visual-prop` (then the edit is saved to the prop in `slides.md`). Copies carry a
session-specific marker on the clipboard, not HTML, and paste the verified source; text-range
copy and paste stay native. Structural edits and gestures take part in undo and redo.

**Formatting.** Select characters and use the nav bar's bold, italic, underline and
strikethrough buttons or Ctrl/Cmd+B, I, U and Ctrl/Cmd+Shift+X; the size and colour menu sets a
font size or a colour (prezzi tokens, or any colour from the picker). A caret formats the word
it is in; text that is selected but not typed into is formatted as a whole. The editor writes
bare `<strong>`, `<em>`, `<u>`, `<s>` and `<span style="font-size: …; color: …">`
(`setup/visual-inline.ts`) and edits text that already holds them; text holding any other
markup stays locked, so a save never drops a tag it does not show. Paste is plain text.

**The + menu** adds the kinds in `setup/visual-elements.ts`, written to `slides.md` as HTML
marked `data-visual-inserted="<kind>"`: a textbox, an image file, an image from a prompt and the
audience elements. **Image from prompt** sends the prompt to the dev server
(`POST /__prezzi_image`), which calls the machine's image model (`image` in
`~/.config/prezzi/config.json`, or `PREZZI_IMAGE_*`; the Hugging Face, OpenAI-compatible and
ElevenLabs adapters are in `setup/image-generate.ts`), checks the answer like an upload and
saves it to `public/uploads/`. The loopback-only server caps concurrent generations and expires
generated files that are never inserted. The key never reaches the page.

The editor has one UI surface: Slidev's nav bar, rendered by `custom-nav-controls.vue` from the
shared `editorUi` store (`setup/visual-editor-ui.ts`). The canvas keeps only what belongs to the
selection: outlines and handles.

## Presenting from other windows

The nav bar's pop-out button opens presenter view, the stage view or the notes at the current
slide with `window.open` (in Holi, in the default browser). Addresses come from `setup/views.ts`.
The stage view is any slide with `?stage`: `setup/main.ts` marks `<html data-prezzi-stage>` and
skips the editor, and `styles/index.css` hides the nav bar and, after 2 s without movement, the
cursor. `setup/server-banner.ts` warns in presenter view when the dev server goes away.

## Holi entry installation proof

Holi starts the dev server with `HOLI_RENDER_BRIDGE_SCRIPT` set to an explicit
absolute filesystem path to its browser ES module. The file must contain no secrets;
core reads only that asset at startup and serves it as
`virtual:prezzi-holi-render-reporter`, not through a filesystem endpoint. Use a
self-contained module or same-origin absolute imports, not asset-relative imports.
The module exports:

```ts
createRenderSourceReporter(): {
  pending(renderGeneration: number): void
  installed(value: { renderGeneration: number; fingerprint: string }): void
  failed(renderGeneration: number): void
  dispose(): void
}
```

The host module owns nonce negotiation and transport. Core calls it with positive,
monotonic client generations and lowercase SHA-256 fingerprints of the exact entry
snapshot's UTF-8 bytes, including CRLF and Unicode. Installation comes from the
current active slide's compiled module after its Vue subtree settles, not iframe
load, a file read, an HTTP save response, or an outer wrapper. All entry edits,
including comments-only edits, invalidate loaded slides; editor-held updates cannot
report the new fingerprint until released and actually installed. The internal
`/__prezzi_render_source_events` stream announces invalidation independently of
pending HMR imports and contains no entry contents.

Compilation/runtime failures and unresolved imports cannot report installation.
Errors and loss of the source-event stream fail closed. The fingerprint covers
**only the entry**, not imported Markdown, assets, siblings, animations, or arbitrary
work scheduled after Vue settles. Without the host asset, ordinary Prezzi dev,
build, and export need no Holi integration. See
[the design decision](../../docs/adr/0001-entry-render-source-proof.md).

## Export

In the dev server the nav bar's export menu asks the server (`/__prezzi_export`, local requests
carrying `x-prezzi-export: 1` only) to run `prezzi export` on the deck, one export at a time into
a temporary folder, and answers with the file as a download.

## Audience participation

`AudiencePoll`, `AudienceCloud`, `AudienceQA`, `AudienceQuiz`, `AudienceLeaderboard` and
`AudienceJoin` let the audience answer from their phones through a relay
([syv-ai/join](https://github.com/syv-ai/join)); the charts they draw with (`BarChart`,
`WordCloud`, `RankedList`) take data only and work on any slide. The dev-server side is
`setup/audience-plugin.ts` (session in `audience-session.ts`, results rules in
`audience-results.ts`, files in `audience-store.ts`); the browser side is `setup/audience-ui.ts`
and `setup/use-audience-element.ts`. Presenter view's panel (`presenter-panel.vue`) runs the
talk; the editing view's nav-bar status and **Test with phone** are `audience-nav-controls.vue`.
The author's guide is `.agents/skills/prezzi-dev/references/audience.md`.

## Tests

`pnpm test` from the repository root. The browser tests need
`pnpm exec playwright install chromium` once; `test/visual-editor-browser.test.mjs` runs the
editor on Slidev's default theme, so core stays independent of any theme.
