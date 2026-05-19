# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this repo is

An npm-workspaces monorepo for Syv.ai's [Slidev](https://sli.dev) presentations. One shared theme (`slidev-theme-syv`) under `shared/themes/syv/`; each deck is a workspace under `presentations/<slug>/` that depends on the theme.

## Commands

```bash
npm install                                                       # first time / after scaffolding a deck
npm run dev --deck=19-05-2026-acme                              # start dev server (http://localhost:3030)
npm run export --deck=19-05-2026-acme                           # export deck to PDF (slides-export.pdf, gitignored)
npm run build --deck=19-05-2026-acme                            # static build
npm run new -- 12-06-2026-c25-summit "Title" "Optional subtitle"  # scaffold a new deck from _template/
```

There are no tests, lint, or typecheck — slidev decks are visual artifacts. Verification is "run the dev server and look at it."

The `--deck=<slug>` mechanic relies on npm's `npm_config_<name>` env vars and prints a deprecation warning. Works on npm 11; will need a wrapper script when npm 12 lands.

## Architecture

**Workspaces are wired by two globs in root `package.json`:** `shared/themes/*` (theme packages) and `presentations/[!_]*` (decks; the `[!_]` excludes `_template/`). Run `npm install` from the root after adding a deck or the workspace link won't exist.

**Sibling workspace deps use `"*"`, not `"workspace:*"`.** The `workspace:` protocol is a pnpm/yarn extension — npm 11 errors with `EUNSUPPORTEDPROTOCOL`. See `presentations/_template/package.json` for the right shape (`"slidev-theme-syv": "*"`).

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

Layouts live in `shared/themes/syv/layouts/`. Slidev finds them by filename (`mylayout.vue` → `layout: mylayout`). Wrap with `<div class="slidev-layout <name>">` so the base CSS applies, and embed `<SyvFooter />` if the layout should show page numbers. Mirror the structure of `@slidev/client/layouts/<name>.vue` (in `node_modules`) when overriding a built-in.

## Slidev reference

`.claude/skills/slidev/` is a Claude Code skill — auto-discoverable via the `Skill` tool. Use it (or read `SKILL.md` and the `references/` directory directly) when authoring slide content or debugging slidev-specific quirks. The skill was originally installed via a third-party skills manager; it's now manually maintained here, so to refresh against upstream (`slidevjs/slidev`) you'll need to do that by hand.
