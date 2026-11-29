# prezzi

**Slides you can edit in the browser, kept as plain text.**

prezzi is [Slidev](https://sli.dev) with the parts you need to actually give talks with it:

- **A visual editor.** Click a slide's text to edit it, drag to move, resize and rotate,
  format with the usual shortcuts. Every edit is written back to `slides.md`, so the deck stays
  a text file you can diff, review and hand to an agent.
- **Audience participation.** Polls, word clouds, Q&A and quizzes the audience answers from
  their phones, run from presenter view.
- **Images from a prompt**, drawn by an image model you configure on your machine.
- **One-click export** from the deck itself: a single HTML file that keeps animations, PDF (with
  or without click steps) and PowerPoint.
- **Presenter views** in their own windows: presenter view, a slides-only stage view for the
  projector, and the notes.
- **A CLI**, `prezzi`, to run, export, build and scaffold decks, from any folder.

Its interface is in English, with Danish available (`language: da`), and it works with any
Slidev theme. The repository includes an example theme and a set of example
slide blocks to show how a theme plugs in.

## Quick start

You need Node.js 20.12 or later and pnpm 11 (`corepack enable`).

```bash
git clone https://github.com/syv-ai/prezzi.git && cd prezzi
make install      # dependencies, the engine build, and `prezzi` on your PATH
pnpm demo         # opens the example deck
```

In the deck, unlock the editor in the nav bar and double-click any text. Then look at
`git diff`: the change is already in `presentations/29-11-2026-prezzi-demo/slides.md`.

`make install` links the CLI to `~/.local/bin/prezzi`; make sure that folder is on your `PATH`.

## Make a deck

```bash
prezzi new "Launch review"                # Slidev's default theme
prezzi new "Launch review" --theme syv    # the example theme, from its own starter
prezzi                                    # pick a deck: run, open, export, build
```

Decks don't have to live in this repository. Point the CLI at any deck folder and it runs with
this checkout's engine:

```bash
prezzi dev ~/talks/launch-review
prezzi export ~/talks/launch-review --format html
```

Write slides as HTML on the `default` layout; that is what the editor can edit.
[`authoring.md`](.agents/skills/prezzi-dev/references/authoring.md) has the rules, and
`prezzi --help` every command and flag.

## Bring your own theme

Any Slidev theme works as is. To make prezzi's editor and menus match it, and to make the
theme's own layouts editable, a theme uses a small contract: a handful of `--prezzi-*` CSS
variables, a `data-frontmatter` attribute and two helpers.
[`packages/core/README.md`](packages/core/README.md) describes it, and
[`examples/theme-syv`](examples/theme-syv) implements all of it.

## Audience participation

Phones join through a small relay, [syv-ai/join](https://github.com/syv-ai/join), which you
deploy once and point prezzi at in `~/.config/prezzi/config.json`. The
[audience guide](.agents/skills/prezzi-dev/references/audience.md) covers set-up and the flow
of a talk.

## Holi

prezzi is also a plugin for [Holi](https://github.com/syv-ai/holi): in a vault, a folder named
`<name>.deck` opens as a live deck you can edit and present.

## What's in the repository

```text
packages/core/       @prezzi/core: the editor, audience, images, export and views (a Slidev addon)
packages/cli/        the prezzi CLI
packages/slidev, client, parser, types   Slidev v52.16.0, vendored; UPSTREAM.md lists our changes
examples/theme-syv/  an example theme built on prezzi's contract
examples/blocks/     example slide blocks for that theme
presentations/       the starter template and the example deck
holi/, bin/          the Holi plugin
```

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Coding agents start from [AGENTS.md](AGENTS.md).

## License

[MIT](LICENSE). prezzi includes [Slidev](https://github.com/slidevjs/slidev), © Anthony Fu,
also under the MIT license; its notices are kept in `packages/{slidev,client,parser,types}`.

Made by [Syv.ai](https://syv.ai).
