# customer-logos

> **Layout form only.** There is no HTML form yet, so a `customer-logos` slide is not editable in
> the browser. Edit its frontmatter in `slides.md`.

A grid of logos with a side panel. Clicking a cell shows that cell's title and text in the panel.
Use it to walk through who you have worked with, one at a time.

## Frontmatter

```yaml
layout: customer-logos
title: string          # required
subtitle: string       # optional
eyebrow: string        # optional
focus: string          # optional: key of the cell shown first (default: the first cell)
cells:                 # required: up to 20
  - key: string        # required: unique id
    label: string      # required: shown when there is no logo; panel title when no title
    logo: string       # optional: image path in the deck's public/, e.g. /logos/acme.png
    title: string      # optional: panel heading (default: label)
    body: string       # required: panel text
source: string         # optional: footer source line
```

## Example

```markdown
---
layout: customer-logos
title: Hvem vi har bygget for.
focus: harbour
cells:
  - key: harbour
    logo: /logos/harbour-logistics.png
    label: Harbour Logistics
    body: 'Planlægning af kranskift på tværs af tre terminaler.'
  - key: northfield
    label: Northfield Kommune
    body: 'Fælles vurderingslag for sagsbehandling.'
  # … more cells
---
```

## Notes

- Logos are the deck's own files, in its `public/` (for example `public/logos/`). The theme ships
  no customer logos.
- A cell without `logo` shows its `label` as text, which works for placeholder slides.
- Logos get the preset's `--embed-filter`, so white-background logos stay legible on `night`.
- The grid picks the column and row count that gives the largest square cells for the count.
- Clicking works in a live presentation. Exports show the cell named by `focus`.

## Text limits

- label 40 · panel title 60 · panel text 300 · frame title 90 · subtitle 160 · eyebrow 60 ·
  source 80
