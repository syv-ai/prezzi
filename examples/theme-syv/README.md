# slidev-theme-syv (example)

An example prezzi theme: the one Syv.ai uses for its own talks, kept here to show how a theme is
built on `@prezzi/core`. It has two presets you can switch live, semantic design tokens,
editorial CSS primitives, a slide frame, five layouts and brand chrome (logo and footer). The
example blocks in `examples/blocks` are built on it.

prezzi's editor, audience participation, export and presenter views come from `@prezzi/core` and
work with any theme. This package only decides how slides look.

A deck uses it with `theme: syv`. `prezzi new --theme syv` starts a deck from
`template/slides.md`, which also adds the example blocks.

## How it plugs into prezzi

- **Tokens.** Core draws its own UI (editor outlines, nav bar menus, audience elements) with
  `--prezzi-*` tokens. The end of `styles/tokens.css` maps them onto this theme's tokens. Because
  the right-hand tokens change per preset, one mapping follows both presets.
- **Editable frontmatter text.** `layouts/cover.vue` marks its title and subtitle with
  `data-frontmatter="title"` / `"subtitle"`. It renders them with `fieldHtml` and positions them
  with `fieldStyle`, both from `@prezzi/core/layout`. The editor then saves edits, moves, scales and
  rotations to those headmatter fields.
- **Chrome the editor leaves alone.** `<SyvFooter>` carries `data-visual-ignore`, so the editor
  never offers the footer for editing.
- **Its own nav control and setup.** `custom-nav-controls.vue` adds the preset toggle beside
  core's controls. `setup/main.ts` applies the preset. Slidev loads both from the theme and from
  core, so neither replaces the other.
- **A starter deck.** `template/slides.md` is what `prezzi new --theme syv` copies. Any theme can
  ship one.

## Presets

A deck picks its preset in the headmatter:

```yaml
themeConfig:
  preset: paper   # cream, Fraunces, editorial
  # or: night    # charcoal, Raleway, teal accent (the default)
```

`setup/main.ts` sets `data-preset` on the root element from that value, and the tokens in
`styles/tokens.css` resolve per `[data-preset]`. It watches the reactive config, so editing the
headmatter flips the preset live. `setup/preset.ts` also drives Slidev's own dark mode, so menus
and dialogs follow the preset.

The contrast button in the nav bar flips the preset and remembers the choice per deck in
`localStorage`. The choice is per browser: exports and other viewers follow the headmatter. A
later edit of `themeConfig.preset` wins over the remembered choice and clears it.

## Logo

The cover, the footer and the end slide show the Syv.ai logo. A deck can show its own instead:

```yaml
themeConfig:
  logo: /logo.svg                # one image for both presets
  # or: { paper: /logo-ink.svg, night: /logo-white.svg }
```

Paths are served from the deck's `public/` folder; a full URL works too.

## Styles

`styles/index.ts` imports five stylesheets in this order:

```ts
import '@slidev/client/styles/layouts-base.css'
import '@slidev/theme-default/styles/layouts.css'
import './tokens.css'
import './primitives.css'
import './layout.css'
```

Slidev's two base sheets come first. Without them fonts fall back to serif and the layouts lose
their base geometry. Then come the tokens, the primitives built on them, and `layout.css`. That
last sheet paints every layout with the preset's background, text and font, maps Slidev's chrome
classes (menus, dialogs, overview) onto the preset, and balances wrapped cover titles.

## Tokens

Semantic CSS variables defined per preset. Layouts, primitives and the example blocks use these,
never raw colours or font names.

| Token | Role | paper | night |
|---|---|---|---|
| `--bg` | Background of every layout | `#f4f0e6` (cream) | `#0f1115` (charcoal) |
| `--fg` | Foreground text | `#1a1714` (ink) | `#ffffff` |
| `--subtitle` | Subtitles under a title, brighter than `--muted` | `#4d4438` | `#d1d5db` |
| `--muted` | De-emphasised text, captions, row bodies | `#6b6357` | `#9ca3af` |
| `--rule` | Dividers, borders | `#d6cdb8` | `#374151` |
| `--surface`, `--surface-strong` | Fills that set a box off the background without a border | ink at low alpha | white at 7% / 13% |
| `--accent` | Emphasis colour, accent numbers | `#b95433` (terracotta) | `#0d9488` (teal) |
| `--accent-soft` | Accent backgrounds (chips) | terracotta at 12% | teal at 15% |
| `--danger` | Errors in editor chrome; never on slides | `#b42318` | `#f87171` |
| `--font-display` | Headings, big numerals | `'Fraunces', serif` | `'Raleway', sans-serif` |
| `--font-body` | Body text | `'Fraunces', serif` | `'Raleway', sans-serif` |
| `--font-mono` | Code | `'JetBrains Mono', monospace` | same |
| `--display-variation` | Variable-font axes for display text | `'opsz' 48, 'WONK' 1` | `normal` |
| `--embed-filter` | Filter for embedded white-background content (a Miro board) | none | inverted |
| `--chrome-surface`, `--chrome-fg`, `--chrome-border` | App chrome just off the slide background | derived | derived |

