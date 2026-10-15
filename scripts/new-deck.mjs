#!/usr/bin/env node
// Usage: pnpm new -- <slug> "<title>" [<subtitle>] --preset=paper|night
// Example: pnpm new -- 12-06-2026-c25-summit "AI i C25" "C25 Summit" --preset=paper
// `prezzi new` is the friendlier front end to the same scaffolder.

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createDeck } from '../packages/cli/lib/create-deck.mjs'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const args = process.argv.slice(2)
const positional = args.filter(a => !a.startsWith('--'))
const flags = Object.fromEntries(
  args
    .filter(a => a.startsWith('--'))
    .map(a => {
      const [key, ...rest] = a.slice(2).split('=')
      return [key, rest.join('=')]
    })
)

const [slug, title, subtitle] = positional
const preset = flags.preset

if (!slug || !title) {
  console.error('Usage: pnpm new -- <slug> "<title>" [<subtitle>] --preset=paper|night')
  console.error('Slug format: DD-MM-YYYY-<short-name>, e.g. 12-06-2026-c25-summit')
  process.exit(1)
}

try {
  await createDeck({
    presentationsDir: path.join(repoRoot, 'presentations'),
    templateDir: path.join(repoRoot, 'presentations', '_template'),
    slug,
    title,
    subtitle,
    preset,
  })
}
catch (error) {
  console.error(error.message)
  process.exit(1)
}

console.log(`Created presentations/${slug} (preset: ${preset})`)
console.log(`Next:`)
console.log(`  pnpm install`)
console.log(`  DECK=${slug} pnpm dev`)
