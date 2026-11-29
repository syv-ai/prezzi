# miro-board

> **Layout form only.** There is no HTML form yet, so a `miro-board` slide is not editable in the
> browser. Edit its frontmatter in `slides.md`.

A public Miro board as a live, full-bleed embed. Use it for architecture drawings, journey maps
or any diagram maintained in Miro rather than redrawn as a slide.

## Frontmatter

```yaml
layout: miro-board
board: string          # required: a Miro board URL, live-embed URL, or bare board id
title: string          # optional: overlay in the top-left corner
source: string         # optional: footer source line
```

The embed fills the slide; the title and footer sit on top of it.

## Example

```markdown
---
layout: miro-board
title: Arkitekturen
board: https://miro.com/app/board/<board-id>/
source: 'Miro · live'
---
```

## Notes

- The board must be shared as **anyone with the link can view**. A private board shows Miro's
  sign-in screen instead.
- Any of the three `board` forms work; the layout turns it into the live-embed URL and keeps a
  `share_link_id` if there is one.
- The embed hides Miro's toolbar: the audience can pan and zoom but not edit.
- On `night` the board is inverted through `--embed-filter`; on `paper` it shows as is.

### Zooming to one diagram

Miro fits the whole board into the embed. When the diagram is one cluster on a larger board:

- Wrap it in a Miro frame, copy the frame's link (it ends in `?moveToWidget=<id>`), and use that
  as `board`. Miro zooms to the frame.
- Or append `?viewport=x,y,width,height` in board coordinates.

### Sharpness

The embed renders at the canvas's CSS pixels (1280 wide) and is then scaled with the slide, which
softens it. It is fine for most diagrams at 1080p. For crisp detail, use a screenshot in a normal
slide instead; raising `canvasWidth` sharpens the embed but shrinks the text on every other slide.

### Exports

PDF and PNG exports capture whatever the embed showed at export time. When the export must not
change, or the board cannot be public, use a screenshot.

## Text limits

- title 90 · source 80
