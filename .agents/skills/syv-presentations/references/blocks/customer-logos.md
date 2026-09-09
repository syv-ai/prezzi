# customer-logos

Interactive logo grid with a side panel showing the focused customer's project. Click cells to switch.

## Frontmatter schema

```yaml
layout: customer-logos
title: string                  # required
focus: string                  # optional — the `key` of the cell to focus on load (defaults to the first cell)
cells:                         # required — array of cells (6 or 10 looks best with the 5-column grid)
  - key: string                # required — unique identifier
    label: string              # required — fallback text shown if `logo` is not set; also used as the panel title when `title` is not supplied
    logo: string               # optional — customer-logo asset name (e.g. "logo-01"). Rendered via <SyvCustomerLogo>.
    title: string              # optional — panel heading when focused (defaults to `label`)
    body: string               # required — panel description when focused
source: string                 # optional — footer source line
```

## Example

```markdown
---
layout: customer-logos
title: Hvem vi har bygget for.
focus: harbour
cells:
  - key: harbour
    logo: logo-01
    label: Harbour Group
    body: 'AI-drevet projektledelse på tværs af 200+ byggepladser.'
  - key: region-nord
    logo: logo-02
    label: Region Nord
    body: 'Fælles vurderingslag for sagsbehandling i tre kommuner.'
  # ... 4 more cells
---
```

## Notes

- The grid picks the (cols, rows) shape that maximises square cell size for the count — any count up to 20 works. On a partial last row the frame follows the content: the outline ends at the last real cell and the empty grid space draws nothing.
- Each cell renders the customer logo asset via `<SyvCustomerLogo name="<logo>">` when `logo` is set; otherwise it falls back to the `label` text. Useful for placeholder slides where not every customer has an approved logo file yet.
- `--embed-filter` is applied to logo images so white-background placeholders stay legible under `night`.
- Same `focus` semantics as `quadrant-2x2`: the matching cell is highlighted on load.
- Click-to-switch only works in live presentation; static exports show the initial-focus state.

## Text limits

Visible characters (HTML tags and soft hyphens don't count). Exceeding a limit renders the block-validation error banner instead of the slide.

- `cells[].label` 40
- `cells[].title` 60
- `cells[].body` 300
- frame fields: `title` 90 · `subtitle` 160 · `eyebrow` 60 · `source` 80
