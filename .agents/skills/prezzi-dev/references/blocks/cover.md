# cover

The opening slide. It is the deck's **headmatter**, the first frontmatter block, not a slide of
its own: Slidev treats the headmatter as slide 1, so a cover written as a separate slide leaves a
blank first page. The deck's `title` is the cover title.

There are three covers. None shows the page-number footer.

| Layout | Composition | Editable in the browser | Use when |
|---|---|---|---|
| `cover` | Big title left, logo right | title, subtitle | The default; what `prezzi new` scaffolds |
| `cover-classic` | Chip, title and subtitle left, logo right | chip, title, subtitle | You want a label above the title |
| `cover-centered` | Chip, title and subtitle centred, `Syv.ai · <author>` at the bottom | no | Talks where the speaker's name belongs on the cover |

## Example

```markdown
---
theme: syv
themeConfig:
  preset: night
addons:
  - '@syv/slidev-blocks'
title: Fra idé til drift på seks uger.
# … the rest of the scaffolded headmatter …
defaults:
  layout: default
layout: cover-classic
chip: Workshop
subtitle: Teknisk dag · 12. juni 2026
---
```

For `cover-centered`, add `author: <name>`; it renders as `Syv.ai · <name>` under the title
group.

## Notes

- The logo is the theme's `<SyvLogo>`, picked for the preset (light on `night`, dark on `paper`).
  Never put a logo file in the deck.
- Separate parts of the subtitle with a middle dot (`·`), not a dash.
- Quote any value that holds `: `, or YAML reads it as a mapping.
- Keep `defaults: { layout: default }` in the headmatter: it makes every following slide an HTML
  slide without its own `layout:`.

## Text limits

- `chip` 40 · `title` 90 · `subtitle` 100 · `author` 60
