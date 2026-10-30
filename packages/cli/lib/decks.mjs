import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'

export const DECK_DIR = /^(\d{2})-(\d{2})-(\d{4})-[a-z0-9-]+$/

// Reads the few headmatter fields the picker shows. Decks keep these as plain
// top-level scalars (plus `themeConfig.preset`), so a line scan is enough.
export function parseHeadmatter(source) {
  const match = source.match(/^---\r?\n([\s\S]*?)\r?\n---/)
  if (!match)
    return {}
  const fields = {}
  let parent = null
  for (const line of match[1].split(/\r?\n/)) {
    const entry = line.match(/^(\s*)([\w-]+):\s*(.*?)\s*$/)
    if (!entry)
      continue
    const [, indent, key, raw] = entry
    if (!indent) {
      parent = raw ? null : key
      if (raw && ['title', 'subtitle', 'author', 'colorSchema'].includes(key))
        fields[key] = unquote(raw)
    }
    else if (parent === 'themeConfig' && key === 'preset') {
      fields.preset = unquote(raw)
    }
  }
  return fields
}

function unquote(value) {
  if (/^".*"$/.test(value)) {
    try {
      return JSON.parse(value)
    }
    catch {}
  }
  const quoted = value.match(/^(['"])(.*)\1$/)
  return quoted ? quoted[2] : value
}

// A title the visual editor formatted holds inline tags; the picker shows its text.
export function plainTitle(title) {
  const tags = /<\/?(?:strong|em|u|s)>|<span style="[^"<>]*">|<\/span>/g
  if (title.search(tags) < 0)
    return title
  return title.replace(tags, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
}

export function deckDate(name) {
  const match = name.match(DECK_DIR)
  return match ? `${match[3]}-${match[2]}-${match[1]}` : ''
}

function readDeck(dir, name) {
  const slidesPath = path.join(dir, 'slides.md')
  if (!existsSync(slidesPath))
    return null
  const meta = parseHeadmatter(readFileSync(slidesPath, 'utf8'))
  return {
    name,
    dir,
    title: (meta.title && plainTitle(meta.title)) || name,
    preset: meta.preset ?? null,
    author: meta.author ?? null,
    date: deckDate(name),
    hasBuild: existsSync(path.join(dir, 'dist', 'index.html')),
  }
}

// Newest first, by the date in the directory name.
export function listDecks(parentDir) {
  if (!existsSync(parentDir))
    return []
  return readdirSync(parentDir, { withFileTypes: true })
    .filter(entry => entry.isDirectory() && !entry.name.startsWith('_') && !entry.name.startsWith('.'))
    .map(entry => readDeck(path.join(parentDir, entry.name), entry.name))
    .filter(Boolean)
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name))
}

// Exact directory name, or a unique substring of it (`prezzi dev northwind`).
export function findDeck(decks, query) {
  const exact = decks.find(deck => deck.name === query)
  if (exact)
    return exact
  const matches = decks.filter(deck => deck.name.includes(query))
  if (matches.length === 1)
    return matches[0]
  const known = decks.map(deck => `  ${deck.name}`).join('\n')
  throw new Error(matches.length
    ? `"${query}" matches several decks:\n${matches.map(deck => `  ${deck.name}`).join('\n')}`
    : `No deck matches "${query}". Decks:\n${known}`)
}

// A deck named by its path instead: its folder or the slides.md in it, such as
// a Holi vault's `talk.deck`. Null when `target` is not a path to one.
export function deckAt(target, cwd = process.cwd()) {
  let dir = path.resolve(cwd, target)
  if (!existsSync(dir))
    return null
  if (!statSync(dir).isDirectory()) {
    if (path.basename(dir) !== 'slides.md')
      return null
    dir = path.dirname(dir)
  }
  return readDeck(dir, path.basename(dir))
}
