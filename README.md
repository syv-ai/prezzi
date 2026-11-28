# prezzi

prezzi is the slide tool [Syv.ai](https://syv.ai) builds its talks with. It is
[Slidev](https://sli.dev) with:

- **a theme** with two presets, `night` (charcoal, Raleway, teal) and `paper` (cream,
  Fraunces), switched live from the deck's headmatter;
- **blocks**: agendas, section breaks, stats, comparisons, steps, quotes, exercises and
  more, each written as plain HTML a slide can copy;
- **a visual editor** in the dev server: click to select, double-click to edit, drag to
  move. Every edit is written back to `slides.md`, so the deck stays a text file you can
  diff and review;
- **audience participation**: polls, word clouds, Q&A and quizzes answered from phones;
- **a CLI**, `prezzi`, to run, export (HTML, PDF, PowerPoint, PNG) and scaffold decks;
- **a [Holi](https://github.com/syv-ai/holi) plugin** that opens any `<name>.deck` folder in a
  vault as a live deck.

The Slidev engine is vendored (v52.16.0, MIT) under `packages/{slidev,client,parser,types}`;
`UPSTREAM.md` records every change we carry.

## Try it

Node.js 20.12 or later and pnpm 11 (`corepack enable`) are required.

```bash
make install                         # pnpm install, build the engine, link `prezzi`
DECK=29-11-2026-prezzi-demo pnpm dev # the demo deck, at http://localhost:3030
```

Presenter view is at `/presenter`. Unlock the editor from the nav bar and change any text on
a slide; then look at `git diff`.

## Your own deck

```bash
prezzi new "Launch review" --preset night   # presentations/DD-MM-YYYY-launch-review
prezzi                                      # pick it: run, open, export, build
```

Or edit any Syv-themed `slides.md`, wherever it is, with this checkout's engine:

```bash
pnpm visual /path/to/slides.md
prezzi export /path/to/talk.deck --format html   # one file that keeps animations
```

Slides are written as inline HTML on the `default` layout, because that is what the editor
can edit. `.agents/skills/prezzi-dev/references/authoring.md` has the rules and
`references/blocks/README.md` the HTML for every block.

## Layout

```text
packages/slidev, client, parser, types   vendored Slidev engine
packages/theme-syv/                      the theme, the visual editor, audience components
packages/blocks/                         @syv/slidev-blocks: block CSS and layouts
packages/cli/                            the prezzi CLI
presentations/_template/                 the scaffold for new decks
presentations/<DD-MM-YYYY-name>/         example decks
holi/, bin/holi-*.mjs, holi-plugin.json  the Holi plugin
.agents/skills/                          skills for coding agents
```

Real decks don't live in this repository; it holds only the template and example decks.

## More

- `packages/theme-syv/README.md`: presets, tokens, primitives, and the editor in detail.
- `packages/blocks/README.md`: the blocks package.
- `packages/cli/README.md`: the CLI.
- `AGENTS.md`: architecture and conventions, for people and coding agents alike.

If fonts fall back on first run, restart the dev server: Slidev fetches them from Google
Fonts.
