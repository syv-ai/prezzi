# image-full-bleed

One image filling the whole slide. Use it for a photo or screenshot that carries the point on its
own.

## HTML

The image is the slide's only content. Put `title:` in the frontmatter so the slide has a name in
the slide list.

```markdown
---
title: Havnen om morgenen
---

<img class="bleed-img" src="/images/harbour.jpg" alt="Havnen om morgenen" />
```

## Notes

- The image file goes in the deck's `public/` and is referenced from the root: `public/images/harbour.jpg`
  is `/images/harbour.jpg`. Images inserted from the editor's + menu land in `public/uploads/`.
- The image is cropped to fill (`object-fit: cover`); keep the subject near the centre.
- The footer stays on top of the image, on a soft dark scrim with a light logo and page number,
  so it reads on any photo in either preset.
- A screenshot that must be seen whole fits better as an `<img>` inside a normal `frame-shell`
  slide than cropped to the edges.

## Caption bar (layout form only)

The `layout: image-full-bleed` form adds a solid caption bar along the bottom (`caption`,
`source`, `captionBg`, `captionText`) and a `fit: contain` option. It is not editable in the
browser; use it only when the caption bar is needed.

```markdown
---
layout: image-full-bleed
image: /images/harbour.jpg
fit: cover
caption: Seks skibe venter på samme kran.
source: 'Foto · maj 2026'
---
```

Text limits for that form: caption 200 · source 80.
