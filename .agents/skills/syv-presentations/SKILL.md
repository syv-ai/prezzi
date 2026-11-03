---
name: syv-presentations
description: >
  Use when creating, editing, or managing Slidev presentations in this Syv.ai monorepo.
  Covers workflow, syv theme conventions, theme-extension recipes, content voice, and
  when to update the shared theme vs. inline a one-off.
---

# Syv.ai Slidev Presentations

This repo is a pnpm-workspaces monorepo for Syv.ai's [Slidev](https://sli.dev) decks.
The architecture is documented in `AGENTS.md`. This skill is about **how to be effective
when actually authoring decks here** — conventions, patterns, and judgment calls.

Pair this with the general `slidev` skill (also in `.agents/skills/`) for raw Slidev
syntax. This skill assumes that knowledge and focuses on Syv-specific conventions.

## When to use

Any work touching `presentations/`, `packages/theme-syv/`, slide markdown, or anything
the user describes as a deck/slide/talk/presentation.

## Decision tree

```dot
digraph syv_presentations {
  "Request: presentation work" [shape=doublecircle];
  "Creating new deck?" [shape=diamond];
  "Editing existing deck?" [shape=diamond];
  "Touching theme?" [shape=diamond];
  "Use `pnpm new`\n(see Creating below)" [shape=box];
  "Read acme's slides.md\nas live reference" [shape=box];
  "Use SyvLogo / SyvCustomerLogo\nand theme layouts" [shape=box];
  "Add to theme, not inline\n(see Theme extension below)" [shape=box];

  "Request: presentation work" -> "Creating new deck?";
  "Creating new deck?" -> "Use `pnpm new`\n(see Creating below)" [label="yes"];
  "Creating new deck?" -> "Editing existing deck?" [label="no"];
  "Editing existing deck?" -> "Read acme's slides.md\nas live reference"
    [label="yes"];
  "Editing existing deck?" -> "Touching theme?" [label="no"];
  "Read acme's slides.md\nas live reference"
    -> "Use SyvLogo / SyvCustomerLogo\nand theme layouts";
  "Touching theme?" -> "Add to theme, not inline\n(see Theme extension below)"
    [label="yes"];
}
```

## Creating a new deck

1. Confirm the slug with the user: `DD-MM-YYYY-<short-kebab>` (the scaffolder enforces
   this regex). Don't invent it — ask if the date or short name is unclear.
2. Run: `pnpm new -- <slug> "<Title>" "<Optional subtitle>" --preset=paper|night`. The
   `--preset` flag is required (no default). `paper` = cream/Fraunces editorial style;
   `night` = dark/teal/Raleway tech-pitch style. See `CONTEXT.md` if unsure which to
   pick. Don't manually copy `_template/` — the script does substitutions you'll miss.
3. Run `pnpm install` at the root. The new workspace isn't linked until you do.
4. Run `DECK=<slug> pnpm dev` and let the user open the browser. The dev server is the
   only verification path — there are no tests.

If the user names a deck without giving a title, ask. Don't fabricate.

## Editing slides

There are two canonical decks. **Read the one that matches the visual baseline you're
working with before authoring or restructuring slides.**

- **Dark / teal / Raleway** → `archive/19-05-2026-acme/slides.md`. Cover
  composition, two-cols with right divider, big-number stats, customer-logo grid,
  section dividers, closing slide.
- **Light / cream / Fraunces editorial** →
  `archive/17-06-2026-example-co-it-1-1/slides.md` + `style.css`. Eyebrows, section
  letters (A/B/C/D), `rule-left` two-columns, chips, `editorial-row`, `pull-quote`,
  `display-title`. The `archive/19-06-2026-acme-scan` deck extends the same baseline
  recolored to navy.

When you need a specific layout pattern, grep the matching canonical deck for an
analogous slide and adapt rather than inventing from scratch.

**Write slides as inline HTML on the `default` layout.** That is the only form the
visual editor can edit, and every deck is edited in the browser during review. Use
the block compositions for the markup: `references/blocks/html-form.md` has a
copy-ready snippet for each block, and the catalogue below describes what each block
is for. Do not set `layout: <block>` on new slides; the frontmatter form is legacy and
stays only in older decks. Quote a frontmatter value that holds `: `
(`title: 'Øvelse: vend bordet'`); unquoted, YAML reads it as a mapping, not text. The canonical decks are the right place to look for slide
*patterns* not yet promoted to a block — when you find such a pattern, flag it to the
user as a candidate for a new block.

