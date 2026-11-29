# Blocks

The example slide compositions shipped by `@syv/slidev-blocks`. They are built for the example Syv
theme (`theme: syv`): the skeleton below (`frame-shell`, `frame-title`, `frame-content`), the
primitives and the tokens they use all come from that theme. A deck gets them by declaring the
addon in its headmatter (the theme's starter, `prezzi new --theme syv`, already does):

```yaml
theme: syv
addons:
  - '@syv/slidev-blocks'
```

The addon ships each block's CSS globally, so a slide written as inline HTML with the block's
classes renders exactly like the block. That HTML form is the one the visual editor can edit, and
it is how every new slide is written. Copy a block's HTML from its page, replace the text, keep
the structure.

## Pick a block

| Block | Use it for | Page |
|---|---|---|
| cover | The opening slide. Lives in the deck headmatter, not as a slide of its own | [cover.md](cover.md) |
| agenda | A schedule, a numbered sequence of topics, or a plain topic list | [agenda.md](agenda.md) |
| section | A chapter break with a big letter or number | [section.md](section.md) |
| stat-grid | One hero number, or two to eight figures read together | [stat-grid.md](stat-grid.md) |
| stat-prose | One figure that needs a paragraph of context | [stat-prose.md](stat-prose.md) |
| compare | Two to four concepts side by side | [compare.md](compare.md) |
| numbered-steps | A process the presenter walks through | [numbered-steps.md](numbered-steps.md) |
| exercise | A task the room performs, with an optional "watch for" rail | [exercise.md](exercise.md) |
| question | One big question for a discussion or to open a section | [question.md](question.md) |
| pull-quote | A quote that owns the slide | [pull-quote.md](pull-quote.md) |
| image-full-bleed | One image filling the slide | [image-full-bleed.md](image-full-bleed.md) |

These have no HTML form yet. They are used through `layout:` frontmatter, and their slides are
**not editable in the browser**:

| Block | Use it for | Page |
|---|---|---|
| case-card | A worked example with prose, figures and outcomes | [case-card.md](case-card.md) |
| customer-logos | A clickable logo grid with a panel per logo | [customer-logos.md](customer-logos.md) |
| quadrant-2x2 | A clickable two-axis decision frame | [quadrant-2x2.md](quadrant-2x2.md) |
| miro-board | A public Miro board as a live embed | [miro-board.md](miro-board.md) |
| bar-chart, scatter-plot, probability-bars, dot-and-whisker | Charts drawn from raw numbers | [plots.md](plots.md) |

When one of these is needed in an editable deck, port its template to HTML the way the blocks
above were ported, and give it an HTML section on its page.

The deck ends with the theme's `end` layout:

```markdown
---
layout: end
message: Tak.
---
```

## The skeleton

Every content slide is a `frame-shell`: a title zone, then a content pane that centres its
content vertically and ends above the footer.

```html
<div class="frame-shell">
  <div class="frame-title">
    <div class="frame-eyebrow">Eyebrow</div>
    <h1 class="frame-title-text">Title</h1>
    <div class="frame-subtitle">Subtitle.</div>
  </div>
  <div class="frame-content">
    …block content…
  </div>
</div>
```

- `frame-eyebrow` and `frame-subtitle` are optional. The eyebrow line is reserved either way, so
  titles sit at the same height on every slide.
- Leave out the whole `frame-title` on slides without a heading (section breaks, quotes).
- Stacked children of `frame-content` keep a `2.5rem` gap. Add `is-high` to `frame-content` to
  pull a short block up towards the title, or `is-centred` to centre a graphic and its title.
- A `source:` key in the slide's frontmatter puts a source line in the footer, next to the page
  number. `title:` names the slide in the slide list.

## Rules the editor depends on

- **One HTML block per slide, with no blank line inside it.** Markdown ends an HTML block at a
  blank line; what follows renders as markdown the editor cannot map back to `slides.md`.
- **No `layout:` in an HTML slide's frontmatter.** The deck's `defaults.layout` is `default`.
- **Editable text sits alone in its element**: `<div class="row-title">Problemet</div>`. Inline
  `<strong>`, `<em>`, `<u>`, `<s>` and `<span style="font-size: …; color: …">` are allowed; any
  other child markup locks the element.
- **Speaker notes** are an HTML comment after the shell, separated by a blank line.
- **Counting numbers** are plain elements with `v-countup`:
  `<div class="stat-grid-num" v-countup>6.214</div>`. The text stays what `slides.md` says.
- Images (`<img>`) and components are fine inside the shell; the editor can move them.

## Text limits

Each page lists the block's text limits in visible characters (tags, entities and soft hyphens
are free). The `layout:` form checks them and replaces the slide with an error banner when one is
exceeded. **The HTML form is not checked**: treat the limits as the point where the composition
stops fitting, and render the slide to see it. Shared limits for the frame: title 90, subtitle
160, eyebrow 60, source 80.

## Soft hyphens

Long Danish compounds (`markedsstørrelse`, `infrastruktur`) overflow narrow columns. Put `&shy;`
at a sensible break point: `markeds&shy;størrelse`. It is invisible unless the column forces a
break. The theme sets `hyphens: manual` globally, so it works in every block.
