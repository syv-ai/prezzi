# Syv.ai Slidev presentations

This pnpm workspace monorepo contains Syv.ai's [Slidev](https://sli.dev)
presentations. It vendors the Slidev engine, provides a shared theme and blocks,
and organizes each deck as a workspace.

## Stack and commands

- Node.js ≥20.12 and pnpm (via `corepack enable`) are required.
- The Slidev engine is vendored under `packages/{slidev,client,parser,types}`.
- Install dependencies with `pnpm install` (required after scaffolding a deck).
- Select a deck with the `$DECK` environment variable. The root `dev`, `build`, and
  `export` scripts run `pnpm --filter @syv-slidev/$DECK <script>`. Deck package names
  are `@syv-slidev/<slug>`. Replace `<slug>` with a real deck directory before
  running these examples; do not run them unchanged:

  ```bash
  DECK='<slug>' pnpm dev
  pnpm visual /path/to/slides.md  # Syv-themed deck; vendored CLI + visual editor
  DECK='<slug>' pnpm export
  DECK='<slug>' pnpm build
  pnpm engine:build
  pnpm new -- 12-06-2026-c25-summit "Title" "Optional subtitle" \
    --preset=paper  # use --preset=night for the dark preset
  ```

  `export` writes `slides-export.pdf`, which is gitignored. `engine:build` rebuilds
  the vendored engine after editing `packages/{slidev,parser,types}`. The `new`
  script scaffolds from `presentations/_template/`. At present, `presentations/`
  contains only `_template`, so scaffold a deck before selecting one. Only
  directories matching `presentations/[!_]*` are workspaces; `archive/` decks are
  historical and cannot be selected with `$DECK` unless restored or scaffolded into
  `presentations/`.
- `prezzi` (`packages/cli`) is the interactive launcher on top of the same engine.
  Set up a checkout once with `make install` (`pnpm install`, `pnpm engine:build`, then
  `pnpm prezzi:link`, which symlinks `~/.local/bin/prezzi`), then run
  `prezzi` from anywhere: pick a deck to start/stop its dev server, open it, export
  HTML/PDF/PNGs or build; `+ New presentation` scaffolds a dated deck and runs
  `pnpm install`; `Archive` serves an archived deck's local `dist/` build. Dev
  servers are children of the CLI on free ports from 3040 up, and quitting stops
  them. One-shot forms: `prezzi dev|export|build <deck>` (`prezzi --help` documents every flag) and
  `prezzi new [name] [--title --subtitle --preset --yes]`. Inside a checkout or
  worktree it uses that checkout; elsewhere it uses the checkout it is linked from.
  `pnpm new` and `prezzi new` share `packages/cli/lib/create-deck.mjs`.
- There are no lint or typecheck commands, and decks have no tests; they are visual artifacts;
  verification is by running the dev server and inspecting the rendered slides.
  `pnpm --filter @syv/prezzi test` covers the CLI's deck discovery and scaffolding.

## Holi plugin

This repository is also a Holi community plugin (`holi-plugin.json`, found on GitHub by the
`holi-plugin` topic). In a vault, a folder named `<name>.deck` holding a `slides.md` is one
document that opens as the live deck. Holi runs `scripts/holi-setup.sh` once (install, then
`engine:build`) and `bin/holi-serve.mjs <slides.md> --port <port>` per opened deck.
`bin/holi-slidev.mjs` runs the vendored CLI through `node_modules/@slidev/cli`, which puts the
engine in global mode, so a deck outside `presentations/` resolves `theme: syv` and
`@syv/slidev-blocks` from this checkout; it takes Slidev's own arguments (`export`, `build`).
Decks export from their nav bar's Export menu (HTML, PDF, PDF with click steps, PowerPoint): the theme's
dev server runs `prezzi export` on the deck it serves (`/__syv_export` in
`packages/theme-syv/setup/vite-plugins.ts`) and answers with the file, which Holi's frame saves
through its own save dialog. `prezzi export` also takes a path to any deck folder, so the vault
agent can export a `.deck` the same way. For a talk, the nav bar's pop-out menu opens presenter view, a
slides-only stage view (`?stage`, for the projector) or the notes in the default browser (Holi hands
a frame's `window.open` to the system); the deck's Holi tab must stay open, since it holds the server.

The plugin ships two skills to a vault's agent: `holi/skills/prezzi` (decks in a vault, the
Syv conventions, rendering slides to check them, and filing issues here), whose `references`
links to `.agents/skills/syv-presentations/references`, and `.agents/skills/slidev`. Keep the
vault skill in step with `syv-presentations` when conventions change. To release, bump `version` in
`holi-plugin.json`: Holi installs tags, not branches, and merging a bump to `main` tags that
commit `v<version>` (`.github/workflows/holi-release.yml`, `scripts/holi-release.mjs`). A PR that
changes what the plugin ships without a bump gets a warning; a version that goes backwards fails.

