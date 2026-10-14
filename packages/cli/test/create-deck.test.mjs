import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { createDeck, deckSlug, defaultTitle, randomName, titleFromSlug } from '../lib/create-deck.mjs'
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

test('createDeck copies the template and fills every placeholder', async () => {
  const presentationsDir = await mkdtemp(path.join(tmpdir(), 'prezzi-new-'))
  const templateDir = fileURLToPath(new URL('../../../presentations/_template', import.meta.url))
  try {
    const dir = await createDeck({ presentationsDir, templateDir, slug: '09-10-2026-brave-otter', title: 'Brave Otter', preset: 'night' })
    const slides = await readFile(path.join(dir, 'slides.md'), 'utf8')
    const pkg = JSON.parse(await readFile(path.join(dir, 'package.json'), 'utf8'))
    assert.equal(pkg.name, '@syv-slidev/09-10-2026-brave-otter')
    assert.match(slides, /preset: night/)
    assert.match(slides, /colorSchema: dark/)
    assert.match(slides, /^title: "Brave Otter"$/m)
    for (const file of ['slides.md', 'package.json', 'README.md'])
      assert.doesNotMatch(await readFile(path.join(dir, file), 'utf8'), /__TEMPLATE/)
    await assert.rejects(createDeck({ presentationsDir, templateDir, slug: '09-10-2026-brave-otter', title: 'x', preset: 'paper' }), /already exists/)
    await assert.rejects(createDeck({ presentationsDir, templateDir, slug: 'otter', title: 'x', preset: 'paper' }), /DD-MM-YYYY/)
    await assert.rejects(createDeck({ presentationsDir, templateDir, slug: '09-10-2026-x', title: 'x', preset: 'dusk' }), /preset/)
  }
  finally {
    await rm(presentationsDir, { recursive: true })
  }
})

test('titles with YAML syntax land in the frontmatter as plain strings', async () => {
  const presentationsDir = await mkdtemp(path.join(tmpdir(), 'prezzi-yaml-'))
  const templateDir = fileURLToPath(new URL('../../../presentations/_template', import.meta.url))
  try {
    const title = 'AI: Launch "v2"'
    const subtitle = '#1 · the client: del 3'
    const dir = await createDeck({ presentationsDir, templateDir, slug: '09-10-2026-ai-launch', title, subtitle, preset: 'paper' })
    const slides = await readFile(path.join(dir, 'slides.md'), 'utf8')
    assert.match(slides, /^title: "AI: Launch \\"v2\\""$/m)
    assert.match(slides, /^subtitle: "#1 · the client: del 3"$/m)
    assert.equal(parseHeadmatter(slides).title, title)
    assert.match(await readFile(path.join(dir, 'README.md'), 'utf8'), /^# AI: Launch "v2"$/m)
  }
  finally {
    await rm(presentationsDir, { recursive: true })
  }
})