## Blocks catalogue

Pre-built slide compositions ship from `@syv/slidev-blocks`. The catalogue lives at
`references/blocks/`. Browse it by family — each family's `index.md` compares its
variants so you can pick fast, and `html-form.md` gives the HTML to paste for each.
The per-block pages still show the frontmatter schema; read them for the fields and
their meaning, then write the slide in the HTML form.

Currently shipped:

- **agenda** (`references/blocks/agenda/index.md`) — one layout, three modes
  (schedule / numbered / plain) via the per-item marker and `numbered`.
- **cover** (`references/blocks/cover/index.md`) — opening slide. Variants:
  `cover-classic`, `cover-centered`.
- **section** (`references/blocks/section/index.md`) — chapter break. Variants:
  `section-letter`, `section-numbered`.
- **stat** (`references/blocks/stat/index.md`) — slides centered on a figure.
  Variants: `stat-grid` (1-8 stats; 1-4 in one row, 5-8 wrap to two rows; a single
  stat is the hero composition), `stat-prose`.
- **question** (`references/blocks/question.md`) — workshop prompt or section anchor.
- **exercise** (`references/blocks/exercise.md`) — hands-on task following the slide that
  introduces the concept: numbered steps + optional what-to-watch-for rail.
- **pull-quote** (`references/blocks/pull-quote.md`) — big quote with attribution.
- **case-card** (`references/blocks/case-card.md`) — customer case study with prose +
  outcomes.
- **compare** (`references/blocks/compare.md`) — 2/3/4 concepts side-by-side.
- **numbered-steps** (`references/blocks/numbered-steps.md`) — ordered process list.
- **image-full-bleed** (`references/blocks/image-full-bleed.md`) — full-bleed image +
  optional caption bar.
- **quadrant-2x2** (`references/blocks/quadrant-2x2.md`) — interactive 2×2 decision
  frame.
- **customer-logos** (`references/blocks/customer-logos.md`) — interactive logo grid.
- **miro-board** (`references/blocks/miro-board.md`) — embed a public Miro board as a
  live iframe for architecture drawings.

To use a block:

1. Ensure the deck declares the addon in headmatter: `addons: ['@syv/slidev-blocks']`.
   The template scaffolded by `pnpm new` already does. The addon ships the block
   styles globally, which is what makes the HTML form render like the block.
2. Copy the block's snippet from `references/blocks/html-form.md` into the slide and
   replace the text. Keep one HTML block per slide with no blank lines inside it.
3. Only `case-card`, `customer-logos`, `quadrant-2x2`, `miro-board` and the plots are
   still used as `layout: <name>` with frontmatter; those slides are not editable in
   the browser.

**The cover goes in the headmatter, not a separate slide.** Slidev treats the headmatter
block as slide 1's frontmatter — authoring the cover as its own second slide leaves a
blank `default`-layout page at the front of the deck. Put `layout: cover-classic` (or
`cover-centered`), `chip`, and `subtitle` directly in the headmatter; the deck-level
`title` doubles as the cover title.

Blocks reference semantic tokens (`--bg`, `--fg`, `--accent`, `--font-display`), so the
same layout renders correctly under either preset. Don't override the tokens inline —
adjust the theme if the colors are wrong globally.

## Text, behaviour and components

**Every word on a slide lives in `slides.md`, as an HTML element holding plain text or text with the inline formatting tags `<strong>`, `<em>`, `<u>`, `<s>` and `<span style="font-size: …; color: …">`.** The visual
editor can only save text it finds there. Text that a `.vue` file renders (a template
string, a `v-for` over a script array, a computed prop) is shown as locked in the editor,
with a note naming the file. Choose the lightest tool that keeps the text in `slides.md`:

1. **HTML and CSS: the default.** Lists, grids, file trees, timelines and diagrams built
   from boxes are repeated HTML, styled by theme classes. Repeat the markup; don't loop
   over an array. Reveals are `v-click` / `v-clicks` on the HTML itself.
2. **Theme directives for behaviour.** Behaviour attaches to an existing element, which
   keeps its text: `<div class="stat" v-countup>6.214</div>` counts the number up each
   time the slide is shown (`v-countup="{ duration: 3200, delay: 400 }"` to tune it).
   Directives live in `packages/theme-syv/directives/` and are registered in
   `setup/main.ts`. A directive never rewrites the element's text: it paints over it
   (see `countup.ts`), so the editor always reads and saves what `slides.md` says. Add a
   new directive there rather than a deck component when the need is behaviour.
