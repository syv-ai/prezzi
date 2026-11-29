# prezzi

Interactive launcher for the decks in this checkout, and a one-shot CLI for any deck folder.

```bash
make install       # once, from the repo root: pnpm install, engine build, then
                   # pnpm prezzi:link (symlinks ~/.local/bin/prezzi to this package's bin)
prezzi             # pick a deck: start/stop, open, export HTML/PDF/PNGs, build, new
prezzi dev demo    # run one deck until Ctrl+C (--no-open to skip the browser)
prezzi new "Launch review" --theme syv   # presentations/DD-MM-YYYY-launch-review
prezzi export demo --format html         # one file to share; keeps animations
prezzi export demo --format png          # into the deck's slides-export/ (gitignored)
prezzi --help                            # every command, flag, default and output path
prezzi build demo
```

`<deck>` is a directory under `presentations/`, a unique part of its name, or a path to any
deck folder (such as a Holi vault's `talk.deck`).

- **Servers are foreground.** They run as children of `prezzi`, on free ports from
  3040 up, and stop when it quits (menu, Esc, Ctrl+C, or a closed terminal).
  Nothing is left running in the background and there is no state file.
- **Which checkout.** Inside a prezzi checkout or worktree, `prezzi` uses that
  checkout's decks and engine; elsewhere it uses the checkout it is linked from.
- **Setup on demand.** Before starting, exporting or building, it runs
  `pnpm engine:build` if the vendored engine has no `dist/`, and `pnpm install`
  if the deck has no workspace link.
- **`new`** prompts for anything not given by flags (name defaults to a random
  `adjective-noun`, title to the name, theme to Slidev's `default`; a theme that ships
  `template/slides.md` starts the deck from it). With `--yes`, or when
  not on a terminal, it takes the defaults. It runs `pnpm install` afterwards.
- **Export formats.** `pdf`, `png` and `pptx` (slides as images, with notes) are
  static (`--with-clicks` gives a page per click step, `--range 3-10` a part). `html` is a single self-contained file that opens from disk
  and keeps click steps, transitions and animated components. It builds a copy
  of the deck with hash routing and no code splitting, then inlines the script,
  styles and every referenced file, with images re-encoded to at most 2560px
  in headless Chromium.

Tests: `pnpm --filter @prezzi/cli test` for the CLI alone, `pnpm test` from the root for everything.