Both workflows run on the org's self-hosted Hetzner runners (label `hetzner`, managed in
Coolify) while GitHub-hosted minutes are unavailable. Setting the org or repo Actions variable
`RUNNER=ubuntu-latest` moves them back without a code change.

## Visual slide verification

When browser interaction is unavailable, render each slide to PNG with the already
installed `playwright-chromium`:

```bash
cd presentations/<slug> && pnpm exec slidev export slides.md \
  --format png --output <out-dir>
```

This produces `<out-dir>/1.png`, `2.png`, … at 2560×1440 (the 1280×720 canvas at
2×). Inspect the PNGs with an image-capable viewer. Use this whenever:

- a visual bug is reported (for example, bullets look wrong or items are not
  centered);
- iterating on rem values, spacing, or alignment in a layout; or
- before declaring a block-layout task complete.

Do not treat `pnpm build` (which only checks compilation) as evidence that a slide
looks right. Render and inspect it. Write rendered output to an agent or session
scratch directory (for example, `/private/tmp/<session>/scratchpad/`), not inside
`presentations/<slug>/`; arbitrary PNGs there are not covered by gitignore.

## Miro boards in slides

To embed a Miro board as an architecture diagram or other live board view, use the
`miro-board` layout shipped by `@syv/slidev-blocks`:

```markdown
---
layout: miro-board
title: Vores arkitektur
board: https://miro.com/app/board/<board-id>/
source: 'Miro · live'
---
```

The `board` field accepts a full Miro URL (live-embed or board) or a bare board ID.
The layout renders an iframe pointed at Miro's `live-embed/<id>` URL with the chrome
stripped. The board must be visible to anyone with the link for the embed to load
without authentication.

## Audience participation

