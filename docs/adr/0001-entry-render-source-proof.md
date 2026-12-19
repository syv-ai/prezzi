# 0001: Snapshot-bound entry installation proof

- Status: Accepted
- Date: 2026-12-12

## Context

Holi needs evidence that the active Prezzi slide installed a particular entry
snapshot. Loading the iframe, reading the file, receiving a visual-editor revision,
or mounting an outer slide wrapper does not establish that fact. Slide modules and
their descendants load asynchronously, and the editor deliberately holds HMR while
text has focus.

## Options considered

- Hash the current file when the page loads or updates: associates new bytes with
  potentially old output.
- Attach a mutable stamp to slide metadata: an old slide can observe a new stamp
  without installing its compiled output.
- Carry an immutable compile stamp into the slide and witness its actual subtree:
  requires small engine changes, but ties evidence to the installed compilation.

## Decision

The engine captures `data.entry.raw` and the parsed slide content/frontmatter as a
snapshot. SHA-256 hashes the raw string's UTF-8 bytes without newline or Unicode
normalization. A temporary encoded HTML marker carries the snapshot stamp and layout
through Markdown compilation. The layout wrapper strips it and embeds the stamp in
that slide's setup script, wrapping its layout in core's installation witness.

Every entry-byte change invalidates every slide module, including comments-only and
off-slide edits. The new stamp changes setup code, so these updates remount through
normal Vue HMR rather than relabelling an old instance. Editor-held updates remain
held. Explicit `skipHmr` saves refresh the server snapshot and invalidate caches
without pushing a browser update; only a subsequent real installation can prove
them. The initial-source virtual module is invalidated for future page loads without
hot-updating the running reporter.

A narrow server-sent event stream announces invalidation before parsing/compilation.
It is independent of Vite's serialized HMR message queue: a pending import must not
hide a newer invalidation from the browser. The stream carries only stamps/status,
never source contents or arbitrary filesystem access. Reconnection replays the
latest invalidation and any parsing failure.

Core reports installation only for the current primary slide, after Vue commits its
layout subtree, Suspense resolves, and no unresolved async descendants remain.
Callbacks retain a client-generation ticket and must still match the expected
compile stamp. Vue errors, browser errors, unhandled rejections, Vite compilation
errors and stream failure fail closed. An error fallback outside the compiled slide
has no witness and cannot report installation.

The host supplies `HOLI_RENDER_BRIDGE_SCRIPT`, an explicit absolute path to a browser
ES module. Core reads only that file at server setup and exposes its exports through
`virtual:prezzi-holi-render-reporter`. It calls the host's small reporter interface;
the host alone owns nonce negotiation and message transport. Without the asset, the
factory returns null and standalone Prezzi has no witness, stream, or reporter work.

## Consequences

The fingerprint proves only the entry snapshot, not imported Markdown, assets,
sibling files, network work, animation completion, or arbitrary work scheduled after
Vue's installation has settled. Fail-closed global errors can conservatively reject
an otherwise usable slide, including unrelated unhandled browser capability errors.
A subsequent source generation or page reload is needed to retry after failure.

Real Vite/Vue/Chromium regressions exercise initial proof, exact CRLF/Unicode bytes,
comments-only invalidation, delayed and obsolete HMR, held/skipped editor updates,
unresolved and rejected imports, compilation/runtime failures, inactive slides, and
standalone operation. The
reporter test adapter captures the agreed calls, not Holi's transport. Acceptance
with the actual host asset remains an integration gate.