3. **Components only for graphics computed from data** (charts, geometry, a stair whose
   steps come from a `:focus` prop) and for real interactive mockups with state. A
   component takes its words from `slides.md`, which the editor can save: as slot
   content, or as literal text props when the component places the words itself (a
   label per bar, a list of steps):

   ```html
   <MaturityStairs :focus="3"><p class="stair-label">Fra 2 til 3</p></MaturityStairs>
   <Flow title="Sådan går en sag" :steps="['Indberet', 'Triagér', 'Luk']" />
   ```

   The component marks each element that shows a text prop with `data-visual-prop`,
   and the prop must be the element's only content:

   ```vue
   <h3 data-visual-prop="title">{{ title }}</h3>
   <li v-for="(step, i) in steps" :key="i" :data-visual-prop="`steps.${i}`">{{ step }}</li>
   ```

   The editor then saves an edit back to `title="…"` or to that item of `:steps`. Only
   literal text is saved: a static attribute, a quoted string or an array of quoted
   strings; anything computed (`:steps="list"`, `'a' + b`) stays locked. A deck
   component that shows a `string` or `string[]` prop without the marker fails to load,
   with the file and line, in dev, export and build alike. Never put slide text in a
   component's template or script.

Text inside SVG (`<text>`) is not editable in the editor either; place labels as HTML
over the graphic when they need to change during review.

Formatting inside text uses only those inline tags, written bare: `<strong>` for bold,
`<em>` for italic, `<u>`, `<s>`, and a span whose `style` holds only `font-size` and/or
`color` (prefer tokens such as `color: var(--accent)`). That is what the editor writes when
someone formats a selection from the nav bar or with Ctrl/Cmd+B/I/U/Shift+X, and what it can
edit again. Any other child markup (`<b>`, a link, a class or attribute on an inline tag, a
comment) locks the element's text in the editor; style such a tag with a class on the
element itself instead when the text has to stay editable.

```html
<p class="body-prose">Vi gik fra <strong>12</strong> til <span style="color: var(--accent)">3 dage</span>.</p>
```

A bullet list the editor can edit is an element (a `<div>`, not a `<p>`) whose whole content is
one bare `<ul>` of bare `<li>` items, each plain or formatted text without line breaks. That is
what the editor writes when someone types "- " at the start of a `<div>`'s text; Enter adds an
item and Backspace at the start of the first item turns it back into text. An `<ol>`, a class on
the list, a nested list or text beside the list locks it.

```html
<div class="body-prose"><ul><li>Hurtigere <strong>levering</strong></li><li>Færre fejl</li></ul></div>
```

Slides are Vue templates, so an inline `<script>` in `slides.md` is ignored (see the
pitfall below). When state really is needed, use a deck-local component in
`presentations/<deck>/components/<Name>.vue` (auto-imported as `<Name />`), with
`<script setup lang="ts">`, `ref`/`computed`, and template bindings rather than
`document.querySelector`. Examples of stateful mockups: `PlatformDiagram.vue` and
`OutlookMockup.vue` in `archive/19-06-2026-acme-scan/components/`. The older Northwind
deck keeps its slide text inside components; treat it as delivered, not as a pattern.

## Images from a prompt

The editor's + menu has **Billede fra prompt**: write a prompt, and the machine's own image model
draws it; the result is saved to the deck's `public/uploads/` and inserted like **Billede fra fil**
(moved, saved and exported the same way). The model is set per machine in
`~/.config/prezzi/config.json`, never in the deck:

```json
{ "image": { "provider": "huggingface", "key": "hf_…" } }
```

`provider` is `huggingface` (default model `Tongyi-MAI/Z-Image-Turbo`), `openai` (any
OpenAI-compatible images API at `url`), or `elevenlabs` (async image flow; `url` defaults
to `https://api.elevenlabs.io`). Hugging Face and ElevenLabs have default endpoints; `model`
is optional. `PREZZI_IMAGE_PROVIDER`,
`_URL`, `_KEY` and `_MODEL` override the file. Without one, the menu entry says how to set it up.

## Audience participation

