#!/usr/bin/env node
// Usage: npm run new -- <slug> "<title>" [<subtitle>]
// Example: npm run new -- 12-06-2026-c25-summit "AI i C25" "C25 Summit"

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const templateDir = path.join(repoRoot, 'presentations', '_template')
const presentationsDir = path.join(repoRoot, 'presentations')

const [, , slug, title, subtitle] = process.argv

if (!slug || !title) {
  console.error('Usage: npm run new -- <slug> "<title>" [<subtitle>]')
  console.error('Slug format: DD-MM-YYYY-<short-name>, e.g. 12-06-2026-c25-summit')
  process.exit(1)
}

if (!/^\d{2}-\d{2}-\d{4}-[a-z0-9-]+$/.test(slug)) {
  console.error(`Slug "${slug}" must match DD-MM-YYYY-<lowercase-kebab>`)
  process.exit(1)
}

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

console.log(`Created presentations/${slug}`)
console.log(`Next:`)
console.log(`  npm install`)
console.log(`  npm run dev --deck=${slug}`)
