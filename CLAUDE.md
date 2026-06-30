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
node scripts/from-miro.mjs board.json --deck=<slug>               # compile a Miro Web SDK board JSON into a deck's slides.md
```

There are no tests, lint, or typecheck — slidev decks are visual artifacts. Verification is "run the dev server and look at it."

The `--deck=<slug>` mechanic relies on npm's `npm_config_<name>` env vars and prints a deprecation warning. Works on npm 11; will need a wrapper script when npm 12 lands.

## Seeing the slides (Claude)

You can't open a browser, but Slidev can render each slide to PNG via the already-installed `playwright-chromium`:

```bash
cd presentations/<slug> && npx slidev export slides.md --format png --output <out-dir>
```

Produces `<out-dir>/1.png`, `2.png`, … at 2560×1440 (the 1280×720 canvas at 2x). Read the PNGs with the Read tool — image files render visually. ~3s per render once dependencies are warm.

Use this whenever:
- the user reports a visual bug ("the bullets look wrong", "items aren't centered")
- you're iterating on rem values, spacing, or alignment in a layout
- before declaring a block-layout task complete

Don't trust `npm run build` (which only checks compile) as evidence the slide *looks right*. Render and look.

Output to the session scratchpad (`/private/tmp/claude-*/.../scratchpad/`), not inside `presentations/<slug>/` — gitignore won't catch arbitrary PNG drops there.

## Miro JSON compiler

`scripts/from-miro.mjs` ingests a JSON board export and writes a Slidev `slides.md`. The expected input is a wrapped array of slide-spec objects — see the header comment in the script for the schema. Each object becomes one slide; `layout` is required and every other key becomes a frontmatter field. Optional `body` holds raw markdown rendered below the frontmatter.

The script does no semantic mapping from Miro shapes to Syv blocks — that classification is the Web SDK app's job. The compiler exists so the Miro side can speak our schema directly and the round-trip is YAML-faithful.

```bash
node scripts/from-miro.mjs board.json --deck <slug>   # writes presentations/<slug>/slides.md
node scripts/from-miro.mjs board.json --out path.md   # writes to an arbitrary path
node scripts/from-miro.mjs board.json                 # prints to stdout
```

When in doubt about the YAML the compiler produces, run `--out /tmp/foo.md` and inspect — the emitter is a tiny hand-rolled formatter and the failure modes are obvious in the output (e.g. an unquoted time value).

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

## Working style in this repo

Ask when something is unclear. Slugs, titles, intent of a slide, whether a one-off styling should be promoted to the theme — if you can't answer it from the conversation or the code, ask the user rather than guessing. Wrong assumptions cost more than a question.

If the user is moving away from theme conventions (inlining brand styling, bypassing `<SyvLogo />`, adding a new layout's worth of structure to a single slide), flag it and offer to fix it the right way. Don't silently refactor either direction.

## Skills

`.claude/skills/` holds two Claude Code skills, auto-discoverable via the `Skill` tool:

- **`slidev/`** — general Slidev knowledge (syntax, layouts, code blocks, animations, exporting). Originally installed via a third-party skills manager; now manually maintained here, so refresh against upstream (`slidevjs/slidev`) by hand.
- **`syv-presentations/`** — project-specific conventions for this repo: workflow, syv-theme idioms, theme-extension recipes, content/voice patterns extracted from the acme deck, and when to update the theme vs. inline. Use this whenever doing presentation work here.