Decks can run polls, word clouds, Q&A and quizzes that the audience answers from their phones.
Phones join through a relay, `syv-ai/join` (deployed at `join.syv.ai`), never through the dev
server: the theme's `setup/audience-plugin.ts` is the relay's host inside the dev server. It
opens a room only when presenter view opens (its panel, `presenter-panel.vue`, rendered above the
notes through the engine's `#slidev/presenter-panel` hook, runs the talk) or **Test med telefon**
is pressed in the nav bar, and only for a deck with `audience: true`. A room opens in Øvelse;
**Gå live** starts the real session in the same room. The relay's address and token come from `~/.config/prezzi/config.json` or
`PREZZI_JOIN_URL` / `PREZZI_JOIN_TOKEN`. Answers are saved to `<deck>/audience/` (gitignored),
and exports show the newest real session's results (rehearsals are `-oevelse` files). The pieces live in
`packages/theme-syv/setup/audience-*.ts`, the components are `Audience*.vue`, and
`prezzi audience simulate` fakes phones. `.agents/skills/syv-presentations/references/audience.md`
is the author's guide.

## Owning the engine

The Slidev runtime is **vendored** (not an npm dependency) under
`packages/{slidev,client,parser,types}` — `@slidev/cli`, `@slidev/client`,
`@slidev/parser`, and `@slidev/types` at tag **v52.16.0**. `UPSTREAM.md` records the
exact tag/commit and every file we carry an edit in: one entry per file, describing the
file's whole difference from upstream. A change to an engine file updates that file's entry
in the same commit (add it, rewrite it, or remove it when the file is back to upstream);
never add a second entry for a file. For example, `packages/slidev/node/virtual/configs.ts`
provides reactive/HMR config, so `themeConfig` (`preset: night ↔ paper`) flips live; the
theme's `setup/main.ts` reads it inside a `watchEffect` to restyle live.

`packages/{slidev,parser,types}` build via tsdown; run **`pnpm engine:build`** after
editing them. `packages/client` is consumed as source by Vite (no build; restart
HMR). The root `tsconfig.json` and `tsdown.config.ts` are also vendored (the engine
packages extend them). To sync a newer upstream, three-way merge the four package
directories against the recorded base.

## Architecture

**Workspaces are wired by `pnpm-workspace.yaml`** (the source of truth): globs
`packages/*` (vendored engine plus the `theme-syv` and `blocks` packages) and
`presentations/[!_]*` (decks; `[!_]` excludes `_template/`). It also **merges
Slidev's `catalogs:`** wholesale; the vendored packages resolve their dependencies
via `catalog:`. Run `pnpm install` from the root after adding a deck or the
workspace link will not exist.

**Sibling workspace dependencies use `"workspace:*"`**. See
`presentations/_template/package.json` for the shape (`"slidev-theme-syv":
"workspace:*"`, plus `"@slidev/cli": "workspace:*"` as a devDependency so the
`slidev` bin resolves). pnpm's strict layout means a package must declare every
package it imports by name — for example, `packages/blocks` declares
`slidev-theme-syv` because its layouts import theme components.

**The theme's `styles/index.ts` MUST import these five styles in this order:**

```ts
import '@slidev/client/styles/layouts-base.css'
import '@slidev/theme-default/styles/layouts.css'
import './tokens.css'
import './primitives.css'
import './layout.css'
```

The first two imports provide Slidev's layout foundations and default theme layout
styles. `tokens.css` defines semantic, preset-aware design tokens and compatibility
aliases; `primitives.css` defines shared visual primitives and frame classes; and
`layout.css` applies the theme-wide background, text, font, and dialog fix.

**Layouts the theme provides:** `default`, `cover`, `end`, `two-cols`, `section`.
Anything else (`quote`, `fact`, `image-left`, etc.) falls back to
`@slidev/theme-default`, which has a **light background** and will visually clash.
If a deck needs another layout, add it to the theme rather than relying on the
fallback.

**Slides are written as inline HTML on the `default` layout.** The visual editor can
only edit that form, and decks are edited in the browser during review. The block
compositions in `@syv/slidev-blocks` are the reference: their styles ship globally, and
`.agents/skills/syv-presentations/references/blocks/html-form.md` has the HTML for each.
The theme's `frame-shell` class is the slide skeleton (title zone plus a centred content
pane that ends above the footer). `layout: <block>` frontmatter is the legacy form and
is not editable.

**Brand assets ship inside the theme**, exposed as Vue components, not via
`public/`:

- `<SyvLogo />` imports both `assets/syv-logo-light.png` and
  `assets/syv-logo-dark.png` via ESM, then selects between them from the active
  `night`/`paper` preset (`light` for `night`, `dark` for `paper`).
- `<SyvCustomerLogo name="logo-NN" />` looks up
  `assets/customer-logos/<name>.png` via `import.meta.glob`. Logos are still numbered
  (`logo-01` … `logo-21`); rename the file and every `name` prop usage together when
  brand identities are confirmed.
- `<SyvFooter />` is the global page-number footer, embedded by each layout. It
  auto-hides on `cover` and `end` layouts.

**Deck-specific assets** go in `presentations/<slug>/public/` and are referenced as
`/file.png`. Do not put brand assets there.

## Slide text and the visual editor

Every word on a slide lives in `slides.md` as an HTML element holding plain text, or text
with the inline formatting tags `<strong>`, `<em>`, `<u>`, `<s>` and
`<span style="font-size: …; color: …">` (no other attributes; the list is
`setup/visual-inline.ts`), because that is the only text the visual editor can save. An
element with any other child markup (a link, a class on a tag, `<b>`) is not editable text.
The editor checks where text comes from
before it allows typing: text rendered by a `.vue` file, written as Markdown, or not
found in `slides.md` is outlined as locked and a note says where it lives. Keep it that
way: never make text look editable unless an edit to it will be saved.

- Content and layout are HTML and CSS. Repeat markup instead of looping over arrays.
- Behaviour is a theme directive on that HTML (`packages/theme-syv/directives/`,
  registered in `setup/main.ts`), such as `v-countup`. A directive must not rewrite its
  element's text; paint over it instead, as `countup.ts` does.
