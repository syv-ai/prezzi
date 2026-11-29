# Contributing to prezzi

Thanks for helping. This guide gets you from a fresh clone to a pull request.

## Set up

Node.js 20.12 or later and pnpm 11 (`corepack enable`).

```bash
make install                         # pnpm install, pnpm engine:build, link ~/.local/bin/prezzi
pnpm exec playwright install chromium   # once, for exports and the browser tests
pnpm test                            # should pass before you change anything
pnpm demo                            # the example deck, with the editor
```

## Find your way around

| You want to change | Look in |
| --- | --- |
| The editor, audience, images, export, presenter views | `packages/core/` (`setup/` for logic, `custom-nav-controls.vue` for the nav bar UI) |
| How a theme hooks into prezzi | `packages/core/README.md` (the contract), `packages/core/layout.ts`, `packages/core/styles/index.css` |
| The `prezzi` command | `packages/cli/lib/` |
| Slidev itself | `packages/{slidev,client,parser,types}`; read "Changing the engine" first |
| The example theme or blocks | `examples/theme-syv/`, `examples/blocks/` |
| The Holi plugin | `holi/`, `bin/holi-*.mjs`, `holi-plugin.json` |

`AGENTS.md` explains the architecture in more depth; it is written for coding agents but reads
fine for people.

## The development loop

- Run the demo (`pnpm demo`) or any deck (`prezzi dev <deck|path>`). Changes in
  `packages/core` and `packages/client` reload in the browser; a change to a Vite plugin
  (`setup/vite-plugins.ts` and what it imports) needs a restart of the dev server.
- After editing `packages/{slidev,parser,types}`, run `pnpm engine:build`.
- `pnpm test` runs every test. Add a test for a behaviour change; most of core's logic has
  plain unit tests next to it (`setup/*.test.mjs`).
- `pnpm build` only proves a deck compiles. When a change affects how slides look, render them
  and look:

  ```bash
  cd presentations/29-11-2026-prezzi-demo
  pnpm exec slidev export slides.md --format png --output /tmp/prezzi-check
  ```

  For a change to core's look, check a deck on Slidev's default theme too
  (`prezzi new "Check"` makes one).

## Rules that keep prezzi working

- **Core stays theme-neutral.** Nothing in `packages/core` may test for a theme's class names,
  layouts or tokens. When core needs something from themes, extend the contract in
  `packages/core/README.md` and implement it in the example theme.
- **Every word on a slide must be saveable.** The editor only saves plain HTML text in
  `slides.md`; it locks anything else and says why. Never make text look editable unless an
  edit to it will be saved. `.agents/skills/prezzi-dev/references/authoring.md` has the rules.
- **Changing the engine.** Prefer a change in core. When the engine must change, add or rewrite
  that file's entry in `UPSTREAM.md` in the same commit: one entry per file, describing its
  whole difference from Slidev v52.16.0.
- **No real decks or customer material.** Decks in `presentations/` are examples. Don't commit
  a real talk, a customer's name or logo, or anything you could not publish.
- **CSS class names carry a prefix** (`prezzi-…` in core). UnoCSS turns bare short names such
  as `pt` or `ms` into spacing utilities.

## Pull requests

Work on a branch and open a pull request against `main`. Describe what changed and why, and
how you checked it (tests, rendered slides). CI runs `pnpm test`.

If your change touches what the Holi plugin ships (`packages/`, `examples/`, `holi/`, `bin/`,
the skills), bump `version` in `holi-plugin.json` in the same PR, or leave it for a later one;
CI reminds you either way. Merging a bump to `main` tags the release.

## Reporting a bug

Open an issue with what you did, what you expected and what happened, the smallest slide
markup that shows it, and the theme the deck uses. Leave out anything from a real deck you
don't want public.

## License

By contributing you agree that your contribution is licensed under the [MIT license](LICENSE).
