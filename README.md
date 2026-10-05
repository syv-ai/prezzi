# Syv.ai Slidev presentations

This repository contains Syv.ai presentations built with [Slidev](https://sli.dev).
Each active deck lives in `presentations/` and uses the shared theme and blocks
packages.

## First-time setup

```bash
pnpm install
```

This installs the root dependencies and links all workspace packages. Node.js 20.12 or
later and pnpm 11 are required.

## Run a presentation

Set `DECK` to the slug of an active presentation:

```bash
DECK=12-06-2026-c25-summit pnpm dev
```

The browser opens at `http://localhost:3030`; speaker notes are at
`http://localhost:3030/presenter`. Extra arguments are forwarded to Slidev after `--`,
for example:

```bash
DECK=12-06-2026-c25-summit pnpm dev -- --port 3031
```

Unknown deck names fail with a non-zero exit status. At present, `presentations/`
contains only the `_template` scaffold, so create a deck before running this command.

## Open a Markdown deck in the visual editor

From the repository root, point the dev server at an existing Syv-themed deck:

```bash
pnpm visual /path/to/slides.md
```

The editor is enabled automatically at the URL printed by Slidev (normally
`http://localhost:3030`). To choose a port, run `pnpm visual /path/to/slides.md
--port 3031`. Edits save directly to the Markdown file you passed. This command
uses the vendored Slidev engine; `pnpm exec slidev` from the repo root may pick
up a different version.

## Export to PDF

```bash
DECK=12-06-2026-c25-summit pnpm export
```

The PDF is written to `presentations/<deck>/slides-export.pdf`. Exported PDFs are
gitignored and should be regenerated when needed.

## Create a new presentation

```bash
pnpm new -- 12-06-2026-c25-summit "AI i C25" "C25 Summit" --preset=paper
pnpm install
DECK=12-06-2026-c25-summit pnpm dev
```

The slug must match `DD-MM-YYYY-<lowercase-kebab>`. The required preset is either
`paper` or `night`. The scaffolder copies `presentations/_template/` and replaces its
placeholders.

## Workspace structure

```text
packages/slidev/       Vendored @slidev/cli engine package
packages/client/       Vendored @slidev/client package
packages/parser/       Vendored @slidev/parser package
packages/types/        Vendored @slidev/types package
packages/theme-syv/    Shared slidev-theme-syv theme
packages/blocks/       Shared @syv/slidev-blocks addon
presentations/_template/  Starter scaffold, not a workspace member
presentations/<slug>/  Active presentation workspace
scripts/new-deck.mjs   Presentation scaffolder
```

The workspace is defined by `pnpm-workspace.yaml`: `packages/*` and
`presentations/[!_]*` are included. The `archive/` directory contains historical
decks and is deliberately outside the workspace; archived deck names must not be used
with the root commands.

## Use the theme in a presentation

Set `theme: syv` in the slide headmatter. Brand assets come from the theme:

```md
<SyvLogo class="h-12" />
<SyvCustomerLogo name="logo-01" class="h-10" />
```

The theme provides `default`, `cover`, `end`, `section`, and `two-cols` layouts. The
blocks addon provides layouts such as `agenda`, `stat-grid`, and `question`.

## Visual slide editing

Every deck using the Syv theme gets a dev-only browser editor, enabled by default
with Slidev's side editor closed. Click an element to mark it; type to edit
source-backed HTML text, or drag it to move it (including across edges and corners).
On selected text, Shift-drag to highlight characters instead of moving the box.
Hold Alt/Option while dragging a selected element's edge or corner to scale it;
hold Ctrl/Cmd while dragging the selected element to rotate. Rotation takes
precedence over scaling. Rotation snaps within 6° of each 45° step. The cursor
shows the active gesture. Changes save on release or after a short typing pause.
Ctrl/Cmd+C/V/D copy, paste, or duplicate content-slide components—including
source-backed Markdown headings and paragraphs—within the current editor session.
There are no scale or clipboard buttons. Undo and redo icons appear after an
edit; Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z (or Ctrl+Y) work too. The local sync endpoint
checks revisions and exact source paths, retaining drafts rather than overwriting
conflicting edits.
No Pi listener, screen-sharing permission, screenshot, or frozen view is needed.
Supported targets: `cover`/`cover-classic` frontmatter text, position, scale, and
rotation; raw-HTML elements on `default` slides support those gestures, text edits,
and copying. Unambiguous plain Markdown headings and paragraphs on `default`
slides support copy/duplicate but not direct edits or transforms yet. Other block
layouts and generated elements remain unsupported. See the theme README for details.

## If fonts do not load

Slidev fetches Raleway from Google Fonts on first run. Re-run the deck's `pnpm dev`
command if fallback fonts appear.
