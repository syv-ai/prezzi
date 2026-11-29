import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createDeck, themeTemplate, deckSlug, defaultTitle, randomName, titleFromSlug } from '../lib/create-deck.mjs'
import { parseHeadmatter } from '../lib/decks.mjs'

const day = new Date(2026, 9, 9)

test('names become dated kebab slugs; dated slugs stay as they are', () => {
  assert.equal(deckSlug('brave-otter', day), '09-10-2026-brave-otter')
  assert.equal(deckSlug('C25 Summit!', day), '09-10-2026-c25-summit')
  assert.equal(deckSlug('Fælles forståelse', day), '09-10-2026-faelles-forstaaelse')
  assert.equal(deckSlug('12-06-2026-c25-summit', day), '12-06-2026-c25-summit')
  assert.throws(() => deckSlug('!!!', day), /no letters or digits/)
})

test('random names are adjective-noun kebab pairs', () => {
  assert.match(randomName(), /^[a-z]+-[a-z]+$/)
  assert.equal(randomName(() => 0), 'amber-badger')
})

test('a title is derived from the slug without its date', () => {
  assert.equal(titleFromSlug('09-10-2026-brave-otter'), 'Brave Otter')
})

test('a typed name keeps its own spelling as the default title', () => {
  assert.equal(defaultTitle('AI i C25', '09-10-2026-ai-i-c25'), 'AI i C25')
  assert.equal(defaultTitle('brave-otter', '09-10-2026-brave-otter'), 'Brave Otter')
  assert.equal(defaultTitle('12-06-2026-c25-summit', '12-06-2026-c25-summit'), 'C25 Summit')
  assert.equal(defaultTitle(undefined, '09-10-2026-brave-otter'), 'Brave Otter')
})

const repoRoot = fileURLToPath(new URL('../../..', import.meta.url))
const genericTemplate = fileURLToPath(new URL('../../../presentations/_template', import.meta.url))

test('createDeck copies the template, names the theme and fills every placeholder', async () => {
  const presentationsDir = await mkdtemp(path.join(tmpdir(), 'prezzi-new-'))
  try {
    const dir = await createDeck({ presentationsDir, templateDir: genericTemplate, slug: '09-10-2026-brave-otter', title: 'Brave Otter', subtitle: 'R&D <day>', theme: 'seriph' })
    const slides = await readFile(path.join(dir, 'slides.md'), 'utf8')
    const pkg = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'))
    assert.equal(pkg.name, '@prezzi-deck/09-10-2026-brave-otter')
    assert.match(slides, /^theme: seriph$/m)
    assert.match(slides, /^title: "Brave Otter"$/m)
    // Slide text is HTML: the words are escaped, not interpreted.
    assert.match(slides, /^<h1>Brave Otter<\/h1>$/m)
    assert.match(slides, /^<p>R&amp;D &lt;day&gt;<\/p>$/m)
    for (const file of ['slides.md', 'package.json', 'README.md'])
      assert.doesNotMatch(await readFile(path.join(dir, file), 'utf8'), /__TEMPLATE/)
    await assert.rejects(createDeck({ presentationsDir, templateDir: genericTemplate, slug: '09-10-2026-brave-otter', title: 'x' }), /already exists/)
    await assert.rejects(createDeck({ presentationsDir, templateDir: genericTemplate, slug: 'otter', title: 'x' }), /DD-MM-YYYY/)
    await assert.rejects(createDeck({ presentationsDir, templateDir: genericTemplate, slug: '09-10-2026-x', title: 'x', theme: 'not a theme' }), /theme must be/)
  }
  finally {
    await rm(presentationsDir, { recursive: true })
  }
})

test('a theme that ships template/slides.md starts the deck from it; others use the generic slides', async () => {
  assert.equal(themeTemplate(repoRoot, 'syv'), path.join(repoRoot, 'examples', 'theme-syv', 'template', 'slides.md'))
  assert.equal(themeTemplate(repoRoot, 'slidev-theme-syv'), path.join(repoRoot, 'examples', 'theme-syv', 'template', 'slides.md'))
  assert.equal(themeTemplate(repoRoot, 'default'), null)
  assert.equal(themeTemplate(repoRoot, 'no-such-theme'), null)
})

test('titles with YAML syntax land in the frontmatter as plain strings', async () => {
  const presentationsDir = await mkdtemp(path.join(tmpdir(), 'prezzi-yaml-'))
  try {
    const title = 'AI: Launch "v2"'
    const subtitle = '#1 · Workshop: del 3'
    const slidesTemplate = themeTemplate(repoRoot, 'syv')
    const dir = await createDeck({ presentationsDir, templateDir: genericTemplate, slug: '09-10-2026-ai-launch', title, subtitle, theme: 'syv', slidesTemplate })
    const slides = await readFile(path.join(dir, 'slides.md'), 'utf8')
    assert.match(slides, /^theme: syv$/m)
    assert.match(slides, /^title: "AI: Launch \\"v2\\""$/m)
    assert.match(slides, /^subtitle: "#1 · Workshop: del 3"$/m)
    assert.equal(parseHeadmatter(slides).title, title)
    assert.match(await readFile(path.join(dir, 'README.md'), 'utf8'), /^# AI: Launch "v2"$/m)
  }
  finally {
    await rm(presentationsDir, { recursive: true })
  }
})

test('scaffolding keeps `$` patterns as text and drops the subtitle element when there is none', async () => {
  const presentationsDir = await mkdtemp(path.join(tmpdir(), 'prezzi-dollar-'))
  try {
    const dir = await createDeck({ presentationsDir, templateDir: genericTemplate, slug: '09-10-2026-save', title: 'Save $$ and $& now' })
    const slides = await readFile(path.join(dir, 'slides.md'), 'utf8')
    assert.match(slides, /^title: "Save \$\$ and \$& now"$/m)
    assert.match(slides, /^<h1>Save \$\$ and \$&amp; now<\/h1>$/m)
    assert.doesNotMatch(slides, /<p><\/p>/)
    assert.doesNotMatch(slides, /__TEMPLATE/)
  }
  finally {
    await rm(presentationsDir, { recursive: true })
  }
})
