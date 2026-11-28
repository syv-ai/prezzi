# Glossary

Canonical terms for prezzi. Keep this file a glossary only: use
plans and implementation notes elsewhere.

## workspace

The pnpm workspace includes `packages/*` and active decks matching
`presentations/[!_]*`, as defined in `pnpm-workspace.yaml`. The starter scaffold at
`presentations/_template/` is not a workspace member.

## deck

A folder with a `slides.md` that uses the Syv theme. In this repository, decks are
examples in `presentations/<slug>/`: run one with `DECK=<slug> pnpm dev`, build it with
`DECK=<slug> pnpm build`, or export it with `DECK=<slug> pnpm export`. Real decks live
elsewhere, typically as `<name>.deck` folders in a Holi vault.

## scaffolder

`scripts/new-deck.mjs`, invoked with `pnpm new -- <slug> "<title>" "<subtitle>"
--preset=paper|night`. It copies `presentations/_template/`, substitutes its
placeholders, and requires a slug in `DD-MM-YYYY-<lowercase-kebab>` form. Run `pnpm
install` afterwards so pnpm links the new workspace.

## theme

The `slidev-theme-syv` package at `packages/theme-syv/`. It owns the visual language:
tokens, presets, primitives, brand chrome, and the `default`, `cover`, `end`,
`section`, and `two-cols` layouts.

## preset

A complete visual variant of the theme — palette, typeface, and mood, not just a color
scheme. Two presets exist:

- **paper** — cream background, Fraunces serif, editorial magazine feel.
- **night** — dark charcoal background, Raleway sans, teal accent, tech-consultancy
  feel.

A deck selects its preset in slide headmatter:

```yaml
themeConfig:
  preset: paper   # or: night
```

Default when unspecified: `night` (backward compatible with existing decks).

The theme sets `data-preset="paper"` (or `"night"`) on the root element; preset-
specific CSS scopes via `[data-preset="paper"] …` selectors.

## token

A semantic CSS variable defined per-preset. Blocks and primitives reference tokens;
they never use raw colors or font names. Examples: `--bg`, `--fg`, `--accent`,
`--muted`, `--rule`, `--font-display`, `--font-body`, `--font-mono`.

## primitive

An editorial CSS class living in `packages/theme-syv/`, used inline in slide markdown.
Examples: `.eyebrow`, `.display-title`, `.body-prose`, `.body-muted`, `.rule-left`,
`.chip`, `.tabular accent`, and `.section-marker`. Primitives reference tokens, so
they look right in either preset.

## block

A slide-level pattern shipped in the `@syv/slidev-blocks` package at
`packages/blocks/`. A block is global CSS that makes a `frame-shell` slide written
as inline HTML look like the block; that HTML form is what slides use, because the
visual editor can edit it. Each block also has a legacy Slidev layout driven by
frontmatter, kept for older decks and for the few blocks without an HTML form yet.

A deck enables blocks by declaring the package as a Slidev addon in headmatter:

```yaml
addons:
  - '@syv/slidev-blocks'
```

## family

A group of related block variants centered on one concept, such as `cover`. The
catalogue in `.agents/skills/prezzi-dev/references/blocks/` gives each family one
page; layout names in Slidev are flat with hyphens.

## variant

A single block within a family. For example, the `cover` family ships `cover-classic`
and `cover-centered`. Each variant is its own Slidev layout file and is internally
self-contained.

## strict parity

Every block must render correctly under both presets out of the box. A block is not
complete until it looks polished in `paper` and `night`. Blocks reference tokens
rather than baking in colors or fonts.

## brand chrome

Vue components in `packages/theme-syv/` that render Syv identity surfaces:
`<SyvLogo>` and `<SyvFooter>`. Customer logos are deck images, not theme assets. Chrome is distinct from blocks:
chrome lives in the theme, while blocks live in `packages/blocks/`.

## SlideFrame

The Vue component at `packages/theme-syv/components/SlideFrame.vue` that provides
universal slide chrome for content layouts. It has three zones:

- **Title zone** (optional) — eyebrow, title, and subtitle from props.
- **Content zone** — fills the remaining space and vertically centers its slot.
- **Footer zone** — rendered by `<SyvFooter>` with optional source, page number, and
  logo.

Props are `title?`, `subtitle?`, `eyebrow?`, and `source?`. Block layouts pass these
from `$frontmatter` and slot in their unique content. Cover and end-of-deck slides do
not use SlideFrame.

## content layout

A Slidev layout for a slide that is not a cover or end. It uses [[SlideFrame]] and the
title-content-footer rhythm above. Current block families include `agenda`, `section`,
`stat`, and `question`; the cover family is the only block family that is not a
content layout because it has its own grid.
