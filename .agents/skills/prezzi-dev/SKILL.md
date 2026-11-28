---
name: prezzi-dev
description: >
  Use for work on the prezzi repository itself: the Syv theme, the slide blocks, the visual
  editor, theme directives, the prezzi CLI, the vendored Slidev engine, the Holi plugin and the
  example decks. Covers where each kind of change belongs, the editor's text contract, how to
  promote a slide pattern to a block, and how to verify a change by rendering slides.
---

# Working on prezzi

prezzi is Syv.ai's slide tool: a vendored [Slidev](https://sli.dev) engine, a theme with two
presets, a set of slide blocks, a visual editor that writes back to `slides.md`, a CLI, and a
Holi plugin. `AGENTS.md` has the architecture and commands; this skill is the judgment that
goes with them. For raw Slidev syntax, read the `slidev` skill.

## Decks do not live here

Real decks live with the material they belong to, in the author's Holi vault (or any folder),
and open through the Holi plugin. This repository holds only:

- `presentations/_template/`, the scaffold (also the vault skill's `template.md`), and
- example decks that show prezzi itself, such as `presentations/29-11-2026-prezzi-demo/`.

Never commit a customer deck, a customer's name or logo, or material from a real talk. When a
change needs a deck to check against, use the demo deck or scaffold an example with
`pnpm new -- <DD-MM-YYYY-slug> "<Title>" --preset=night|paper`, then `pnpm install`.

## Where a change belongs

| Need | Put it in |
| --- | --- |
| A colour, size or font used across slides | a semantic token in `packages/theme-syv/styles/tokens.css`, defined in both the night (`:root, :root[data-preset="night"]`) and paper (`:root[data-preset="paper"]`) blocks |
| A visual primitive shared by blocks (frames, rules, chips) | `packages/theme-syv/styles/primitives.css` |
| A slide composition used on many slides | a block (see below) |
| Behaviour on an element that keeps its text | a directive in `packages/theme-syv/directives/`, registered in `setup/main.ts` |
| A graphic computed from data, or a stateful mockup | a component, taking its text from `slides.md` |
| A new kind of element in the editor's + menu | one entry in `packages/theme-syv/setup/visual-elements.ts` |
| Editor UI (a control, a message) | `packages/theme-syv/custom-nav-controls.vue`, reading `editorUi` in `setup/visual-editor-ui.ts`; never a floating panel |
| A theme layout | `packages/theme-syv/layouts/<name>.vue`, wrapped in `<div class="slidev-layout <name>">`, with `<SyvFooter />` if it shows page numbers |
| Something one deck needs and no other will | that deck |

When a request would inline what belongs in the theme (the same `<style>` on several slides,
hard-coded colours, a layout faked with nested divs), say so and offer to put it in the right
place. Don't silently refactor in either direction.

## The editor's text contract

Every word on a slide must be saveable from the browser. `references/authoring.md` is the
author-facing rule; the code side of it is:

- Text is plain HTML text in `slides.md`, plus the inline tags in `setup/visual-inline.ts`.
  Adding a formatting option means adding it there, in the nav bar, and to `authoring.md`.
- The editor checks where text comes from before it allows typing
  (`setup/visual-source.ts`). Text from a `.vue` file, Markdown or anything not found in
  `slides.md` is locked and outlined. Never make text look editable unless an edit will save.
- A directive must not rewrite its element's text. Paint over it, as `countup.ts` does.
- A component shows a text prop only in an element marked `data-visual-prop="name"`
  (`name.N` for a list item). `setup/prop-text-check.ts`, run by the `syv-editable-prop-text`
  Vite plugin, fails any deck component that shows a `string` or `string[]` prop unmarked.

## Blocks

Blocks are slide compositions: global CSS in `packages/blocks/styles/` that makes a
`frame-shell` slide look like the block, plus a legacy layout in `packages/blocks/layouts/`.
New slides use the HTML form; the layouts remain for older decks and for the blocks without an
HTML form yet (case-card, customer-logos, quadrant-2x2, miro-board, plots).

To promote a recurring pattern to a block:

1. Write its CSS against semantic tokens only, so it renders in both presets.
2. Write the HTML form: a `frame-shell` slide with the block's classes, every text alone in its
   element, no blank lines.
3. Add its page under `references/blocks/` (purpose, HTML, knobs, limits) and its row in
   `references/blocks/README.md`.
4. Add a slide using it to the demo deck.
5. Render the slide in both presets and look at it.

Name block classes with a block prefix (`compare-col`, not `col`). UnoCSS turns bare short
class names such as `pt`, `pl`, `pe` or `ms` into spacing utilities.

## The engine

`packages/{slidev,client,parser,types}` are Slidev v52.16.0, vendored. `UPSTREAM.md` holds
one entry per edited file describing its whole difference from upstream: update that entry in
the same commit as the change, and remove it when the file is back to upstream. Run
`pnpm engine:build` after editing `slidev`, `parser` or `types`; `client` is consumed as
source. Prefer a change in the theme over one in the engine.

The theme's `styles/index.ts` imports five stylesheets in a fixed order (`AGENTS.md` lists
them). Without Slidev's two base sheets first, fonts fall back to serif and layouts break.

Legacy `--syv-*` token aliases exist for older decks. Keep them; don't use them in new code.

## Verifying

`pnpm build` only proves the deck compiles. To know a slide looks right, render it:

```bash
cd presentations/29-11-2026-prezzi-demo
pnpm exec slidev export slides.md --format png --output "$OUT" --range 3-5
```

`$OUT` is a scratch directory outside the repo; it gets `1.png`, `2.png`, … at 2560×1440. Look
at them. For a theme or block change, check both presets by flipping `themeConfig.preset`.

Tests (run these for any change to the editor, CLI, engine or release script):

```bash
node --test packages/theme-syv/setup/*.test.mjs packages/theme-syv/setup/*.test.ts \
  packages/theme-syv/test/*.test.mjs packages/cli/test/*.test.mjs \
  packages/slidev/node/vite/*.test.ts scripts/holi-release.test.mjs
```

The browser tests need `pnpm exec playwright install chromium` once.

## The Holi plugin

`holi-plugin.json` ships two skills to a vault's agent: `holi/skills/prezzi` and
`.agents/skills/slidev`. The vault skill's `references` and `template.md` are symlinks into this
skill and `presentations/_template/`, so the authoring rules and the block catalogue have one
source. When you change a convention, change `references/` and both skills read it. Change
`holi/skills/prezzi/SKILL.md` only for what is specific to a vault (where decks live,
rendering, exporting, presenting, filing issues).

A change to anything the plugin ships needs a `version` bump in `holi-plugin.json`; merging
the bump to `main` tags the release.

## References

- `references/authoring.md`: how to write a slide the editor can edit. Read it before writing
  or reviewing any slide, including the demo deck's.
- `references/blocks/README.md`: the block catalogue, with the HTML for each block.
- `references/audience.md`: polls, word clouds, Q&A and quizzes from phones.
