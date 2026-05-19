# Syv.ai Slidev-præsentationer

Repo for alle Syv.ai-præsentationer bygget med [Slidev](https://sli.dev). Hver præsentation er sin egen mappe under `presentations/` og deler `slidev-theme-syv` til brand, layouts og komponenter.

## Førstegangs-opsætning

```bash
npm install
```

Installerer alt — root-afhængigheder, temaet, og hver præsentations egne afhængigheder via npm workspaces.

## Kør en præsentation

```bash
npm run dev --deck=19-05-2026-acme
```

Åbner browseren på `http://localhost:3030`. Speaker notes på `http://localhost:3030/presenter`.

## Eksportér til PDF

```bash
npm run export --deck=19-05-2026-acme
```

Output: `presentations/<deck>/slides-export.pdf`. PDF'er er gitignored — re-eksportér efter behov.

## Lav en ny præsentation

```bash
npm run new -- 12-06-2026-c25-summit "AI i C25" "C25 Summit"
npm install
npm run dev --deck=12-06-2026-c25-summit
```

Slug-format: `DD-MM-YYYY-<kort-navn>`. Templaten ligger i `presentations/_template/`.

## Struktur

```
shared/themes/syv/          Det fælles Slidev-tema (slidev-theme-syv)
  layouts/                  default, cover, end, two-cols
  components/               SyvLogo, SyvFooter, SyvCustomerLogo
  assets/                   syv-logo-light.png + customer-logos/
  styles/                   Farver, fonts, små CSS-fixes
  setup/shortcuts.ts        Tastatur-genveje

presentations/              Én mappe per præsentation
  _template/                Startskelet (preskripteres af `npm run new`)
  19-05-2026-acme/        Acme-præsentation, 19. maj 2026
    slides.md               Hovedfilen — alt indhold redigeres her
    public/                 Deck-specifikke billeder (refereres som /file.png)
    package.json            Per-deck afhængigheder

scripts/new-deck.mjs        Scaffolder til nye præsentationer
```

## Brug temaet i en præsentation

Sæt `theme: syv` i frontmatter af `slides.md`. Brug komponenterne direkte:

```markdown
<SyvLogo class="h-12" />
<SyvCustomerLogo name="logo-01" class="h-10" />
```

Layouts: `default`, `cover` (med `title:` og `subtitle:` i frontmatter), `end` (med `message:`), `two-cols` (split med `::right::`).

## Hvis fonts ikke loader

Slidev henter Raleway fra Google Fonts første gang. Kør `npm run dev` igen hvis du ser fallback-fonts.
