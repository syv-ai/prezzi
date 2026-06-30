# image-full-bleed

A single image fills the slide. Optional solid caption bar at the bottom with configurable background and text color. No SlideFrame, no SyvFooter (the caption bar takes the footer slot).

## Frontmatter schema

```yaml
layout: image-full-bleed
image: string                  # required — image path (e.g. "/screenshot.png" for a deck-local public/ file)
caption: string                # optional — caption bar headline
source: string                 # optional — smaller muted line under the caption (only shown when `caption` is set)
captionBg: string              # optional CSS color for the caption bar background (defaults to var(--bg))
captionText: string            # optional CSS color for the caption bar text (defaults to var(--fg))
```

## Example

```markdown
---
layout: image-full-bleed
image: /client-commits.png
caption: Claude Code commits. 24 timer i the client.
source: 'Skærmbillede · 24. maj 2026'
---
```

## Notes

- Image path is the deck-local `public/` URL (e.g. drop the file at `presentations/<deck>/public/foo.png` then reference as `/foo.png`).
- `object-fit: cover` centers and crops the image to fill the slide. Choose images with their subject near the center.
- Omit `caption` to show the image with nothing overlaid.
- The caption bar defaults to the preset's background color so it blends with the rest of the deck. Override with `captionBg`/`captionText` for accent treatments (e.g. teal bar with white text under `night`).
- No page-number footer is shown on this layout — the caption bar replaces it visually.
