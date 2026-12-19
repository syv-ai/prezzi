---
name: prezzi-dev
description: >
  Use for work on the prezzi repository itself: @prezzi/core (the visual editor, audience
  participation, image generation, export, presenter views), the vendored Slidev engine, the
  prezzi CLI, the Holi plugin, and the example theme, blocks and decks. Covers where each kind
  of change belongs, the contract between core and themes, the editor's text rules, and how to
  verify a change by rendering slides.
---

# Working on prezzi

prezzi is [Slidev](https://sli.dev) with a visual editor that writes back to `slides.md`,
audience participation, image generation, one-click export and presenter views. It is
brand-neutral: any Slidev theme works. `AGENTS.md` has the architecture and commands; this
skill is the judgment that goes with them. For raw Slidev syntax, read the `slidev` skill.

## The parts

| Path | What it is | Who it is for |
| --- | --- | --- |
| `packages/core` (`@prezzi/core`) | The platform: a Slidev addon the engine loads for every deck | every deck, every theme |
| `packages/{slidev,client,parser,types}` | Slidev v52.16.0, vendored, with the edits in `UPSTREAM.md` | the engine |
| `packages/cli` (`@prezzi/cli`) | `prezzi`: run, export, build, scaffold | people and the Holi plugin |
| `examples/theme-syv` (`theme: syv`) | An example theme built on core's contract | people writing a theme |
| `examples/blocks` (`@syv/slidev-blocks`) | Example slide compositions for that theme | people writing blocks |
| `presentations/` | `_template` (the generic starter) and example decks | trying prezzi out |
| `holi/`, `bin/holi-*.mjs`, `holi-plugin.json` | The Holi plugin | Holi vaults |

Core never knows about a theme. A theme never reaches into core's internals: it uses the
contract below. The examples show the contract; they are not part of it.

## Decks do not live here

Real decks live with the material they belong to (in a Holi vault, as `<name>.deck` folders)
and open through the plugin. Never commit a customer deck, a customer's name or logo, or
material from a real talk. To check a change against a deck, use
`presentations/29-11-2026-prezzi-demo` (the example theme) or scaffold one with
`prezzi new "<title>" --theme <name>` (Slidev's `default` when no theme is given).

## Where a change belongs

| Need | Put it in |
| --- | --- |
| Editor, audience, export, image or presenter behaviour | `packages/core/setup/` |
| Editor UI (a control, a message) | `packages/core/custom-nav-controls.vue`, reading `editorUi` in `setup/visual-editor-ui.ts`; never a floating panel |
| A new kind of element in the + menu | one entry in `packages/core/setup/visual-elements.ts` |
| Behaviour on an element that keeps its text | a directive in `packages/core/directives/`, registered in `setup/main.ts` |
| Something a theme must be able to hook into | the contract: a `--prezzi-*` token, a `data-*` attribute or a helper in `packages/core/layout.ts`, documented in `packages/core/README.md` |
| A colour, layout or composition of one look | that theme (the example: `examples/theme-syv`, `examples/blocks`) |
| Engine behaviour core cannot reach from an addon | the vendored engine, with its `UPSTREAM.md` entry |

Prefer core over the engine. Engine edits make every upstream sync harder.

## The contract between core and themes

`packages/core/README.md` is the reference. In short:

- **Tokens.** Core draws its UI (outlines, handles, nav bar menus, audience elements) with
  `--prezzi-*` variables. Their defaults sit in `:where()` at zero specificity and follow
  Slidev's light/dark mode; a theme sets them on `:root` to its palette.
- **Frontmatter text.** A layout makes a frontmatter field editable by marking the element
  `data-frontmatter="<field>"`, styling it with `fieldStyle($frontmatter, '<field>')` and
  rendering it with `fieldHtml(...)` from `@prezzi/core/layout`. Slidev's own keys and the
  editor's `visual*` keys are refused (`isFrontmatterField` in `setup/visual-slides.ts`).
- **Chrome.** Theme chrome on content slides (a footer) carries `data-visual-ignore`.
- **Extension points.** Every root's `custom-nav-controls.vue`, `presenter-panel.vue`,
  `setup/main.ts`, `setup/vite-plugins.ts`, `styles/` and `components/` load side by side, so a
  theme adds its own controls and setup next to core's.
- **Starter.** A theme can ship `template/slides.md`; `prezzi new --theme <name>` uses it.

When core needs something new from themes, extend the contract, document it in
`packages/core/README.md`, and implement it in the example theme. Never test for a theme's
class names or layouts in core.

## The editor's text contract

Every word on a slide must be saveable from the browser. `references/authoring.md` is the
author-facing rule; the code side of it:

- Text is plain HTML text in `slides.md`, plus the inline tags in `setup/visual-inline.ts`.
  Adding a formatting option means adding it there, in the nav bar, and to `authoring.md`.
- The editor checks where text comes from before it allows typing (`setup/visual-source.ts`).
  Text from a `.vue` file, Markdown or anything not found in `slides.md` is locked and
  outlined. Never make text look editable unless an edit will save.
- A directive must not rewrite its element's text. Paint over it, as `countup.ts` does.
- A component shows a text prop only in an element marked `data-visual-prop="name"`
  (`name.N` for a list item). `setup/prop-text-check.ts`, run by the `prezzi-editable-prop-text`
  Vite plugin, fails any deck component that shows a `string` or `string[]` prop unmarked.

Name CSS classes with a prefix (`prezzi-…` in core, a block or theme prefix elsewhere). UnoCSS
turns bare short class names such as `pt`, `pl`, `pe` or `ms` into spacing utilities.

## The engine

`packages/{slidev,client,parser,types}` are Slidev v52.16.0, vendored. `UPSTREAM.md` holds
one entry per edited file describing its whole difference from upstream: update that entry in
the same commit as the change, and remove it when the file is back to upstream. Run
`pnpm engine:build` after editing `slidev`, `parser` or `types`; `client` is consumed as source.

## Verifying

`pnpm build` only proves a deck compiles. To know a slide looks right, render it:

```bash
cd presentations/29-11-2026-prezzi-demo
pnpm exec slidev export slides.md --format png --output "$OUT" --range 3-5
```

`$OUT` is a scratch directory outside the repo; it gets `1.png`, `2.png`, … at 2560×1440. Look
at them. For a change to core's look, check a deck on Slidev's default theme too, not only the
example theme, and both of its presets.

Run `pnpm test` for any change to core, the CLI, the engine or the release script; CI runs the
same command. The browser tests need `pnpm exec playwright install chromium` once; one of them
runs the editor on Slidev's default theme, which keeps core honest about not needing a theme.

## The Holi plugin

`holi-plugin.json` ships one skill to a vault's agent: `holi/skills/using-prezzi`. Its
`references/` links to this skill's `authoring.md` and `audience.md` and to the `slidev` skill,
and its `template.md` to `presentations/_template/slides.md`, so the rules have one source.
Change `references/` for a convention; change `holi/skills/using-prezzi/SKILL.md` only for what is
specific to a vault (where decks live, rendering, exporting, presenting, filing issues).

A change to anything the plugin ships (`packages/`, `examples/`, `holi/`, `bin/`, the skills)
needs a `version` bump in `holi-plugin.json`; merging the bump to `main` tags the release.

## References

- `references/authoring.md`: how to write a slide the editor can edit. Read it before writing
  or reviewing any slide.
- `references/audience.md`: polls, word clouds, Q&A and quizzes from phones.
- `packages/core/README.md`: what core does and the contract a theme implements.
- `examples/theme-syv/README.md` and `examples/blocks/docs/README.md`: the example theme and
  its blocks, with the HTML for each block.
