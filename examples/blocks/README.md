# @syv/slidev-blocks (example)

Example slide blocks built on prezzi: agendas, section breaks, stats, comparisons, steps, quotes,
exercises, covers, charts and a few interactive layouts. They are made for the example Syv theme
(`examples/theme-syv`). They import its `SlideFrame` and `SyvLogo`, and they draw with its tokens
and primitives. Treat them as an example to copy and adapt for your own theme, not as a supported
API.

A deck uses them as a Slidev addon, together with the theme:

```yaml
theme: syv
addons:
  - '@syv/slidev-blocks'
```

`prezzi new --theme syv` scaffolds a deck that already has both.

## Two forms

Every block's CSS ships globally from `styles/index.css`. A slide written as inline HTML with a
block's classes on the theme's `frame-shell` skeleton therefore renders like the block. That HTML
form is what the visual editor can edit, so new slides use it.

[`docs/README.md`](docs/README.md) is the catalogue. It helps you pick a block and has a page per
block with the HTML to copy, its knobs and its text limits.

Each block is also a Slidev layout (`layout: compare` with frontmatter fields). That legacy form
is not editable in the browser. It remains for older decks and for the blocks that have no HTML
form yet: case-card, customer-logos, quadrant-2x2, miro-board and the plots.

## Layouts

| Layout | What it is |
|---|---|
| `agenda` | A schedule (`marker: '09:30'`), a numbered list (`numbered: true`) or a plain list; `columns: 1 \| 2` |
| `cover-classic` | Chip, title and subtitle left, logo right |
| `cover-centered` | Chip, centred title and subtitle, the brand mark and `author` at the bottom |
| `section-letter`, `section-numbered` | A chapter break with a letter, or an `index` padded to two digits |
| `stat-grid` | One to eight figures; five to eight wrap to two rows; one is a centred hero |
| `stat-prose` | One figure left, a paragraph right |
| `question` | One big question with an optional hint |
| `pull-quote` | A quote with an attribution bar, name and role |
| `compare` | Two to four columns side by side, one optionally accented |
| `numbered-steps` | An ordered process with tabular numerals |
| `exercise` | Numbered steps for the room, an optional "watch for" rail, a chip beside the eyebrow |
| `image-full-bleed` | One image filling the slide, with an optional caption bar |
| `case-card` | A worked example: prose left, check-marked outcomes right |
| `quadrant-2x2` | A two-axis frame; click a cell to switch the focused panel |
| `customer-logos` | A logo grid; click a cell to show its panel. `logo` is an image path in the deck's `public/` |
| `miro-board` | A public Miro board as a live iframe; takes a board URL or ID |
| `bar-chart`, `scatter-plot`, `probability-bars`, `dot-and-whisker` | Charts drawn from raw numbers, with explicit axes and visible validation |

The covers mark their chip, title and subtitle with `data-frontmatter`. They render them with
`fieldHtml` and `fieldStyle` from `@prezzi/core/layout`, so those fields are editable in the
browser like any cover built on prezzi.

## Inside

- `layouts/`: one Vue file per block. Content layouts wrap their slot in the theme's
  `SlideFrame`.
- `styles/index.css`: every block's classes, global, so the HTML form renders like the layout.
- `utils/schema.ts`: each block's frontmatter fields and character limits. `utils/assert-count.ts`
  checks them when the layout renders and shows an error banner instead of an overfull slide. The
  HTML form is not checked.
- `components/`: the error banner and the shared chart renderer.
- `docs/`: the catalogue.
