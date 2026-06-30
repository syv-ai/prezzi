# miro-board

Embeds a public Miro board in a slide. Use this for architecture drawings, customer-journey maps, or any live diagram you maintain in Miro rather than re-drawing in Slidev.

## Frontmatter schema

```yaml
layout: miro-board
board: string                # required — full Miro URL or just the board ID
title: string                # optional — rendered in SlideFrame's title zone
source: string               # optional — footer source line (e.g. "Miro · live")
```

## Example

```markdown
---
layout: miro-board
title: Vores arkitektur
board: https://miro.com/app/board/uXjVK_eSlIE=/
source: 'Miro · live'
---
```

## Notes

- The board must be set to **"anyone with the link can view"** on the Miro side. Private boards will render an auth screen instead of the diagram.
- Either form works for the `board` field: full URL (`https://miro.com/app/board/<id>/`), live-embed URL (`https://miro.com/app/live-embed/<id>/`), or the bare board ID. The layout normalizes to the live-embed form.
- The iframe pulls Miro's `embedMode=view_only_without_ui&embedAutoplay=true`, which hides the Miro toolbar and lets the audience pan/zoom but not edit.
- Exporting a deck with this layout to PDF or PNG captures whatever the iframe loaded at export time. If you need an immutable rendering, take a screenshot of the board and use a `default`-layout slide with an image instead.
