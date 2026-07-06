# miro-board

Embeds a public Miro board as a full-bleed live iframe. Use this for architecture drawings, customer-journey maps, or any live diagram you maintain in Miro rather than re-drawing in Slidev.

## Frontmatter schema

```yaml
layout: miro-board
board: string                # required — full Miro URL or just the board ID
title: string                # optional — overlay text in the top-left corner
source: string               # optional — overlay text next to the page number in the footer
```

The iframe is full-bleed underneath everything. The title and footer (logo + page number + optional source) overlay on top.

## Example

```markdown
---
layout: miro-board
title: Vores arkitektur
board: https://miro.com/app/board/uXjVHABAuTY=/?share_link_id=737053674933
source: 'Miro · live'
---
```

## Notes

- The board must be set to **"anyone with the link can view"** on the Miro side. Private boards will render an auth screen instead of the diagram.
- Either form works for the `board` field: full URL (`https://miro.com/app/board/<id>/`), live-embed URL (`https://miro.com/app/live-embed/<id>/`), or the bare board ID. Any `share_link_id` query token is preserved. The layout normalizes to the live-embed form.
- The iframe pulls Miro's `embedMode=view_only_without_ui&embedAutoplay=true`, which hides the Miro toolbar and lets the audience pan/zoom but not edit.
- Miro's bottom "Title | Modified" bar is clipped via overflow + an over-extended iframe (Miro doesn't expose a flag to hide it).
- Inverted in `night` preset via `var(--embed-filter)` (set in `tokens.css`); rendered as-is in `paper`.

### Making Miro zoom tight to your diagram

By default `embedAutoplay` fits the *whole board's bounding box* into the iframe. If your diagram is one cluster on a larger board, the iframe ends up showing a tiny diagram with lots of whitespace.

To make Miro zoom in on a specific region:

- **Recommended: wrap the diagram in a Miro Frame** on the board, then read the frame's widget ID from its URL (in Miro, copy the link of the frame — it ends with `?moveToWidget=<id>`). Use that URL as the `board` field. Miro will pan and zoom to fill the iframe with that frame.
- **Alternative: viewport region** — append `?viewport=x,y,width,height` (board coordinates) to the URL.

### Sharpness tradeoffs

The iframe content renders at Slidev's canvas CSS pixels (default 1280 wide). The browser then transform-scales the slide canvas to the viewport, which softens the iframe content. Three options to address:

- **Use the full-bleed layout as-is** (default). Acceptable for most diagrams; legibility is fine at 1080p+ projection.
- **Bump `canvasWidth` in deck headmatter** to 1920. This gives the iframe ~2× the CSS pixels and renders much sharper. Tradeoff: text on every other slide in the deck becomes effectively smaller — you may need to bump the theme's font sizes to compensate.
- **Use a static screenshot** for diagrams that must stay crisp through PDF/PNG export. The live iframe loses its "live updates" advantage but you trade that for guaranteed quality.

### Export caveats

Exporting a deck with this layout to PDF or PNG captures whatever the iframe loaded at export time. If you need an immutable rendering — or you can't make the board public — take a screenshot of the board and use a `default`-layout slide with an image instead.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `title` 90
- `source` 80
