# Glossary

Canonical terms for Prezzi. Keep this file a glossary only — no implementation details, no plans, no scratch notes.

## theme

The `slidev-theme-syv` package at `shared/themes/syv/`. Owns the visual language: tokens, presets, primitives, brand chrome, and the base layouts (`default`, `end`).

## preset

A complete visual variant of the theme — palette, typeface, and mood, not just a color scheme. Two presets exist:

- **paper** — cream background, Fraunces serif, editorial magazine feel.
- **night** — dark charcoal background, Raleway sans, teal accent, tech-consultancy feel.

A deck selects its preset in slide headmatter:

```yaml
themeConfig:
  preset: paper   # or: night
```

Default when unspecified: `night` (backward compatible with existing decks).

The theme sets `data-preset="paper"` (or `"night"`) on the root element; preset-specific CSS scopes via `[data-preset="paper"] …` selectors.

## token

A semantic CSS variable defined per-preset. Blocks and primitives reference tokens; they never use raw colors or font names. Examples: `--bg`, `--fg`, `--accent`, `--muted`, `--rule`, `--font-display`, `--font-body`, `--font-mono`.

## primitive

An editorial CSS class living in the theme, used inline in slide markdown. Examples: `.eyebrow`, `.display-title`, `.body-prose`, `.body-muted`, `.rule-left`, `.chip`, `.tabular accent`, `.section-marker`. Primitives reference tokens, so they look right in either preset.

## block

A slide-level pattern shipped in the `@syv/slidev-blocks` package at `shared/blocks/`. Mostly implemented as Slidev **layouts** with frontmatter-driven data; Vue components are reserved for the rare cases that need reactivity inside slide content.

A deck enables blocks by declaring the package as a Slidev addon in headmatter:

```yaml
addons:
  - '@syv/slidev-blocks'
```

## family

A group of related block variants centered on a single concept (e.g. `agenda`). The catalog (in the `syv-presentations` skill) groups blocks by family; layout names in Slidev are flat with hyphens.

## variant

A single block within a family. Example: the `agenda` family ships three variants — `agenda-time`, `agenda-numbered`, `agenda-rows`. Each variant is its own Slidev layout file, internally self-contained (no shared Vue components between siblings).

## strict parity

Every block must render correctly under both presets out of the box. A block is not "done" until it looks polished in `paper` *and* `night`. This is enforced by blocks referencing tokens rather than baking in colors or fonts.

## brand chrome

Vue components in the theme that render Syv identity surfaces: `<SyvLogo>` (preset-aware: serves the right logo asset for the active preset), `<SyvCustomerLogo>`, `<SyvFooter>`. Distinct from blocks — chrome lives in the theme, blocks live separately.

## SlideFrame

The Vue component at `shared/themes/syv/components/SlideFrame.vue` that provides the universal slide chrome for content layouts. Three zones:

- Title zone (optional) — sits at the top of the body. Renders an eyebrow (above the title), title, and subtitle from props.
- Content zone — fills the remaining space and vertically centers its slot content.
- Footer zone — rendered by `<SyvFooter>` with optional source line, page number, and logo.

Props: `title?`, `subtitle?`, `eyebrow?`, `source?`. Block layouts pass these from `$frontmatter` and slot in their unique content. Cover layouts and end-of-deck slides do not use SlideFrame.

## content layout

A Slidev layout for a slide that is not a cover or end. Always uses [[SlideFrame]]. Has the title-content-footer rhythm above. The four families currently shipped are [[agenda]], section, stat, question; the cover family is the only block family that is not a content layout (it has its own grid).
