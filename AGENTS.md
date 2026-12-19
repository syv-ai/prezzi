# prezzi

prezzi is [Slidev](https://sli.dev) with a visual editor that writes back to `slides.md`,
audience participation, image generation, one-click export and presenter views. It works
with any Slidev theme. This pnpm workspace vendors the Slidev engine and holds prezzi's
platform (`@prezzi/core`), the `prezzi` CLI, the Holi plugin, and an example theme, example
blocks and an example deck.

Real decks do not live here. They live with the material they belong to (in a Holi vault, as
`<name>.deck` folders) and open through the plugin. Never commit a customer deck, a
customer's name or logo, or material from a real talk.

## Layout

```text
packages/core/                     @prezzi/core: the editor, audience, images, export, views (a Slidev addon)
packages/slidev, client, parser, types   Slidev v52.16.0, vendored (UPSTREAM.md lists our edits)
packages/cli/                      @prezzi/cli: the `prezzi` command
examples/theme-syv/                an example theme (`theme: syv`) built on core's contract
examples/blocks/                   example slide blocks for that theme (`@syv/slidev-blocks`)
presentations/_template/           the generic starter `prezzi new` copies
presentations/29-11-2026-prezzi-demo/   an example deck using the example theme
holi/, bin/holi-*.mjs, holi-plugin.json, scripts/holi-*   the Holi plugin
.agents/skills/                    skills for coding agents
```

## Commands

Node.js ≥20.12 and pnpm 11 (`corepack enable`).

```bash
make install                      # pnpm install, pnpm engine:build, link ~/.local/bin/prezzi
pnpm demo                         # the example deck, with the editor
pnpm test                         # every test; CI runs the same
pnpm engine:build                 # after editing packages/{slidev,parser,types}
prezzi                            # interactive: pick a deck, run, open, export, build, new
prezzi dev <deck|path>            # a deck in presentations/ by (part of) its name, or any deck folder
prezzi export <deck|path> --format html|pdf|pptx|png
prezzi new "Launch review" --theme <name>   # presentations/DD-MM-YYYY-launch-review
DECK=<slug> pnpm dev|build|export # the same through pnpm, for a deck in presentations/
```

`pnpm new` is `prezzi new`. `prezzi --help` documents every flag. Dev servers are children of
the CLI on free ports from 3040 up; quitting stops them. Inside a checkout or worktree `prezzi`
uses that checkout; elsewhere, the checkout it is linked from. Decks in `presentations/[!_]*`
are workspaces named `@prezzi-deck/<slug>`; run `pnpm install` after scaffolding one (`prezzi
new` does). There are no lint or typecheck commands, and decks have no tests: verify a slide by
rendering it (below).

## How the pieces fit

**The engine loads `@prezzi/core` for every deck** (`resolveAddons` in
`packages/slidev/node/integrations/addons.ts`), resolved from the engine's own package. A deck
neither declares nor installs it. Core is a Slidev addon: its `setup/main.ts`,
`setup/vite-plugins.ts`, `custom-nav-controls.vue`, `presenter-panel.vue`, `styles/` and
`components/` load beside the theme's.

**Core never knows about a theme.** Themes hook in through a contract, documented in
`packages/core/README.md`:

- `--prezzi-*` tokens for core's UI, with defaults in `:where()` that follow light/dark; a
  theme sets them on `:root`.
- `data-frontmatter="<field>"` plus `fieldStyle`/`fieldHtml` from `@prezzi/core/layout` to make
  a layout's frontmatter text editable; `data-visual-ignore` on chrome such as a footer.
- every root's nav controls, presenter panel, setup and styles load side by side.
- a theme may ship `template/slides.md`, which `prezzi new --theme <name>` starts from.

Never test for a theme's class names or layouts in core; extend the contract instead and
implement it in the example theme.

**The examples are examples.** `examples/theme-syv` shows a full theme on the contract (two
presets switched live, semantic tokens, primitives, a slide frame, layouts, its own nav
control and starter); `examples/blocks` shows compositions built on it. The root package
declares both so a deck anywhere (a vault) can say `theme: syv`.

**Workspaces are wired by `pnpm-workspace.yaml`**: `packages/*`, `examples/*` and
`presentations/[!_]*`. It also merges Slidev's `catalogs:`; the vendored packages resolve their
dependencies via `catalog:`. Workspace dependencies use `"workspace:*"`, and a package declares
every package it imports by name.

## Slide text and the visual editor

Every word on a slide lives in `slides.md` as an HTML element holding plain text, or text with
the inline formatting tags `<strong>`, `<em>`, `<u>`, `<s>` and
`<span style="font-size: …; color: …">` (`packages/core/setup/visual-inline.ts`), because that
is the only text the visual editor can save. The editor checks where text comes from before it
allows typing: text rendered by a `.vue` file, written as Markdown, or not found in `slides.md`
is outlined as locked, with a note saying where it lives. Never make text look editable unless
an edit to it will be saved.

- Content and layout are HTML and CSS on the `default` layout. Repeat markup instead of
  looping over arrays.
- Behaviour is a directive (`packages/core/directives/`, registered in `setup/main.ts`), such
  as `v-countup`. A directive must not rewrite its element's text; paint over it, as
  `countup.ts` does.
- Components are for graphics computed from data and for stateful mockups. They take text as
  slot content or as literal props written in `slides.md`, and mark the element showing a text
  prop with `data-visual-prop="label"` (`steps.1` for a list item). A deck component that shows
  a `string` or `string[]` prop without the marker fails to load (`setup/prop-text-check.ts`,
  run by the `prezzi-editable-prop-text` Vite plugin in dev, export and build).

`.agents/skills/prezzi-dev/references/authoring.md` has the full rule with examples.

The editor has one UI surface: Slidev's nav bar, rendered by core's `custom-nav-controls.vue`
from the shared `editorUi` store (`setup/visual-editor-ui.ts`). Add editor UI there; never a
floating panel. The + menu adds the kinds in `setup/visual-elements.ts`, written to
`slides.md` as HTML marked `data-visual-inserted="<kind>"`; a new kind is one entry there.

**Image from prompt** has the machine's own image model draw an image, saved and inserted like
an upload. The model is configured per machine, never in a deck and never sent to the
browser: `{ "image": { "provider": "huggingface" | "openai" | "elevenlabs", "key": "…",
"url": "…", "model": "…" } }` in `~/.config/prezzi/config.json`, overridden field by field by
`PREZZI_IMAGE_PROVIDER` / `_URL` / `_KEY` / `_MODEL` (`packages/cli/lib/image-config.mjs`).
The provider calls are in `packages/core/setup/image-generate.ts`, the dev-server route
(`/__prezzi_image`) in `setup/image-upload.ts`, and the nav's prompt in `setup/image-prompt.ts`.

## Language

prezzi's own text is English by default. A deck's `language:` headmatter, else the machine's
`language` in `~/.config/prezzi/config.json` (or `PREZZI_LANGUAGE`), picks another; `en` and
`da` are supported. Messages live in `packages/core/i18n/` (`en.ts` is the source of truth,
`da: Messages` must match it). Read `t` from `packages/core/i18n/index.ts` when the text is
shown, never at module load; the `prezzi-language` Vite plugin and `setup/main.ts` set it at
startup. New user-facing text goes into every language file.

## Audience participation

Decks with `audience: true` can run polls, word clouds, Q&A and quizzes answered from phones.
Phones join through a relay ([syv-ai/join](https://github.com/syv-ai/join)), never through the
dev server; core's `setup/audience-plugin.ts` is the relay's host inside the dev server. It
opens a room only when presenter view opens (its panel, `presenter-panel.vue`, runs the talk)
or **Test with phone** is pressed. A room opens in rehearsal; **Go live** starts the real session
in the same room. The relay's address and token come from `~/.config/prezzi/config.json` or
`PREZZI_JOIN_URL` / `PREZZI_JOIN_TOKEN`. Answers are saved to `<deck>/audience/` (gitignored),
and exports show the newest real session's results. `prezzi audience simulate` fakes phones.
`.agents/skills/prezzi-dev/references/audience.md` is the author's guide.

## Owning the engine

The Slidev runtime is vendored under `packages/{slidev,client,parser,types}` at tag
**v52.16.0**. `UPSTREAM.md` records the tag and every file we carry an edit in: one entry per
file, describing the file's whole difference from upstream. A change to an engine file updates
that file's entry in the same commit (add, rewrite, or remove it when the file is back to
upstream); never add a second entry for a file. Prefer a change in core over one in the
engine. `packages/{slidev,parser,types}` build via tsdown (`pnpm engine:build`);
`packages/client` is consumed as source. The root `tsconfig.json` and `tsdown.config.ts` are
vendored too. To sync a newer upstream, three-way merge the four packages against the
recorded base.

## Visual slide verification

`pnpm build` only proves a deck compiles. Render slides to PNG and look at them:

```bash
cd presentations/<slug> && pnpm exec slidev export slides.md --format png --output <out-dir>
```

This writes `1.png`, `2.png`, … at 2560×1440. Do it whenever a visual bug is reported, while
iterating on spacing or alignment, and before calling a layout or styling change done. For a
change to core's look, check a deck on Slidev's default theme as well as the example theme.
Write the output to a scratch directory, not inside the repo.

## Holi plugin

This repository is also a Holi community plugin (`holi-plugin.json`, found on GitHub by the
`holi-plugin` topic). In a vault, a folder named `<name>.deck` holding a `slides.md` opens as
the live deck. Holi runs `scripts/holi-setup.sh` once (install, then `engine:build`) and
`bin/holi-serve.mjs <slides.md> --port <port>` per opened deck. `bin/holi-slidev.mjs` runs the
vendored CLI through `node_modules/@slidev/cli`, which puts the engine in global mode, so a
deck outside `presentations/` resolves its theme and addons from this checkout. Decks export
from the nav bar's export menu: core's dev server runs `prezzi export` on the deck
(`/__prezzi_export`) and answers with the file, which Holi saves through its own dialog. The
pop-out menu opens presenter view, a slides-only stage view (`?stage`) or the notes in the
default browser; the deck's Holi tab must stay open, since it holds the server.

The plugin ships one skill to a vault's agent, `holi/skills/using-prezzi` (decks in a vault,
rendering, exporting, presenting, filing issues). Holi copies it into the vault following its
links: `template.md` links to `presentations/_template/slides.md`, and `references/` holds links
to `.agents/skills/prezzi-dev/references/{authoring,audience}.md` and to `.agents/skills/slidev`.
Holi never removes a skill a plugin stops listing, so the skill tells a vault's agent how to
clear the separate `slidev` skill earlier versions installed.

To release, bump `version` in `holi-plugin.json`: Holi installs tags, and merging a bump to
`main` tags that commit `v<version>` (`.github/workflows/holi-release.yml`,
`scripts/holi-release.mjs`). A PR that changes what the plugin ships (`packages/`, `examples/`,
`holi/`, `bin/`, the skills) without a bump gets a warning; a version that goes backwards fails.

The workflows run on GitHub-hosted runners (`ubuntu-latest`), free for a public repository. The
Actions variable `RUNNER` can name another runner label; pull requests from forks run someone
else's code and so always stay on a GitHub-hosted runner. Never route fork pull requests to a
self-hosted runner.

## Working style

Work on a feature branch and open a pull request. Example decks are named
`DD-MM-YYYY-<name-in-kebab-case>` like any deck. Resolve ambiguity from the request or the code
where possible; ask when information is genuinely missing rather than guessing. If a change
would put theme-specific behaviour in core, or core behaviour in a theme, flag it and offer to
put it in the right place.

## Skills

Skills live in `.agents/skills/`. Do not duplicate skill files elsewhere; link to them.

- **`prezzi-dev/`** — working on prezzi: where a change belongs, the core/theme contract, the
  editor's text contract, the engine, verification and the plugin. Its `references/`
  (`authoring.md`, `audience.md`) are the rules for writing slides, shared with the vault
  skill `holi/skills/using-prezzi`.
- **`slidev/`** — general Slidev knowledge, originally from a third-party skills manager and
  now maintained here; refresh it against upstream (`slidevjs/slidev`) by hand. The vault
  skill bundles it as `references/slidev/`.
