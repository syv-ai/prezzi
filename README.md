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

## If fonts do not load

Slidev fetches Raleway from Google Fonts on first run. Re-run the deck's `pnpm dev`
command if fallback fonts appear.