The theme also sets `--slidev-theme-primary` to the accent. Legacy `--syv-*` aliases (`--syv-bg`,
`--syv-fg`, `--syv-accent`, `--syv-rule`, `--syv-muted`, `--syv-mono`) remain for older decks; new
code uses the semantic names.

## Primitives

Editorial classes for slide HTML, in `styles/primitives.css`. All of them use tokens, so they work
in either preset.

| Class | Effect |
|---|---|
| `.frame-shell` | The content-slide skeleton for HTML slides: `.frame-title` (with `.frame-eyebrow`, `.frame-title-text`, `.frame-subtitle`) above `.frame-content`, a centred pane that ends above the footer |
| `.eyebrow` | Small uppercase label in `--muted`; add `.accent` for the accent colour. Shares one scale with `.chip-tag` and `.frame-eyebrow` |
| `.display-title` | 4.5rem display heading in `--font-display` |
| `.section-title` | 3rem display subheading |
| `.row-title` | 1.75rem heading for list rows |
| `.body-prose` | 1.15rem body text |
| `.body-muted` | 0.95rem body text in `--muted` |
| `.tabular` | Tabular numerals |
| `.accent`, `.muted` | Colour from `--accent` / `--muted` |
| `.rule-top`, `.rule-bottom`, `.rule-left` | A 1px `--rule` border on that edge |
| `.editorial-row` | Vertical rhythm and a top rule, for stacked rows |
| `.chip` (`.chip.is-accent`) | A pill-shaped tag |
| `.chip-tag` (`.is-solid`) | A borderless accent label on the eyebrow scale |
| `.section-marker` | A big tabular accent numeral or letter |
| `.frame-fill` | Fills the body height under the frame title (used by `quadrant-2x2`, `customer-logos`) |
| `hyphens: manual` (global) | A `&shy;` in a long word breaks only when the column forces it |

## Components and layouts

- **`<SlideFrame>`**: the content-slide skeleton for layouts, with `title`, `subtitle`, `eyebrow`
  and `source` props. `.frame-shell` is the same box for slides written as HTML.
- **`<SyvLogo>`**: picks `assets/syv-logo-light.png` under `night` and `syv-logo-dark.png` under
  `paper`.
- **`<SyvFooter>`**: logo, optional `source` and page number. Hidden on `cover` and `end`.

| Layout | What it is |
|---|---|
| `default` | The slot and the footer; slides written as HTML use it |
| `cover` | Title and subtitle from the headmatter, logo right; a slide body replaces the title |
| `section` | A centred slot and the footer |
| `two-cols` | A two-column grid; the right column is the `::right::` slot |
| `end` | Logo, `message` from frontmatter and the slot; no footer |

Any other layout name falls back to Slidev's default theme, whose light background clashes. Add
the layout here, or use the example blocks.

## Make your own theme from this

1. Copy this folder, rename the package (`slidev-theme-<name>`) and the components, and replace
   the logo assets.
2. Keep the structure: tokens per preset (or a single palette), primitives that only use tokens,
   and layouts wrapped in `<div class="slidev-layout <name>">`.
3. Map the `--prezzi-*` tokens onto your palette, as the end of `styles/tokens.css` does. Leave
   any of them out to keep core's default, which follows light/dark mode.
4. Mark frontmatter text in your layouts with `data-frontmatter` and render it with `fieldHtml` and
   `fieldStyle` from `@prezzi/core/layout`. Mark chrome that sits on content slides with
   `data-visual-ignore`.
5. Ship `template/slides.md` if decks should start from your own starter.