- Components are for graphics computed from data and for stateful mockups. They take
  text as slot content or as literal text props written in `slides.md`, never as script
  data. A component that shows a text prop marks the element showing it with
  `data-visual-prop="label"` (`steps.1` for an item of a list prop); the editor then saves
  edits to that prop on the component's tag. A deck component that shows a `string` or
  `string[]` prop without the marker fails to load (`setup/prop-text-check.ts`, run by the
  `syv-editable-prop-text` Vite plugin in dev, export and build).

The `syv-presentations` skill has the full rule with examples.

The editor has one UI surface: Slidev's nav bar. Its controls (lock, save state, undo,
redo, and while text is selected or edited, bold/italic/underline/strikethrough and a size and
colour menu) and its messages render from the theme's `custom-nav-controls.vue`, reading the
shared `editorUi` store in `setup/visual-editor-ui.ts`. Add new editor UI there; do not
add floating panels or buttons of the editor's own. The + menu there adds the element kinds
listed in `setup/visual-elements.ts` (a textbox, an uploaded image), written to `slides.md` as
HTML marked `data-visual-inserted="<kind>"`; a new kind is one entry in that table. The canvas keeps only what belongs
to the selection: outlines and handles.

**Billede fra prompt** in the + menu has the machine's own image model draw an image, which is
then saved and inserted exactly like an uploaded one. The model is configured per machine, never
in a deck and never sent to the browser: an `image` section in `~/.config/prezzi/config.json`
(`{ "image": { "provider": "huggingface" | "openai", "key": "…", "url": "…", "model": "…" } }`),
overridden field by field by `PREZZI_IMAGE_PROVIDER` / `_URL` / `_KEY` / `_MODEL`
(`packages/cli/lib/image-config.mjs`). `huggingface` (the default, model
`Tongyi-MAI/Z-Image-Turbo`) posts `{ inputs }` to Hugging Face inference; `openai` is any
OpenAI-compatible `<url>/images/generations`; `elevenlabs` starts and polls an async image
flow. The provider calls live in
`packages/theme-syv/setup/image-generate.ts`, the dev-server route (`/__syv_image`) in
`setup/image-upload.ts`, and the nav's prompt, progress and errors in `setup/image-prompt.ts`.

## Adding a layout to the theme

Layouts live in `packages/theme-syv/layouts/` (block layouts in
`packages/blocks/layouts/`). Slidev finds them by filename (`mylayout.vue` becomes
`layout: mylayout`). Wrap with `<div class="slidev-layout <name>">` so the base CSS
applies, and embed `<SyvFooter />` if the layout should show page numbers. Mirror
the structure of `@slidev/client/layouts/<name>.vue` (in `node_modules`) when
overriding a built-in.

## Working style

Work directly on `main` in the primary checkout. Create or switch to a feature
branch, or use an isolated worktree, only when the user explicitly asks for one.
Do not create a branch or worktree just to delegate implementation work; use
read-only subagents or implement directly on `main`. Commit completed work and
push `main` to the remote.

Presentations must live in `presentations/`, with directory names in the form
`DD-MM-YYYY-<name-in-kebab-case>`.

Resolve ambiguity about slugs, titles, slide intent, and whether one-off styling
should be promoted to the theme from the request or code where possible. Ask the
user when that information is genuinely missing rather than guessing.

If a change moves away from theme conventions (inlining brand styling, bypassing
`<SyvLogo />`, or adding a new layout's structure to one slide), flag it and offer
to fix it in the appropriate place. Do not silently refactor either direction.

## Skills

Canonical skills live in `.agents/skills/` and are available to coding agents. The
`.claude/skills` path is a compatibility symlink to the same directory for Claude
Code; do not duplicate the skill files.

- **`slidev/`** — general Slidev knowledge (syntax, layouts, code blocks, animations,
  and exporting). It originated in a third-party skills manager and is now manually
  maintained here; refresh it against upstream (`slidevjs/slidev`) by hand.
- **`syv-presentations/`** — project-specific conventions for this repo: workflow,
  Syv theme idioms, theme-extension recipes, content and voice patterns extracted
  from the acme deck, and when to update the theme instead of inlining. Use it for
  presentation work.
