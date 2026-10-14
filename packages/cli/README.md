# prezzi

Interactive launcher for the decks in this repo.

```bash
make install       # once, from the repo root: pnpm install, engine build, then
                   # pnpm prezzi:link (symlinks ~/.local/bin/prezzi to this package's bin)
prezzi             # pick a deck: start/stop, open, export PDF/PNGs, build, new, archive
prezzi dev northwind   # run one deck until Ctrl+C (--no-open to skip the browser)
prezzi new "C25 Summit" --preset night   # presentations/DD-MM-YYYY-c25-summit
prezzi export northwind --format png         # into the deck's slides-export/ (gitignored)
prezzi build northwind
```

`<deck>` is a directory under `presentations/` or a unique part of its name.

- **Servers are foreground.** They run as children of `prezzi`, on free ports from
  3040 up, and stop when it quits (menu, Esc, Ctrl+C, or a closed terminal).
  Nothing is left running in the background and there is no state file.
- **Which checkout.** Inside a prezzi checkout or worktree, `prezzi` uses that
  checkout's decks and engine; elsewhere it uses the checkout it is linked from.
- **Setup on demand.** Before starting, exporting or building, it runs
  `pnpm engine:build` if the vendored engine has no `dist/`, and `pnpm install`
  if the deck has no workspace link.
- **`new`** prompts for anything not given by flags (name defaults to a random
  `adjective-noun`, title to the name, preset to `paper`). With `--yes`, or when
  not on a terminal, it takes the defaults. It runs `pnpm install` afterwards.
- **Archive.** Archived decks aren't workspaces and don't run on the current
  engine. If one has a local `dist/` from when it was delivered, `prezzi` serves it.

Tests: `pnpm --filter @syv/prezzi test`.
