import assert from 'node:assert/strict'
import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { deckAt, findDeck, listDecks, parseHeadmatter, plainTitle } from '../lib/decks.mjs'

test('a title the visual editor formatted shows as its text', () => {
  assert.equal(plainTitle('<strong>Big</strong> R&amp;D <span style="color: #ff0000">day</span>'), 'Big R&D day')
  assert.equal(plainTitle('R&amp;D plain'), 'R&amp;D plain')
  assert.equal(plainTitle('<b>not ours</b>'), '<b>not ours</b>')
})

test('headmatter yields theme, title, author and color schema; nested keys are ignored', () => {
  const source = `---
theme: seriph
themeConfig:
  title: not-this-one
addons:
  - 'some-addon'
title: 'Launch review: what we learned.'
author: Ada Lovelace
colorSchema: dark
fonts:
  sans: not-this-one
---

# Slide`
  assert.deepEqual(parseHeadmatter(source), {
    theme: 'seriph',
    title: 'Launch review: what we learned.',
    author: 'Ada Lovelace',
    colorSchema: 'dark',
  })
})

test('a file without headmatter has no fields', () => {
  assert.deepEqual(parseHeadmatter('# Just a slide\n'), {})
})

test('decks list newest first and skip _template and dirs without slides.md', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'prezzi-decks-'))
  try {
    for (const [name, title] of [['16-09-2026-b', 'B'], ['07-10-2026-a', 'A'], ['28-09-2026-c', null], ['_template', 'T']]) {
      await mkdir(path.join(dir, name))
      if (title)
        await writeFile(path.join(dir, name, 'slides.md'), `---\ntitle: ${title}\n---\n`)
    }
    const decks = listDecks(dir)
    assert.deepEqual(decks.map(deck => [deck.name, deck.title]), [
      ['07-10-2026-a', 'A'],
      ['16-09-2026-b', 'B'],
    ])
  }
  finally {
    await rm(dir, { recursive: true })
  }
})

test('a deck is found by exact name or a unique part of it', () => {
  const decks = [{ name: '07-10-2026-team-workshop-3' }, { name: '16-09-2026-team-workshop-2' }, { name: '08-10-2026-harbour-kickoff' }]
  assert.equal(findDeck(decks, 'harbour').name, '08-10-2026-harbour-kickoff')
  assert.equal(findDeck(decks, '16-09-2026-team-workshop-2').name, '16-09-2026-team-workshop-2')
  assert.throws(() => findDeck(decks, 'workshop'), /matches several decks/)
  assert.throws(() => findDeck(decks, 'nope'), /No deck matches/)
})

test('a deck is found by the path to its folder or its slides.md', async () => {
  const vault = await mkdtemp(path.join(tmpdir(), 'prezzi-vault-'))
  try {
    const dir = path.join(vault, 'prezzis', 'talk.deck')
    await mkdir(dir, { recursive: true })
    await writeFile(path.join(dir, 'slides.md'), '---\ntitle: Talk\n---\n')
    await writeFile(path.join(dir, 'notes.md'), '')
    assert.equal(deckAt('prezzis/talk.deck', vault).dir, dir)
    assert.equal(deckAt(path.join(dir, 'slides.md')).title, 'Talk')
    assert.equal(deckAt(path.join(dir, 'notes.md')), null)
    assert.equal(deckAt('prezzis', vault), null)
    assert.equal(deckAt('harbour', vault), null)
  }
  finally {
    await rm(vault, { recursive: true })
  }
})
