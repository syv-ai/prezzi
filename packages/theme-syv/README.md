# slidev-theme-syv

The shared Slidev theme for Syv.ai decks. Provides two switchable visual presets,
semantic design tokens, editorial CSS primitives, and brand chrome (logo + footer).

See `CONTEXT.md` at the repo root for canonical terminology. Block layouts ship
separately in `@syv/slidev-blocks`.

## Presets

A deck selects its preset in headmatter:

```yaml
themeConfig:
  preset: paper   # cream / Fraunces / editorial
  # or: night    # dark / Raleway / tech (default)
```

A setup hook (`setup/main.ts`) reads this value and sets `data-preset` on the root
element; preset-specific tokens resolve via `[data-preset="paper"]` /
`[data-preset="night"]` selectors in `styles/tokens.css`.

The contrast button in the nav bar flips the preset and remembers the choice in
`localStorage`, per deck title, so a reload keeps it. It is per browser: exports and
other viewers follow headmatter. Editing `themeConfig.preset` in headmatter overrides
and forgets the remembered choice.

Default when `themeConfig.preset` is missing: `night`. Existing decks delivered before
the preset rebuild continue to work without changes.

## Visual editing in development

All decks using this theme load the visual editor and its local-only source-sync
plugin automatically in dev mode. The Slidev side editor starts closed but can
still be opened from its toolbar. Click a component to mark it, or press and drag it to
move it in one gesture. Click marked source-backed HTML text again to type in it;
while you type, dragging inside the text selects characters, as in a text field, and
the element moves by its border (the move cursor shows along its edges and corners).
Drag one of the dots around a selected component to resize it, keeping the
opposite edge or corner in place. Moving and resizing line up with the slide and
other elements. The editor has one key, Cmd on a Mac and Ctrl elsewhere: hold it
while dragging to stop things lining up, or hold it to show a rotation pin above
the selection and drag the pin to rotate. Rotation snaps within 6° of each 45° step.
Changes save on release or
after a short typing pause. Saves go to that
deck's `slides.md` with source-revision checks; conflicts preserve the draft
instead of overwriting it. Undo and redo icons appear after an edit;
Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and
Ctrl+Y also work. History lasts for the current browser session and rejects
reverts if the Markdown changed outside the editor.

Supported: `cover` and `cover-classic` frontmatter text, position, scale, and
rotation; raw-HTML components on `default` slides support editing, gestures, and
copy/paste/duplicate. Unambiguous plain Markdown headings and paragraphs support
component copy/duplicate, but not direct text edits or transforms yet. Ctrl/Cmd+C/V/D
are the only component copy/paste/duplicate controls. Copies use verified
Markdown source receipts (not serialized DOM or an agent). Same-slide duplicates are inserted
beside the source, and cross-slide paste targets the current default slide. The
clipboard holds a session-specific component marker, not HTML; replacing it with
ordinary text restores native paste. Text-range copy/paste remains native. Groups
containing another copied component cannot be cloned until nested identities can
be regenerated safely. Structural edits and gestures participate in undo/redo.
Mixed-format raw-HTML headings can edit a direct text run without flattening
styled children.

Text can be formatted while it is being edited: select characters and use the nav bar's
bold, italic, underline and strikethrough buttons or Ctrl/Cmd+B, I, U and Ctrl/Cmd+Shift+X
(or Shift+S); the size and colour menu next to them sets a font size or a colour (theme
tokens, or any colour from the picker). A caret formats the word it is in, and a text
that is selected but not typed into is formatted as a whole. The editor
writes the formatting into `slides.md` as bare `<strong>`, `<em>`, `<u>`, `<s>` and
`<span style="font-size: …; color: …">` (`setup/visual-inline.ts` holds the list), and
edits text that already holds those tags. Text holding any other markup stays locked, so a
save never drops or rewrites a tag it does not show. Paste is plain text. Other block layouts and generated elements are unsupported.
The deck template uses editable raw HTML for its first content slide; neither it
nor the theme needs copied `setup/` files.

