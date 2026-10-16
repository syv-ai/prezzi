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

To sync a newer upstream: fetch the new tag, and three-way merge the four
package dirs against this base. Our packages (packages/theme-syv, packages/blocks)
have distinct names and are never touched by an upstream sync.

Local edits on top of pristine upstream (keep this list current):
- packages/client/internals/ShikiEditor.vue — mounts @syv/slidev-blocks BlockFieldHints
- packages/client/internals/SideEditor.vue — schema-driven widget form (@syv/slidev-blocks BlockForm) for block slides, with a widgets/code toggle and a frontmatter-patch save
- packages/slidev/node/vite/loaders.ts — flag frontmatter-patch saves for HMR (hmrSlidesIndexes) so the canvas $frontmatter repaints live; without it a frontmatter-only patch leaves the slide's virtual module stale
- packages/slidev/node/vite/imageUpload.ts and index.ts — serve-only POST /__slidev/upload-image endpoint saves validated raster image uploads to public/uploads for persistence across reloads and builds
- packages/slidev/node/virtual/configs.ts — reactive/HMR config virtual module
- packages/slidev/node/vite/importGuard.ts — let public-dir assets through the slide import guard; Vite resolves `<img src="/file.png">` to the URL itself, which the guard read as a filesystem path outside server.fs.allow
- packages/client/pages/play.vue — nav dock centred at the bottom; the nav slides up from the bottom edge (hover strip, focus) instead of fading, and stays up while `navPinned` is set (the theme's editor controls pin it for unsaved work and messages)
- packages/client/internals/NavControls.vue — bar items centred, and a `slidev-nav-bar` class the theme styles from its preset tokens
- packages/client/state/storage.ts — `navPinned` ref
- packages/client/logic/dark.ts — `themeColorSchema` ref: a theme can drive dark mode (Syv: the night/paper preset), winning over `colorSchema`, so Slidev's chrome follows the preset
