---
name: prezzi
description: >
  Use for any work on slide decks in this vault: a folder ending in .deck holding a slides.md,
  opened by the Prezzi plugin as a live deck. Covers creating a deck, writing slides the visual
  editor can edit, rendering slides to check them, exporting and presenting, and reporting
  problems with Prezzi itself to its repository (syv-ai/prezzi).
---

# Prezzi decks in a Holi vault

A deck is a folder named `<name>.deck` with a `slides.md` in it, plus whatever the deck uses:
`public/` for images, `components/` for Vue components, `style.css`. Holi shows the folder as
one document and opens it as the live deck, served by the Prezzi plugin with the Syv theme, the
blocks and the visual editor. Edits made in the editor are written to `slides.md` and sync like
any other file, so read the file again before you change it, and change only what you mean to.

Prezzi is [syv-ai/prezzi](https://github.com/syv-ai/prezzi). The version this vault runs is
pinned in `.holi/plugins/prezzi/manifest.json` (`version` and `commit`).

- **Writing slides**: `references/authoring.md`. Read it before writing or changing a slide.
- **Blocks** (agenda, compare, stats, steps, quotes, …): `references/blocks/README.md`, with
  the HTML for each.
- **Audience participation**: `references/audience.md`.
- **Slidev syntax**: the `slidev` skill.

## Where decks live

A deck lives with the material it belongs to, such as a customer's folder, named
`DD-MM-YYYY-<short-kebab>.deck` after the date of the talk. Look at where the vault already
keeps its `.deck` folders and follow that. Ask for the date, the name and the place when they
are not clear; do not invent them.

## Creating a deck

1. Make the folder `<place>/<slug>.deck/` and copy `template.md` (beside this skill) to
   `slides.md` in it.
2. Fill the placeholders: `__TEMPLATE_TITLE__` and `__TEMPLATE_SUBTITLE__` (keep them as
   double-quoted strings), `__TEMPLATE_PRESET__` (`paper` or `night`) and
   `__TEMPLATE_COLORSCHEMA__` (`light` for paper, `dark` for night). Ask which preset if the
   person has not said.
3. Replace the template's example slides with the deck's own.
4. Tell the person it is ready: clicking the deck in the file tree opens it.

There is no install step: the theme and blocks come from the plugin. Do not add a
`package.json` or `node_modules` to a deck.

## Checking how slides look

A successful edit is not evidence that a slide looks right. Render the slides you changed and
look at them:

```sh
PREZZI="$(holi community path prezzi)"
OUT="$(mktemp -d)"
node "$PREZZI/bin/holi-slidev.mjs" export <place>/<slug>.deck/slides.md \
  --format png --output "$OUT" --range 3-5
```

This writes `1.png`, `2.png`, … (2560×1440) for the slides in the range into `$OUT`, outside
the vault. Check overflow, alignment and that nothing renders as raw text. "slide failed to
load" lines for slides outside the range are noise. Never write exports, `dist/` or PNGs inside
the deck folder.

For a quick compile check of every slide (Vue parse errors, missing components):

```sh
node "$PREZZI/bin/holi-slidev.mjs" build <place>/<slug>.deck/slides.md --out "$(mktemp -d)"
```

`holi community path prezzi` fails when Prezzi is not installed, allowed and set up on this
machine. Say so and point the person to Settings → Plugins → Community plugins.

## Exporting and sharing

The person exports from the deck itself: the download button in the nav bar offers **HTML**
(one file that keeps click steps, transitions and animations; the way to share a deck as
presented), **PDF** (a page per slide), **PDF med klik-trin** (a page per click step) and
**PowerPoint** (each slide as an image with its notes; not editable as slides). Holi asks where
to save it.

When they ask you to export, run the CLI on the deck folder and write the file where they want
it, outside the deck:

```sh
PREZZI="$(holi community path prezzi)"
node "$PREZZI/packages/cli/bin/prezzi.mjs" export <place>/<slug>.deck \
  --format html --output ~/Downloads/<name>.html
```

`--format` is `html`, `pdf`, `pptx` or `png`; `--with-clicks` gives pdf, png and pptx a page per
click step; `--range 3-10` exports only those slides (not html); `--without-notes` leaves notes
out of the html. `prezzi.mjs --help` lists the rest. HTML takes about half a minute and is
typically 10–25 MB.

## Presenting

A deck can be presented from its Holi tab. For a projector, the nav bar's pop-out button opens a
view in the default browser at the current slide: **Præsentationsvisning** (presenter view:
notes, next slide, audience), **Slides** (slides only: drag the window to the projector and make
it fullscreen) or **Noter** (notes only, for a tablet). The views follow each other. The deck's
server lives in its Holi tab, so that tab must stay open; if it closes, presenter view says so and
carries on when it is opened again.

For a deck with audience participation, presenter view opens the room and runs the session; see
`references/audience.md`.

## When Prezzi itself is wrong

Some problems are not the deck's: a block that renders wrong in one preset, a token or layout
the theme lacks, the editor mangling `slides.md`, the engine failing on valid markdown. Those
belong to Prezzi, at **syv-ai/prezzi**. Problems with how Holi hosts it (the deck's tab, its
server not starting, installing or updating the plugin) belong to Holi, at **syv-ai/holi**.

1. Work around it in the deck where you can, and say that you did.
2. Tell the person what is wrong and whose it is, and offer to file an issue. File only when
   they say yes.
3. File it with the GitHub CLI:

   ```sh
   gh issue create -R syv-ai/prezzi --title "<what is wrong, in a line>" --body-file <file>
   ```

   The body says what happened and what was expected, the smallest slide markup that shows it,
   the preset, and the Prezzi `version` and `commit` from the manifest. Prezzi is a public
   repository: include nothing from the deck (names, customers, figures, images) that the
   person has not agreed to publish, and reduce the markup to neutral text.

Recurring patterns are Prezzi's too. When the same styling or markup appears on several slides,
or a layout is being faked with nested divs, say so and offer to file it as a candidate block.
