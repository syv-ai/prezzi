<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset=".github/assets/prezzi-wordmark-dark.svg">
    <img src=".github/assets/prezzi-wordmark-light.svg" alt="prezzi" width="260">
  </picture>
</p>

<p align="center">
  <strong>Beautiful, interactive slide decks for the agentic era</strong>
</p>

<p align="center">
  <a href="https://syv-ai.github.io/prezzi/">Live demo</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#make-a-deck">Make a deck</a> ·
  <a href="#bring-your-own-theme">Themes</a> ·
  <a href="#audience-participation">Audience</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
</p>

<p align="center">
  <img src=".github/assets/edit.webp" alt="Double-clicking a slide title and typing; the same line changes in slides.md next to it." width="100%">
</p>

prezzi is a tool for creating beautiful, animated and interactive presentations. It's based on [Slidev](https://sli.dev) and then adds the parts that makes it fun to create slides.
The idea is to build slides with agents, but with prezzi you can also edit slides visually, and the changes are written straight back to `slides.md`. The deck stays a text file you and agents can diff and review.

- **A visual editor** <br>
  Double-click text to edit it, drag to move, resize and rotate, format with the usual shortcuts, and add text, images and audience elements from the + menu.
  
- **Audience participation** <br>
  Polls, word clouds, Q&A and quizzes, answered from phones and run from presenter view.
  
- **Images generation** <br>
  Drawn by an image model you configure on your machine.
  
- **One-click export** <br>
  from the deck itself: a single HTML file that keeps animations, PDF (with or without click steps) and PowerPoint.
  
- **Presenter views** <br>
  in their own windows: presenter view, a slides-only stage view for the projector, and the notes.
  
- **A CLI** <br>
  `prezzi`, to run, export, build and scaffold decks, from any folder.

It works with any Slidev theme. Its interface is in English and Danish is available as a second locale. (`language: da`).

<p>
  <img src=".github/assets/format.webp" alt="Selecting a word, making it bold and coloured from the nav bar, then opening the + menu." width="49%">
  <img src=".github/assets/presets.webp" alt="Switching the example theme between its dark and light presets while moving through the deck." width="49%">
</p>
<p><sub>Left: formatting and the + menu live in Slidev's own nav bar. Right: the example theme switches between two presets live.</sub></p>

<p>
  <img src=".github/assets/presenter.webp" alt="Presenter view with a poll: phones answer, the bars fill, then Go live starts the real session." width="100%">
</p>
<p><sub>A poll in presenter view. Answers come in during rehearsal; <b>Go live</b> starts the real count.</sub></p>

## Quick start

The example deck is online at [syv-ai.github.io/prezzi](https://syv-ai.github.io/prezzi/), to click through before you install anything. It's view-only there; the editor needs the deck running on your machine.

You need Node.js 20.12 or later and pnpm 11 (`corepack enable`).

```bash
git clone https://github.com/syv-ai/prezzi.git && cd prezzi
make install      # dependencies, the engine build, and `prezzi` on your PATH
pnpm demo         # opens the example deck
```

In the deck, double-click any text and type. Then look at `git diff`: the change is already in `presentations/29-11-2026-prezzi-demo/slides.md`. The lock in the nav bar turns editing off when you present.

`make install` links the CLI to `~/.local/bin/prezzi`; make sure that folder is on your `PATH`.

## Make a deck

```bash
prezzi new "Launch review"                # Slidev's default theme
prezzi new "Launch review" --theme syv    # the example theme, from its own starter
prezzi                                    # pick a deck: run, open, export, build
```

Decks don't have to live in this repository. Point the CLI at any deck folder and it runs with this checkout's engine:

```bash
prezzi dev ~/talks/launch-review
prezzi export ~/talks/launch-review --format html
```

Write slides as HTML on the `default` layout; that is what the editor can edit. [`authoring.md`](.agents/skills/prezzi-dev/references/authoring.md) has the rules, and `prezzi --help` every command and flag.

## Bring your own theme

Any Slidev theme works as is. To make prezzi's editor and menus match it, and to make the theme's own layouts editable, a theme uses a small contract: a handful of `--prezzi-*` CSS
variables, a `data-frontmatter` attribute and two helpers. [`packages/core/README.md`](packages/core/README.md) describes it, and [`examples/theme-syv`](examples/theme-syv) implements all of it.

## Audience participation

Phones join through a small relay, [syv-ai/join](https://github.com/syv-ai/join), which you deploy once and point prezzi at in `~/.config/prezzi/config.json`. The [audience guide](.agents/skills/prezzi-dev/references/audience.md) covers set-up and the flow of a talk.

## Holi

prezzi is also a plugin for [Holi](https://github.com/syv-ai/holi): in a vault, a folder named `<name>.deck` opens as a live deck you can edit and present.

The plugin gives the vault's agent one skill, `using-prezzi`, with Slidev's own skill bundled in its references. Versions up to 0.14.4 also installed that as a separate `slidev` skill, and Holi does not remove it on update. If `.claude/skills/slidev/` is still in your vault and you have not edited it, delete it; the `using-prezzi` skill tells the agent how to check.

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

[MIT](LICENSE). prezzi includes [Slidev](https://github.com/slidevjs/slidev), © Anthony Fu, also under the MIT license; its notices are kept in `packages/{slidev,client,parser,types}`.

Made by [Syv.ai](https://syv.ai).
