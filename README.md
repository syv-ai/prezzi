# Syv.ai Slidev presentations

Repo for all Syv.ai presentations built with [Slidev](https://sli.dev). Each presentation is its own folder under `presentations/` and shares `slidev-theme-syv` for brand, layouts, and components.

## First-time setup

```bash
npm install
```

Installs everything — root dependencies, the theme, and each presentation's own dependencies via npm workspaces.

## Run a presentation

```bash
npm run dev --deck=19-05-2026-acme
```

Opens the browser at `http://localhost:3030`. Speaker notes at `http://localhost:3030/presenter`.

## Export to PDF

```bash
npm run export --deck=19-05-2026-acme
```

Output: `presentations/<deck>/slides-export.pdf`. PDFs are gitignored — re-export on demand.

## Create a new presentation

```bash
npm run new -- 12-06-2026-c25-summit "AI in C25" "C25 Summit"
npm install
npm run dev --deck=12-06-2026-c25-summit
```

Slug format: `DD-MM-YYYY-<short-name>`. Template lives in `presentations/_template/`.

## Structure

```
shared/themes/syv/          The shared Slidev theme (slidev-theme-syv)
  layouts/                  default, cover, end, section, two-cols
  components/               SyvLogo, SyvFooter, SyvCustomerLogo
  assets/                   syv-logo-light.png + customer-logos/
  styles/                   Colors, fonts, small CSS fixes
  setup/shortcuts.ts        Keyboard shortcuts

presentations/              One folder per presentation
  _template/                Starter scaffold (driven by `npm run new`)
  19-05-2026-acme/        Acme presentation, 19 May 2026
    slides.md               Main file — all content edited here
    public/                 Deck-specific images (referenced as /file.png)
    package.json            Per-deck dependencies

scripts/new-deck.mjs        Scaffolder for new presentations
```

## Use the theme in a presentation

Set `theme: syv` in the frontmatter of `slides.md`. Use the components directly:

```markdown
<SyvLogo class="h-12" />
<SyvCustomerLogo name="logo-01" class="h-10" />
```

Layouts: `default`, `cover` (with `title:` and `subtitle:` in frontmatter), `end` (with `message:`), `section`, `two-cols` (split with `::right::`).

## If fonts don't load

Slidev fetches Raleway from Google Fonts on first run. Re-run `npm run dev` if you see fallback fonts.
