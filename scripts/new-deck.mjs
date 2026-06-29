#!/usr/bin/env node
// Usage: npm run new -- <slug> "<title>" [<subtitle>] --preset=paper|night
// Example: npm run new -- 12-06-2026-c25-summit "AI i C25" "C25 Summit" --preset=paper

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const templateDir = path.join(repoRoot, 'presentations', '_template')
const presentationsDir = path.join(repoRoot, 'presentations')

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

function usage() {
  console.error('Usage: npm run new -- <slug> "<title>" [<subtitle>] --preset=paper|night')
  console.error('Slug format: DD-MM-YYYY-<short-name>, e.g. 12-06-2026-c25-summit')
  process.exit(1)
}

if (!slug || !title) usage()

if (!/^\d{2}-\d{2}-\d{4}-[a-z0-9-]+$/.test(slug)) {
  console.error(`Slug "${slug}" must match DD-MM-YYYY-<lowercase-kebab>`)
  process.exit(1)
}

if (preset !== 'paper' && preset !== 'night') {
  console.error(`--preset is required and must be "paper" or "night" (got: ${preset ?? '<missing>'})`)
  process.exit(1)
}

const colorSchema = preset === 'paper' ? 'light' : 'dark'

const targetDir = path.join(presentationsDir, slug)

try {
  await fs.access(targetDir)
  console.error(`Target already exists: presentations/${slug}`)
  process.exit(1)
} catch {
  // Good — does not exist.
}

await fs.cp(templateDir, targetDir, { recursive: true })

const substitutions = [
  ['__TEMPLATE__', slug],
  ['__TEMPLATE_TITLE__', title],
  ['__TEMPLATE_SUBTITLE__', subtitle ?? ''],
  ['__TEMPLATE_SLUG__', slug],
  ['__TEMPLATE_PRESET__', preset],
  ['__TEMPLATE_COLORSCHEMA__', colorSchema],
]

const filesToTouch = ['package.json', 'slides.md', 'README.md']
for (const file of filesToTouch) {
  const filePath = path.join(targetDir, file)
  let contents = await fs.readFile(filePath, 'utf8')
  for (const [from, to] of substitutions) {
    contents = contents.replaceAll(from, to)
  }
  await fs.writeFile(filePath, contents)
}

console.log(`Created presentations/${slug} (preset: ${preset})`)
console.log(`Next:`)
console.log(`  npm install`)
console.log(`  npm run dev --deck=${slug}`)
