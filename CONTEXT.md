# Glossary

Canonical terms for prezzi. Keep this file a glossary only.

## deck

A folder with a `slides.md`. Real decks live outside this repository (in a Holi vault, as
`<name>.deck`); `presentations/` holds only the starter and example decks, each a workspace
named `@prezzi-deck/<slug>`. `prezzi dev|export|build` take a deck's name or any deck folder.

## engine

Slidev v52.16.0, vendored as `packages/{slidev,client,parser,types}`. `UPSTREAM.md` lists every
file that differs from upstream.

## core

`@prezzi/core` (`packages/core`): prezzi's platform, a Slidev addon the engine loads for every
deck. It holds the visual editor, audience participation, image generation, export, presenter
views and the `v-countup` directive. It knows nothing about any theme.

## contract

What a theme uses to fit core: `--prezzi-*` tokens, `data-frontmatter` with the helpers in
`@prezzi/core/layout`, `data-visual-ignore`, the side-by-side extension points, and an optional
`template/slides.md`. Documented in `packages/core/README.md`.

## token

A CSS variable. Core's are `--prezzi-*` (with defaults that follow light/dark); a theme sets
them to its own palette. The example theme also has its own semantic tokens (`--bg`, `--fg`,
`--accent`, …) that change per preset.

## frontmatter field

Text a layout shows from a slide's frontmatter (a cover's title). It is editable when the
layout marks the element `data-frontmatter="<field>"`; the edit is saved to that field.

## starter

The `slides.md` a new deck begins from: `presentations/_template` (generic, any theme), or a
theme's own `template/slides.md` when it ships one.

## scaffolder

`prezzi new` (also `pnpm new`), in `packages/cli/lib/create-deck.mjs`. It copies the starter
into `presentations/DD-MM-YYYY-<name>`, fills its placeholders and runs `pnpm install`.

## example theme

`examples/theme-syv` (`theme: syv`): a full theme on the contract, to learn from and copy.

## preset

A visual variant of the example theme, switched live: **night** (charcoal, Raleway, teal) and
**paper** (cream, Fraunces). Chosen with `themeConfig.preset` or the theme's nav toggle.

## primitive

A CSS class of the example theme used inline in slides (`.eyebrow`, `.body-prose`, `.chip`, …).
Primitives use tokens, so they work in either preset.

## block

A slide composition from `examples/blocks` (`@syv/slidev-blocks`), built for the example theme.
Each has an HTML form (global CSS on a `frame-shell` slide, editable) and a legacy layout form
(`layout: <block>` frontmatter, not editable). `examples/blocks/docs/README.md` is the catalogue.

## family / variant

Blocks grouped around one idea (cover, section, stat) are a family; each member (`cover-classic`,
`cover-centered`) is a variant with its own layout file.

## SlideFrame / frame-shell

The example theme's slide skeleton: a title zone, a content zone that centres its content, and
the footer. `SlideFrame.vue` is the component the block layouts use; `frame-shell` is the same
structure as classes for HTML slides.

## brand chrome

The example theme's identity components: `<SyvLogo>` (picks the logo for the preset) and
`<SyvFooter>` (page number, source, logo).
