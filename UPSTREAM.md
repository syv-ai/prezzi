# Vendored Slidev

These packages are vendored from https://github.com/slidevjs/slidev

- **Tag:** v52.16.0
- **Commit:** a1609ffa877a4df90ad1bf34006a85f8281097ef
- **Vendored:** 2026-07-07
- **Packages:** packages/{slidev,client,parser,types} (@slidev/cli, client, parser, types)
- **Root build config (also vendored):** tsconfig.json, tsdown.config.ts — the engine
  packages extend these via `../../` refs; without them tsdown/tsc can't resolve the
  shared base config.
- **Vendored pnpm patch:** patches/@hedgedoc__markdown-it-plugins@2.1.4.patch (referenced
  from pnpm-workspace.yaml `patchedDependencies`) — upstream's markdown-it token.mjs fix.

- **License:** Slidev is MIT. `packages/slidev/LICENSE` is upstream's own; upstream ships no
  license file in `client`, `parser` or `types` (they fall under its repository-root
  `LICENSE`), so those three carry a copy of that root file.

To sync a newer upstream: fetch the new tag, and three-way merge the four
package dirs against this base. Our packages (packages/core, packages/cli, examples/*)
have distinct names and are never touched by an upstream sync.

## Local edits

Every file in the four engine packages that differs from upstream, and how, one entry per file.
An entry describes the file's whole difference from upstream as it stands, not the change that
last touched it: this list is what an upstream sync merges against.

- **Add** an entry, in the same change, when you first edit an engine file or add one.
- **Rewrite** the existing entry when you change a file that already has one, so it covers
  everything the file now differs by. Never add a second entry for a file, and never append a
  round of changes to an entry.
- **Remove** the entry when the file is back to upstream.
- To check the list, diff the four packages against a checkout of the tag above; the files that
  differ and the entries here should match one to one.

### packages/client

- `constants.ts` — `injectionSlideReorder` and its `SlideReorder` type (`canMove`, `canDrop`, `move`, optional editor append action): an addon provides it on the app to let the slides overview reorder slides (`@prezzi/core`'s `setup/slide-reorder.ts`)
- `composables/useWakeLock.ts` — handles optional screen wake-lock request/release
  rejections locally, so browser policy denial does not become an unhandled runtime
  failure; enabled and permitted wake locks retain upstream behavior
- `internals/NavControls.vue` — bar items centred, and a `slidev-nav-bar` class that `@prezzi/core` styles from its `--prezzi-*` tokens
- `internals/QuickOverview.vue` — when `injectionSlideReorder` is provided, the cards its `canMove` allows are draggable (HTML5 drag and drop); while dragging, a bar before or after the card under the pointer marks where the slide lands, only where `canDrop` accepts it, and a drop calls `move(from, to)` with the slide's number and the number it gets. An addon may also offer an accessible final tile that appends a slide. Click and keyboard navigation are unchanged; with nothing provided the overview is upstream's
- `internals/SlideWrapper.vue` — in dev, cancels `slidev:before-rerender` for its slide when its clicks context has anything registered, so a hot update remounts that slide instead of re-rendering it (`node/vite/hmrRerender.ts`)
- `logic/dark.ts` — `themeColorSchema` ref: a theme can drive dark mode (the example Syv theme: its night/paper preset), winning over `colorSchema`, so Slidev's chrome follows the theme
- `logic/slidePath.ts` (added) — `getSlideRoutePath`: a slide's path relative to the router base; backported from upstream slidevjs/slidev#2630 (after v52.16.0), so it matches upstream from the next sync on
- `logic/slides.ts` — `getSlidePath` returns `getSlideRoutePath`, without `BASE_URL`, so a deck built with `--base` (GitHub Pages) navigates; the same backport
- `pages/play.vue` — nav dock centred at the bottom; the nav slides up from the bottom edge (hover strip, focus) instead of fading, and stays up while `navPinned` is set (`@prezzi/core`'s editor controls pin it for unsaved work and messages)
- `pages/presenter.vue` — renders `#slidev/presenter-panel` (any root's `presenter-panel.vue`; `@prezzi/core` ships the audience panel) as the first row of the notes section, capped at 45% of its height and scrolling; with no panel the row is empty
- `state/storage.ts` — `navPinned` ref

### packages/slidev

- `package.json` — depends on `@prezzi/core` (`workspace:*`), so `node/integrations/addons.ts` can resolve it from the engine's own package
- `node/cli.ts` — `server.restart()` runs the dev command's own restart (re-resolving the deck's options), not Vite's, so `@prezzi/core`'s restart button restarts Slidev fully
- `node/integrations/drawings.ts` — `writeDrawings` deletes `<no>.svg` for an empty drawing instead of leaving it, so a cleared drawing (or one `@prezzi/core` moves to another slide number when slides are reordered) does not come back on the next start. Tested by `drawings.test.ts` (added; `node --test`)
- `node/integrations/addons.ts` — every deck gets `@prezzi/core` as its first addon, resolved from the engine's own package (a dependency of `packages/slidev`), so a deck neither declares nor installs it
- `node/commands/export.ts` — exports capture each slide at the end of its CSS animations and transitions (they are made instant and running ones finished), not mid-fade
- `node/virtual/configs.ts` — reactive/HMR config virtual module
- `node/virtual/index.ts` — registers `templatePresenterPanel`
- `node/virtual/presenter-panel.ts` (added) — virtual module `/@slidev/presenter-panel`: renders every root's `presenter-panel.vue`/`PresenterPanel.vue` with no props, or nothing; mirrors `nav-controls.ts`
- `node/vite/hmrPatch.ts` — upstream forces every hot update to remount the slide (`if (false)`, so v-click resolves); it now re-renders when `hmrRerender.ts` allows it, so an edit no longer replays the slide's animations or remounts its components
- `node/vite/hmrRerender.ts` (added) — `rerenderSignature`: a hash of a compiled slide's script, plus its whole markup when it uses clicks; `patchSlideHmr` exports it from the module and re-renders on a hot update only when old and new match and the cancelable `slidev:before-rerender` it dispatches on window (detail: the slide's `no`) is not cancelled. Click use is read from the markup (click directives, `v-click`-family components, code, KaTeX and magic-move blocks) and from the page (`SlideWrapper.vue`). A slide without clicks re-renders on any markup edit, a slide with clicks remounts as upstream does. Tested against Vue's compiler output by `hmrRerender.test.ts` (added; `node --test`)
- `node/vite/importGuard.ts` — let public-dir assets through the slide import guard; Vite resolves `<img src="/file.png">` to the URL itself, which the guard read as a filesystem path outside server.fs.allow
- `node/vite/loaders.ts` — flag frontmatter-patch saves for HMR so the canvas
  $frontmatter repaints live. With the optional Holi reporter asset, compile slide
  content/frontmatter from captured entry snapshots, inject their encoded source
  stamp/layout, announce entry changes before parsing, and invalidate every slide on
  entry-byte changes (including comments/off-slide edits). Refresh the initial-source
  virtual module for new pages without hot-updating the running reporter. Explicit skipped
  saves refresh snapshots/caches without pushing HMR. A skipped save stays skipped for every
  change event that carries its text (one write can arrive as two events), until the file
  holds other text; upstream clears the skip on the first event, so a duplicate event pushed
  the skipped edit as HMR. Close source-event streams with the loader.
- `node/vite/layoutWrapper.ts` — with the optional Holi reporter asset, extract and
  strip the compile snapshot marker, use its captured layout, embed its stamp in setup,
  and wrap the actual layout subtree with core's theme-neutral installation witness.
- `node/vite/renderSource.ts` (added) — captures entry-byte SHA-256 stamps and parsed
  slide snapshots, transports compile metadata through Markdown, rejects obsolete
  snapshot commits, and serves a narrow invalidation/status event stream independently
  of Vite's serialized HMR queue. No source contents or arbitrary file access are
  exposed.
- `node/vite/render-source.test.ts` (added) — snapshot interface regression for exact
  CRLF/Unicode bytes, uncommitted editor mutations, comments-only changes and obsolete
  compilation snapshots; installation outcomes are exercised through the production
  browser in core's `test/holi-render-source.test.mjs`.

### packages/parser

- `src/config.ts` — the deck's `title` from headmatter passes through `plainTitle` (`src/utils.ts`), so a cover title formatted in the visual editor gives a plain deck title (PDF download name, presenter notes print); defaults `selectable: true` (the editor selects slide text) and `browserExporter: false` (`@prezzi/core`'s export menu replaces it)
- `src/core.ts` — `parse` and `parseSync` record the file's dominant line ending as `eol` on the `SlidevMarkdown` (CR LF when more lines end in it than in a bare LF, else LF), so `save` can write it back. A slide's `title` (and `name`) from frontmatter is used only when it is a string; otherwise the slide takes its heading as a title, as one without a title does. An unquoted `title: Øvelse: x` is a YAML mapping, and the dev server's HMR crashed on `title.trim()`. A frontmatter title passes through `plainTitle` (`src/utils.ts`), so the overview, table of contents and export outline show a formatted cover title as text
- `src/fs.ts` — `save` converts the stringified text to the file's `eol`, so an edit to a CR LF file (Windows, `core.autocrlf`) keeps it CR LF instead of rewriting every line as LF; LF files are written as upstream does
- `test/save.test.mts` (added) — saving after a slide edit keeps a CR LF file's bytes CR LF and an LF file's LF; runs against the built package (`pnpm engine:build`, then `node --test`)
- `src/utils.ts` — adds `plainTitle`: drops the inline formatting tags prezzi's visual editor writes in frontmatter (`<strong>`, `<em>`, `<u>`, `<s>`, `<span style>`) and decodes `&amp;`/`&lt;`/`&gt;`; a title without them is returned as written

### packages/types

- `client.d.ts` — declares the `#slidev/presenter-panel` module
- `src/types.ts` — `SlidevMarkdown.eol`: the line ending (`'\n'` or `'\r\n'`) the parser found and `save` writes