Polls, word clouds, Q&A and quizzes that the audience answers from their phones are theme
components around slot text (`<AudiencePoll audience-id="k3f9xy">`, `<AudienceQuiz>` …), and
the + menu inserts them. They need `audience: true` in the headmatter, a join server set up on
the machine, and presenter view during the talk: it opens the room, and its panel runs the
session (**Gå live**, a quiz starts on Next, **Afslut nu**).
`references/audience.md` has the components, the set-up and what is stored.

## Verifying a deck

Default verification path is `DECK=<slug> pnpm dev` and let the user open the browser.
When browser interaction is unavailable, **`DECK=<slug> pnpm build` is the fastest
sanity check** — it compiles every slide and fails loudly on Vue parse errors, missing
components, malformed SVG, etc. Much faster than starting the dev server and grepping
logs. Throw the build output away after.

## Theme drift — when to update the shared theme

Watch for the user inlining things that belong in the theme. Common drift signals:

- Same `<style>` block appearing across multiple slides → CSS variable or component in
  the theme
- Bespoke Vue snippet that's "almost like an existing theme component but for X" →
  either extend the existing component or add a sibling
- Magic numbers / colors hard-coded in slides instead of via semantic names such as
  `var(--accent)` and friends
- A new layout being faked with deeply-nested divs on multiple slides → add a real
  layout to the theme

When you notice this, **say so explicitly** and offer to move it: "This frosted-card
pattern is on 3 slides now — want me to make it a `<SyvCard>` component in the theme
so future decks inherit it?" Don't silently refactor.

The reverse also holds: if the user asks for a one-off visual that genuinely belongs to
a single deck (e.g., a deck-specific diagram), keep it inline. Theme = shared. Deck =
specific.

## Theme extension recipes

When adding to `packages/theme-syv/`:

- **New layout** → `layouts/<name>.vue`. Wrap with
  `<div class="slidev-layout <name>">` so base CSS applies. Embed `<SyvFooter />` if
  the layout should show page numbers.
  When overriding a slidev built-in, copy
  `node_modules/@slidev/client/layouts/<name>.vue` as a structural starting point.
- **New component** → `components/Syv<Name>.vue`. ESM-import any image assets
  (`import logoUrl from '../assets/foo.png'`) so Vite resolves them from the theme
  package — never reference paths under a presentation's `public/`.
- **New customer logo** → drop PNG into `assets/customer-logos/`. It becomes available
  as `<SyvCustomerLogo name="<filename-without-png>" />` automatically (the component
  glob-imports the folder).
- **New semantic design token** → add it to `styles/tokens.css` in both the
  `:root, :root[data-preset="night"]` (default/night) block and the
  `:root[data-preset="paper"]` block. Components and layouts should consume semantic
  names such as `var(--accent)`; do not add new `--syv-*` aliases.
- Existing `--syv-*` names in `styles/tokens.css` are backward-compatible aliases
  for older delivered decks. Keep them intact, but do not use them for new code.
- **Critical:** preserve all five imports at the top of `styles/index.ts` in this
  exact order:

  ```ts
  import '@slidev/client/styles/layouts-base.css'
  import '@slidev/theme-default/styles/layouts.css'
  import './tokens.css'
  import './primitives.css'
  import './layout.css'
  ```

  Without the first two imports, fonts fall back to serif and layouts break — this
  is the exact bug that took two debug rounds to find during the original migration.

## Content / voice (extracted from acme)

- **Danish first.** All decks targeting Danish audiences are written in Danish.
- **Short sentences. Concrete numbers.** Acme's data slides lead with the figure
  (`74%`, `~20%`) and the explanation is one tight sentence. Avoid hedging language.
- **Whitespace is intentional.** Acme uses generous vertical spacing (`mb-12`,
  `gap-y-12`) and lets content breathe rather than packing slides.
- **Inline emphasis via colored spans, not bold.** Convention from acme's README. Use
  `<span class="text-teal-400">…</span>` for emphasis.
- **Speaker notes are direction, not script.** Look at acme's `<!-- … -->` blocks:
  they read like director's notes ("Hold det kort", "Lad logoerne tale"). Match that
  tone if you author notes.
- **No marketing fluff.** Replace adjectives with numbers, examples, or proof. If you
  can't, leave the line out.
- **Soft hyphens for long compound words.** Danish nouns like `markedsstørrelse` and
  `infrastruktur` overflow narrow columns. Drop `&shy;` (or the literal U+00AD
  character) inside the word at a sensible break point: `markeds&shy;størrelse`. The
  break only activates when the column forces it; otherwise the soft hyphen is
  invisible. Works everywhere because the theme applies `hyphens: manual` globally.