The nav bar's + menu adds the kinds in `setup/visual-elements.ts`. **Billede fra
prompt** sends the prompt to the dev server (`POST /__syv_image`), which calls the
machine's image model (`image` in `~/.config/prezzi/config.json` or
`PREZZI_IMAGE_*`; Hugging Face, OpenAI-compatible and async ElevenLabs adapters live
in `setup/image-generate.ts`), checks the answer like an upload and saves it to
`public/uploads/`; the editor then inserts it as an ordinary uploaded image. The
loopback-only server caps concurrent generations and expires generated files that are
never acknowledged by insertion. Cancelling or failing inserts nothing, and the key
never reaches the page.

## Tokens

Semantic CSS variables defined per-preset. Reference these — never raw colors or font
names.

| Token | Role | paper value | night value |
|---|---|---|---|
| `--bg` | Background of every layout | `#f4f0e6` (cream) | `#0f1115` (charcoal) |
| `--fg` | Foreground text | `#1a1714` (ink) | `#ffffff` |
| `--subtitle` | Subtitles under a title — read as content, brighter than `--muted` | `#4d4438` | `#d1d5db` (gray-300) |
| `--muted` | De-emphasised text, captions, row bodies | `#6b6357` | `#9ca3af` (gray-400) |
| `--rule` | Dividers, borders | `#d6cdb8` | `#374151` (gray-700) |
| `--accent` | Emphasis color, accent numbers | `#b95433` (terracotta) | `#0d9488` (teal-600) |
| `--accent-soft` | Accent backgrounds (chips) | terracotta @ 12% | teal @ 15% |
| `--font-display` | Headings, big numerals | `'Fraunces', serif` | `'Raleway', sans-serif` |
| `--font-body` | Body text | `'Fraunces', serif` | `'Raleway', sans-serif` |
| `--font-mono` | Code | `'JetBrains Mono', monospace` | same |
| `--display-variation` | Variable-font axes for display contexts | `'opsz' 48, 'WONK' 1` | `normal` |

Legacy `--syv-*` aliases (`--syv-bg`, `--syv-fg`, `--syv-accent`, `--syv-rule`,
`--syv-muted`, `--syv-mono`) point at the new tokens for backward compatibility with
delivered decks. Use the semantic names in new code.

## Primitives

Editorial CSS classes for inline use in slide markdown. Defined in
`styles/primitives.css`. All reference tokens, so they look correct under either preset.

| Class | Effect |
|---|---|
| `.eyebrow` | Small uppercase micro-label in `--muted`. ONE eyebrow scale (0.78rem / 0.16em tracking) shared with `.chip-tag` and `.frame-eyebrow`. Combine with `.accent` for the accent variant. |
| `.display-title` | 4.5rem display-weight heading in `--font-display`, with `--display-variation` |
| `.section-title` | 3rem display-weight subheading |
| `.row-title` | 1.75rem heading suitable for list rows |
| `.body-prose` | 1.15rem body text in `--font-body`, full-color |
| `.body-muted` | 0.95rem body text in `--muted` |
| `.tabular` | `font-variant-numeric: tabular-nums` |
| `.accent` | Color = `--accent` |
| `.muted` | Color = `--muted` |
| `.rule-top` / `.rule-bottom` / `.rule-left` | 1px border in `--rule` on that edge |
| `.editorial-row` | Vertical rhythm + top-rule, for stacked list rows |
| `.chip` (+ `.chip.is-accent`) | Pill-shaped tag for status/category labels |
| `.section-marker` | Big tabular accent numeral / letter for section dividers |
| `.chip-tag` | No-border accent label on the shared eyebrow scale. Use for cover chips, section markers in prose. `.chip-tag.is-solid` for emphasised solid-pill variant. |
| `.frame-eyebrow` | Accent micro-label sitting directly above a title — in the SlideFrame's title zone or a block's own headline. Shared eyebrow scale. |
| `.frame-fill` | Wrap for blocks that fill the body height under the SlideFrame title (`quadrant-2x2`, `customer-logos`). Reserves the title's footprint and leaves breathing room top and bottom. |
| `hyphens: manual` (global) | Author-placed `&shy;` inside long compound words activates a break only when the word would otherwise overflow. |

## Brand chrome and SlideFrame

