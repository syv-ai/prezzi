# __TEMPLATE_TITLE__

Starter Slidev presentation scaffold. The `_template` directory is not a pnpm
workspace member; use the root scaffolder to create an active deck from it.

Create a deck from the repository root:

```bash
pnpm new -- 12-06-2026-example "Example deck" "Optional subtitle" \
  --preset=paper
pnpm install
DECK=__TEMPLATE_SLUG__ pnpm dev
```

Use `--preset=night` instead when the dark/teal preset is appropriate. The scaffold
requires a slug in `DD-MM-YYYY-<lowercase-kebab>` form. Build or export the generated
deck with `DECK=__TEMPLATE_SLUG__ pnpm build` or
`DECK=__TEMPLATE_SLUG__ pnpm export`.

Edit `slides.md`. Deck-specific images go in `public/` and are referenced as
`/image.png`. Brand assets come from the theme — use `<SyvLogo />` and
`<SyvCustomerLogo name="..." />` rather than copying them into `public/`.
