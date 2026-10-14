import { existsSync, promises as fs } from 'node:fs'
import path from 'node:path'
import { DECK_DIR } from './decks.mjs'

const ADJECTIVES = [
  'amber', 'bold', 'brave', 'bright', 'calm', 'clever', 'crisp', 'curious', 'eager', 'fresh',
  'gentle', 'golden', 'happy', 'keen', 'lively', 'lucid', 'mellow', 'nimble', 'quiet', 'rapid',
  'silver', 'steady', 'sunny', 'swift', 'tidy', 'vivid', 'warm', 'wild', 'wise', 'zesty',
]
const NOUNS = [
  'badger', 'beacon', 'birch', 'comet', 'dune', 'falcon', 'fjord', 'harbor', 'heron', 'island',
  'lantern', 'lynx', 'maple', 'meadow', 'otter', 'owl', 'pebble', 'puffin', 'raven', 'reef',
  'river', 'seal', 'sparrow', 'spruce', 'summit', 'tern', 'tide', 'valley', 'willow', 'wren',
]

export function randomName(random = Math.random) {
  const pick = list => list[Math.floor(random() * list.length)]
  return `${pick(ADJECTIVES)}-${pick(NOUNS)}`
}

export function datePrefix(date = new Date()) {
  const pad = n => String(n).padStart(2, '0')
  return `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`
}

export function kebab(text) {
  return text
    .toLowerCase()
    .replaceAll('æ', 'ae')
    .replaceAll('ø', 'oe')
    .replaceAll('å', 'aa')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// `c25 summit` → `09-10-2026-c25-summit`; an already dated slug is kept as is.
export function deckSlug(name, date = new Date()) {
  const slug = kebab(name)
  if (!slug)
    throw new Error(`"${name}" has no letters or digits to build a deck name from`)
  return DECK_DIR.test(slug) ? slug : `${datePrefix(date)}-${slug}`
}

// A typed name like `C25 Summit` is already a title; a slug such as
// `09-10-2026-brave-otter` becomes `Brave Otter`.
export function defaultTitle(name, slug) {
  return name && kebab(name) !== name.trim() && !DECK_DIR.test(name.trim()) ? name.trim() : titleFromSlug(slug)
}

export function titleFromSlug(slug) {
  return slug
    .replace(/^\d{2}-\d{2}-\d{4}-/, '')
    .split('-')
    .filter(Boolean)
    .map(word => word[0].toUpperCase() + word.slice(1))
    .join(' ')
}

export function validateSlug(slug) {
  if (!DECK_DIR.test(slug))
    return `"${slug}" must match DD-MM-YYYY-<lowercase-kebab>`
}

export function validatePreset(preset) {
  if (preset !== 'paper' && preset !== 'night')
    return `preset must be "paper" or "night" (got: ${preset ?? '<missing>'})`
}

// Copies presentations/_template to presentations/<slug> and fills in its
// placeholders. Does not run `pnpm install`; the caller decides when.
export async function createDeck({ presentationsDir, templateDir, slug, title, subtitle = '', preset }) {
  const problem = validateSlug(slug) ?? validatePreset(preset)
  if (problem)
    throw new Error(problem)
  if (!title)
    throw new Error('A title is required')

  const targetDir = path.join(presentationsDir, slug)
  if (existsSync(targetDir))
    throw new Error(`Target already exists: presentations/${slug}`)

  await fs.cp(templateDir, targetDir, { recursive: true })

  // In slides.md the title and subtitle are YAML frontmatter values, so they are
  // written as quoted strings: a title like `AI: Launch` would otherwise break it.
  // A JSON string is a valid YAML double-quoted scalar.
  const substitutions = file => [
    ['__TEMPLATE_TITLE__', file === 'slides.md' ? JSON.stringify(title) : title],
    ['__TEMPLATE_SUBTITLE__', file === 'slides.md' ? JSON.stringify(subtitle) : subtitle],
    ['__TEMPLATE_SLUG__', slug],
    ['__TEMPLATE_PRESET__', preset],
    ['__TEMPLATE_COLORSCHEMA__', preset === 'paper' ? 'light' : 'dark'],
    ['__TEMPLATE__', slug],
  ]
  for (const file of ['package.json', 'slides.md', 'README.md']) {
    const filePath = path.join(targetDir, file)
    let contents = await fs.readFile(filePath, 'utf8')
    for (const [from, to] of substitutions(file))
      contents = contents.replaceAll(from, to)
    await fs.writeFile(filePath, contents)
  }
  return targetDir
}
