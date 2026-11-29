import { existsSync, promises as fs } from 'node:fs'
import { createRequire } from 'node:module'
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

export function validateTheme(theme) {
  if (typeof theme !== 'string' || !/^(@[a-z0-9][\w.-]*\/)?[a-z0-9][\w.-]*$/i.test(theme))
    return `theme must be a Slidev theme name or package (got: ${theme ?? '<missing>'})`
}

// The packages a theme name can mean, as Slidev resolves it: `seriph` is
// `@slidev/theme-seriph` or `slidev-theme-seriph`; a package name is itself.
function themePackages(theme) {
  if (theme.startsWith('@') || theme.startsWith('slidev-theme-'))
    return [theme]
  return [`@slidev/theme-${theme}`, `slidev-theme-${theme}`]
}

// A theme can ship a starter deck as `template/slides.md` in its package (the
// example Syv theme does); `prezzi new` uses it in place of the generic slides.
export function themeTemplate(root, theme) {
  const require = createRequire(path.join(root, 'package.json'))
  for (const name of themePackages(theme)) {
    try {
      const file = path.join(path.dirname(require.resolve(`${name}/package.json`)), 'template', 'slides.md')
      if (existsSync(file))
        return file
    }
    catch {}
  }
  return null
}

const escapeHtml = text => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

// Copies presentations/_template to presentations/<slug>, takes the theme's own
// starter slides when it has one, and fills in the placeholders. Does not run
// `pnpm install`; the caller decides when.
export async function createDeck({ presentationsDir, templateDir, slug, title, subtitle = '', theme = 'default', slidesTemplate = null }) {
  const problem = validateSlug(slug) ?? validateTheme(theme)
  if (problem)
    throw new Error(problem)
  if (!title)
    throw new Error('A title is required')

  const targetDir = path.join(presentationsDir, slug)
  if (existsSync(targetDir))
    throw new Error(`Target already exists: presentations/${slug}`)

  await fs.cp(templateDir, targetDir, { recursive: true })
  if (slidesTemplate)
    await fs.copyFile(slidesTemplate, path.join(targetDir, 'slides.md'))

  // In slides.md the title and subtitle are YAML frontmatter values, so they are
  // written as quoted strings: a title like `AI: Launch` would otherwise break it.
  // A JSON string is a valid YAML double-quoted scalar. The _TEXT forms are the
  // same words as slide text, HTML-escaped.
  const substitutions = file => [
    ['__TEMPLATE_TITLE_TEXT__', escapeHtml(title)],
    ['__TEMPLATE_SUBTITLE_TEXT__', escapeHtml(subtitle)],
    ['__TEMPLATE_TITLE__', file === 'slides.md' ? JSON.stringify(title) : title],
    ['__TEMPLATE_SUBTITLE__', file === 'slides.md' ? JSON.stringify(subtitle) : subtitle],
    ['__TEMPLATE_SLUG__', slug],
    ['__TEMPLATE_THEME__', theme],
    ['__TEMPLATE__', slug],
  ]
  for (const file of ['package.json', 'slides.md', 'README.md']) {
    const filePath = path.join(targetDir, file)
    let contents = await fs.readFile(filePath, 'utf8')
    // Without a subtitle, the element that would show it goes, rather than staying empty.
    if (!subtitle)
      contents = contents.replace(/^[ \t]*<(\w+)>__TEMPLATE_SUBTITLE_TEXT__<\/\1>\r?\n/m, '')
    for (const [from, to] of substitutions(file))
      contents = contents.replaceAll(from, () => to) // a function: `$&`, `$$` in a title are text, not patterns
    await fs.writeFile(filePath, contents)
  }
  return targetDir
}
