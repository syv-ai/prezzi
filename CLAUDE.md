# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

A **pnpm-workspaces** monorepo for Syv.ai's [Slidev](https://sli.dev) presentations. The Slidev engine is **vendored** into this repo under `packages/{slidev,client,parser,types}` (see "Owning the engine" below). One shared theme (`slidev-theme-syv`) under `packages/theme-syv/`; each deck is a workspace under `presentations/<slug>/` that depends on the theme and blocks.

## Commands

```bash
pnpm install                                                    # first time / after scaffolding a deck
DECK=19-05-2026-acme pnpm dev                                 # start dev server (http://localhost:3030)
DECK=19-05-2026-acme pnpm export                             # export deck to PDF (slides-export.pdf, gitignored)
DECK=19-05-2026-acme pnpm build                             # static build
pnpm engine:build                                              # rebuild the vendored engine after editing packages/{slidev,parser,types}
pnpm new -- 12-06-2026-c25-summit "Title" "Optional subtitle"  # scaffold a new deck from _template/
```

There are no tests, lint, or typecheck — slidev decks are visual artifacts. Verification is "run the dev server and look at it."

The `$DECK` env var selects the target deck; the root `dev`/`build`/`export` scripts expand to `pnpm --filter @syv-slidev/$DECK <script>`. Deck package names are `@syv-slidev/<slug>`. Node ≥20.12 and pnpm (via `corepack enable`) are required.

## Seeing the slides (Claude)

You can't open a browser, but Slidev can render each slide to PNG via the already-installed `playwright-chromium`:

```bash
cd presentations/<slug> && pnpm exec slidev export slides.md --format png --output <out-dir>
```

Produces `<out-dir>/1.png`, `2.png`, … at 2560×1440 (the 1280×720 canvas at 2x). Read the PNGs with the Read tool — image files render visually. ~3s per render once dependencies are warm.

Use this whenever:
- the user reports a visual bug ("the bullets look wrong", "items aren't centered")
- you're iterating on rem values, spacing, or alignment in a layout
- before declaring a block-layout task complete

Don't trust `pnpm build` (which only checks compile) as evidence the slide *looks right*. Render and look.

Output to the session scratchpad (`/private/tmp/claude-*/.../scratchpad/`), not inside `presentations/<slug>/` — gitignore won't catch arbitrary PNG drops there.

## Miro boards in slides

To drop a Miro board into a slide as an architecture diagram (or any other live board view), use the `miro-board` layout shipped by `@syv/slidev-blocks`:

```markdown
---
layout: miro-board
title: Vores arkitektur
board: https://miro.com/app/board/<board-id>/
source: 'Miro · live'
---
```

The `board` field accepts either a full Miro URL (live-embed or board) or just the bare board ID. The layout renders an iframe pointed at Miro's `live-embed/<id>` URL with the chrome stripped. The board must be visibility-set to "anyone with the link" for the embed to load without auth.

## Owning the engine

The Slidev runtime is **vendored** (not an npm dependency) under `packages/{slidev,client,parser,types}` — `@slidev/cli`, `@slidev/client`, `@slidev/parser`, `@slidev/types` at tag **v52.16.0**. `UPSTREAM.md` records the exact tag/commit and the local source edits we carry on top of pristine upstream:

- `packages/client/internals/ShikiEditor.vue` — mounts `@syv/slidev-blocks` `BlockFieldHints` into the side editor.
- `packages/slidev/node/virtual/configs.ts` — reactive/HMR config, so `themeConfig` (e.g. `preset: night ↔ paper`) flips live without a full reload. The theme's `setup/main.ts` reads it inside a `watchEffect` to restyle live.

`packages/{slidev,parser,types}` build via tsdown — run **`pnpm engine:build`** after editing them. `packages/client` is consumed as source by Vite (no build; just restart/HMR). The root `tsconfig.json` + `tsdown.config.ts` are also vendored (the engine packages extend them). To sync a newer upstream, three-way merge the four package dirs against the recorded base.

