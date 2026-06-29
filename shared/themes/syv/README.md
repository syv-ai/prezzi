# slidev-theme-syv

The shared Slidev theme for Syv.ai decks. Provides two switchable visual presets, semantic design tokens, editorial CSS primitives, and brand chrome (logo + footer).

See `CONTEXT.md` at the repo root for canonical terminology. Block layouts ship separately in `@syv/slidev-blocks`.

## Presets

A deck selects its preset in headmatter:

```yaml
themeConfig:
  preset: paper   # cream / Fraunces / editorial
  # or: night    # dark / Raleway / tech (default)
```

A setup hook (`setup/main.ts`) reads this value and sets `data-preset` on the root element; preset-specific tokens resolve via `[data-preset="paper"]` / `[data-preset="night"]` selectors in `styles/tokens.css`.

Default when `themeConfig.preset` is missing: `night`. Existing decks delivered before the preset rebuild continue to work without changes.

## Tokens

Semantic CSS variables defined per-preset. Reference these — never raw colors or font names.

| Token | Role | paper value | night value |
|---|---|---|---|
| `--bg` | Background of every layout | `#f4f0e6` (cream) | `#0f1115` (charcoal) |
| `--fg` | Foreground text | `#1a1714` (ink) | `#ffffff` |
| `--muted` | De-emphasised text, captions | `#6b6357` | `#9ca3af` (gray-400) |
| `--rule` | Dividers, borders | `#d6cdb8` | `#374151` (gray-700) |
| `--accent` | Emphasis color, accent numbers | `#b95433` (terracotta) | `#0d9488` (teal-600) |
| `--accent-soft` | Accent backgrounds (chips) | terracotta @ 12% | teal @ 15% |
| `--font-display` | Headings, big numerals | `'Fraunces', serif` | `'Raleway', sans-serif` |
| `--font-body` | Body text | `'Fraunces', serif` | `'Raleway', sans-serif` |
| `--font-mono` | Code | `'JetBrains Mono', monospace` | same |
| `--display-variation` | Variable-font axes for display contexts | `'opsz' 48, 'WONK' 1` | `normal` |

Legacy `--syv-*` aliases (`--syv-bg`, `--syv-fg`, `--syv-accent`, `--syv-rule`, `--syv-muted`, `--syv-mono`) point at the new tokens for backward compatibility with delivered decks. Use the semantic names in new code.

## Primitives

Editorial CSS classes for inline use in slide markdown. Defined in `styles/primitives.css`. All reference tokens, so they look correct under either preset.

| Class | Effect |
|---|---|
| `.eyebrow` | Small uppercase tagged label (0.7rem, letter-spaced) in `--muted` |
| `.display-title` | 4.5rem display-weight heading in `--font-display`, with `--display-variation` |
| `.section-title` | 3rem display-weight subheading |
| `.row-title` | 1.75rem heading suitable for list rows |
| `.body-prose` | 1.05rem body text in `--font-body`, full-color |
| `.body-muted` | 0.95rem body text in `--muted` |
| `.tabular` | `font-variant-numeric: tabular-nums` |
| `.accent` | Color = `--accent` |
| `.muted` | Color = `--muted` |
| `.rule-top` / `.rule-bottom` / `.rule-left` | 1px border in `--rule` on that edge |
| `.editorial-row` | Vertical rhythm + top-rule, for stacked list rows |
| `.chip` (+ `.chip.is-accent`) | Pill-shaped tag for status/category labels |
| `.section-marker` | Big tabular accent numeral / letter for section dividers |

## Brand chrome

Vue components living in `components/`. Auto-imported by Slidev — reference by tag name in slides.

- **`<SyvLogo>`** — preset-aware. Reads the active `data-preset` and serves either `assets/syv-logo-light.png` (under `night`) or `assets/syv-logo-dark.png` (under `paper`). Props: `class`, `alt`.
- **`<SyvCustomerLogo name="logo-NN">`** — looks up `assets/customer-logos/<name>.png` via `import.meta.glob`. 21 numbered placeholders currently shipped; renaming a file requires updating every `name` prop that references it.
- **`<SyvFooter>`** — page-number footer, embedded by each layout. Auto-hides on `cover` and `end`.

## Layouts

Theme-provided layouts (decks pick via slide frontmatter):

- `default` — slot + footer.
- `cover` — title + subtitle + logo (right). Uses `$frontmatter.title` / `$frontmatter.subtitle`.
- `section` — centered slot + footer. No frontmatter contract.
- `two-cols` — bare two-column grid with named slot `::right::`.
- `end` — centered logo + `$frontmatter.message` + slot. Auto-hides footer.

Pre-built slide patterns beyond these live in `@syv/slidev-blocks` — see `.claude/skills/syv-presentations/references/blocks/` for the catalogue.

## Extending the theme

- **New layout** → `layouts/<name>.vue`. Wrap with `<div class="slidev-layout <name>">`. Embed `<SyvFooter />` if it should show page numbers. Reference tokens, not raw colors.
- **New component** → `components/Syv<Name>.vue`. ESM-import any image assets (`import asset from '../assets/foo.png'`); never reference paths under a deck's `public/`.
- **New token** → add to `styles/tokens.css` under both `:root[data-preset="paper"]` and `:root[data-preset="night"]`.
- **New primitive** → add to `styles/primitives.css`. Must reference tokens.

When in doubt about theme vs. block vs. deck-local, see `CONTEXT.md`.