If the user pushes for content outside this voice (e.g., English deck, longer prose),
follow their lead — these are defaults, not rules.

## When to ask vs. assume

Ask when:
- Slug, title, or subtitle for a new deck is ambiguous or missing
- A requested layout/component doesn't exist and could plausibly be either a one-off or
  a theme addition (theme drift question)
- The user references a deck, layout, or asset that doesn't exist (don't guess —
  confirm)

Don't ask when:
- The user has clearly specified what they want and you have the syv conventions to
  apply
- You're choosing between two equally-good ways to express the same intent (just pick
  one)

## When to search online

The general slidev skill (`.agents/skills/slidev/`) covers most Slidev features. Reach
for web search when:
- The user asks about a Slidev feature that isn't in the local skill references
- You hit a Vite/UnoCSS/Vue compatibility issue specific to a version
- A documented feature isn't behaving as expected — search for known issues before
  debugging from scratch

Offer the search explicitly ("I'd want to check the slidev changelog for X — want me
to look that up?") rather than silently going off and reading the web.

## Pitfalls

- **Workspace dependencies use `workspace:*`.** This pnpm monorepo supports the
  workspace protocol for sibling packages; keep using it and run `pnpm install` after
  scaffolding.
- **Limited layout set.** The theme provides: `default`, `cover`, `end`, `two-cols`,
  `section`. The blocks addon adds the agenda family, the cover family (`cover-classic`,
  `cover-centered`), the section family (`section-letter`, `section-numbered`), the stat
  family (`stat-grid`, `stat-prose`), `question`, `pull-quote`, `case-card`, `compare`,
  `numbered-steps`, `image-full-bleed`, the two interactive blocks (`quadrant-2x2`,
  `customer-logos`), `exercise`, and `miro-board`. Anything else (`fact`, `image-left`,
  etc.) falls back to `@slidev/theme-default` with a light background — visual clash. Add to the
  theme or `@syv/slidev-blocks` rather than relying on the fallback.
- **Brand assets via components, not `public/`.** Use `<SyvLogo />` and
  `<SyvCustomerLogo name="..." />`. Putting `syv-logo-light.png` in a deck's `public/`
  works locally but bypasses the theme contract and won't update when the brand changes.
- **Base CSS imports are load-bearing.** See "Theme extension" above.
- **`pnpm install` after scaffolding.** New workspaces aren't picked up until reinstall.
- **Exports are gitignored.** Export on demand with `prezzi export <deck> --format
  html|pdf|pptx|png` (or the deck's nav-bar Export menu in dev); don't commit the output.
  `html` is the one to share a deck as presented: a single file that keeps animations.
- **Animations must end in print mode.** Exports capture each slide in its final state;
  CSS animations and transitions are finished for them, but a component that animates in
  JS (`requestAnimationFrame`, timers) must show its end state when
  `useNav().isPrintMode` is true, or the PDF catches it mid-way.
- **Inline `<script>` in a slide is ignored.** Slidev compiles each slide as a Vue
  template, so a `<script>` block in the markdown triggers a warning about ignored
  side-effect tags and silently does nothing. Symptoms: handlers never fire; sometimes
  the parser even errors with `Element is missing end tag` because the JS string
  contents (e.g. `'<rect…/>'`) confuse the Vue compiler. **Fix:** use a theme directive
  for behaviour, or a component for real state (see "Text, behaviour and components").
- **Blank lines inside deeply-nested HTML break markdown rendering.** markdown-it exits
  HTML-block mode at the first blank line and tries to parse subsequent content as
  Markdown. Symptom: a chunk of your HTML appears as raw text on the slide. Most
  commonly hits cards-in-a-grid mockups where you've left blank lines between the outer
  container and inner cards for readability. **Fix:** remove every blank line
  inside the HTML block. Don't move the chunk into a component: its text would no
  longer be editable.
- **SVG `<text>` inherits the slide's font.** Decks using Fraunces with
  `font-variation-settings: "opsz" 96, "WONK" 1` (anything with a `WONK` or large `opsz`
  axis) will render SVG labels visually much larger than the `font-size` attribute
  suggests, often overflowing their containers. **Fix:** on the `<svg>` itself set
  `font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif;`
  and `font-variation-settings: normal;`. Write sizes as `style="font-size: 11px"`
  rather than `font-size="11"` (the latter is in user units, not pixels, and interacts
  oddly with the inherited font).