Vue components living in `components/`. Auto-imported by Slidev — reference by tag
name in slides or import explicitly in block layouts.

- **`<SyvLogo>`** — preset-aware. Reads the active `data-preset` and serves either
  `assets/syv-logo-light.png` (under `night`) or `assets/syv-logo-dark.png` (under
  `paper`). Props: `class`, `alt`.
- **`<SyvCustomerLogo name="logo-NN">`** — looks up `assets/customer-logos/<name>.png`
  via `import.meta.glob`. 21 numbered placeholders currently shipped; renaming a file
  requires updating every `name` prop that references it.
- **`<SyvFooter>`** — page-number footer. Accepts optional `source` prop rendered next
  to the page number. Auto-hides on `cover` and `end` layouts.
- **`<SlideFrame>`** — the universal content-slide skeleton. Block layouts in
  `@syv/slidev-blocks` import it and slot in their content. Props:
  - `title?: string` — sits at the top of the body
  - `subtitle?: string` — directly under the title
  - `eyebrow?: string` — accent micro-label above the title
  - `source?: string` — rendered in the footer next to the page number

Example block layout:

```vue
<template>
  <SlideFrame :title="$frontmatter.title" :source="$frontmatter.source">
    <!-- block-specific content lives here, automatically centered -->
  </SlideFrame>
</template>
```

Cover layouts and end-of-deck slides do not use SlideFrame — they have their own
composition.

## Layouts

Theme-provided layouts (decks pick via slide frontmatter):

- `default` — slot + footer.
- `cover` — title + subtitle + logo (right). Uses `$frontmatter.title` /
  `$frontmatter.subtitle`.
- `section` — centered slot + footer. No frontmatter contract.
- `two-cols` — bare two-column grid with named slot `::right::`.
- `end` — centered logo + `$frontmatter.message` + slot. Auto-hides footer.

Pre-built slide patterns beyond these live in `@syv/slidev-blocks` — see
`.agents/skills/syv-presentations/references/blocks/` for the catalogue.

## Presenting from other windows

In the dev server the nav bar's pop-out button (`custom-nav-controls.vue`) opens presenter view,
the stage view or the notes at the current slide with `window.open`; in Holi that opens the
default browser. Addresses come from `setup/views.ts`. The stage view is any slide with `?stage`:
`setup/main.ts` marks `<html data-syv-stage>`, skips the visual editor, and `styles/layout.css`
hides the nav bar and, after 2 s without movement, the cursor. `setup/server-banner.ts` warns in
presenter view when the dev server goes away (in Holi: the deck's tab closed).

## Audience participation

`AudiencePoll`, `AudienceCloud`, `AudienceQA`, `AudienceQuiz`, `AudienceLeaderboard` and
`AudienceJoin` let the audience answer from their phones through a `@syv/join` relay; the
charts they draw with (`BarChart`, `WordCloud`, `RankedList`) take data only and work on any
slide. The dev-server side is `setup/audience-plugin.ts` (session in `audience-session.ts`,
results rules in `audience-results.ts`, files in `audience-store.ts`); the browser side is
`setup/audience-ui.ts` and `setup/use-audience-element.ts`. Presenter view's panel
(`presenter-panel.vue`, through the engine's `#slidev/presenter-panel` hook) runs the talk; the
editing view's nav-bar status and **Test med telefon** are `audience-nav-controls.vue`. Author's guide:
`.agents/skills/syv-presentations/references/audience.md`.

## Extending the theme

- **New layout** → `layouts/<name>.vue`. Wrap with
  `<div class="slidev-layout <name>">`. Embed `<SyvFooter />` if it should show page
  numbers. Reference tokens, not raw colors.
- **New component** → `components/Syv<Name>.vue`. ESM-import any image assets (`import
  asset from '../assets/foo.png'`); never reference paths under a deck's `public/`.
- **New token** → add to `styles/tokens.css` under both
  `:root[data-preset="paper"]` and `:root[data-preset="night"]`.
- **New primitive** → add to `styles/primitives.css`. Must reference tokens.

When in doubt about theme vs. block vs. deck-local, see `CONTEXT.md`.