## Architecture

**Workspaces are wired by `pnpm-workspace.yaml`** (the source of truth): globs `packages/*` (vendored engine + our `theme-syv`/`blocks`) and `presentations/[!_]*` (decks; `[!_]` excludes `_template/`). It also **merges Slidev's `catalogs:`** wholesale — the vendored packages resolve their deps via `catalog:`. Run `pnpm install` from the root after adding a deck or the workspace link won't exist.

**Sibling workspace deps use `"workspace:*"`** (we are on pnpm now). See `presentations/_template/package.json` for the shape (`"slidev-theme-syv": "workspace:*"`, plus `"@slidev/cli": "workspace:*"` as a devDep so the `slidev` bin resolves). pnpm's strict layout means a package must **declare** every package it imports by name — e.g. `packages/blocks` declares `slidev-theme-syv` because its layouts import theme components.

**The theme's `styles/index.ts` MUST import these base styles in this order:**

```ts
import '@slidev/client/styles/layouts-base.css'    // .slidev-layout padding, font chain, H1 caps
import '@slidev/theme-default/styles/layouts.css'  // .cover/.section/.fact tokens
import './layout.css'                              // Syv dark vars + overrides
```

Without these, fonts fall back to browser serif, dividers go unbounded, and H1 sizing is wrong. The deck was authored against the default theme — these imports preserve that contract.

**Layouts the theme provides:** `default`, `cover`, `end`, `two-cols`, `section`. Anything else (`quote`, `fact`, `image-left`, etc.) falls back to `@slidev/theme-default`, which has a **light background** and will visually clash. If a deck needs another layout, add it to the theme rather than relying on the fallback.

**Brand assets ship inside the theme**, exposed as Vue components, not via `public/`:

- `<SyvLogo />` — imports `assets/syv-logo-light.png` via ESM (Vite bundles it from the theme)
- `<SyvCustomerLogo name="logo-NN" />` — looks up `assets/customer-logos/<name>.png` via `import.meta.glob`. Logos are still numbered (`logo-01` … `logo-21`); rename the file + every `name` prop usage together when brand identities are confirmed.
- `<SyvFooter />` — global page-number footer, embedded by each layout, auto-hides on `cover` and `end` layouts.

**Deck-specific assets** go in `presentations/<slug>/public/` and are referenced as `/file.png`. Don't put brand assets there.

## Adding a layout to the theme

Layouts live in `packages/theme-syv/layouts/` (block layouts in `packages/blocks/layouts/`). Slidev finds them by filename (`mylayout.vue` → `layout: mylayout`). Wrap with `<div class="slidev-layout <name>">` so the base CSS applies, and embed `<SyvFooter />` if the layout should show page numbers. Mirror the structure of `@slidev/client/layouts/<name>.vue` (in `node_modules`) when overriding a built-in.

## Working style in this repo

Ask when something is unclear. Slugs, titles, intent of a slide, whether a one-off styling should be promoted to the theme — if you can't answer it from the conversation or the code, ask the user rather than guessing. Wrong assumptions cost more than a question.

If the user is moving away from theme conventions (inlining brand styling, bypassing `<SyvLogo />`, adding a new layout's worth of structure to a single slide), flag it and offer to fix it the right way. Don't silently refactor either direction.

## Skills

`.claude/skills/` holds two Claude Code skills, auto-discoverable via the `Skill` tool:

- **`slidev/`** — general Slidev knowledge (syntax, layouts, code blocks, animations, exporting). Originally installed via a third-party skills manager; now manually maintained here, so refresh against upstream (`slidevjs/slidev`) by hand.
- **`syv-presentations/`** — project-specific conventions for this repo: workflow, syv-theme idioms, theme-extension recipes, content/voice patterns extracted from the acme deck, and when to update the theme vs. inline. Use this whenever doing presentation work here.
