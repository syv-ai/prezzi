import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { insertSlideSource, moveSlideSource } from './visual-slide-order.ts'
import { loadDeck, syncDeckSlideInsert, syncDeckSlideMove } from './visual-deck.ts'
import { drawingsAfterMove, slideAfterMove, slideKeyMove, slideMoveRefusal, slideStays } from './visual-slides.ts'

// One deck, cut into the pieces a move carries: each visible slide with its
// frontmatter, body and notes, and a hidden slide travelling with the one before it.
// A piece starts at the line break before its `---`.
const one = '---\ntitle: Deck\n---\n# One\n'
const two = '\n---\nlayout: center\nclass: big\n---\n# Two\n\n<!--\nNotes for two\n-->\n'
const three = '\n---\n\n# Three\n'
const hidden = '\n---\nhide: true\n---\n# Hidden\n'
const four = '\n---\n\n# Four\n'
const stub = '\n---\nsrc: ./part.md\n---\n'
const deck = (...pieces) => pieces.join('')
const original = deck(one, two, three, hidden, four)
const crlf = text => text.replace(/\n/g, '\r\n')

test('a slide moves down with its frontmatter and notes, and back', () => {
  const moved = moveSlideSource(original, 2, 4)
  assert.equal(moved, deck(one, three, hidden, four, two))
  assert.equal(moveSlideSource(moved, 4, 2), original)
})

test('a slide moves up, and back', () => {
  const moved = moveSlideSource(original, 4, 2)
  assert.equal(moved, deck(one, four, two, three, hidden))
  assert.equal(moveSlideSource(moved, 2, 4), original)
})

test('a hidden slide travels with the visible slide before it', () => {
  const moved = moveSlideSource(original, 3, 2)
  assert.equal(moved, deck(one, three, hidden, two, four))
  assert.equal(moveSlideSource(moved, 2, 3), original)
})

test('CR LF line breaks are kept as they are', () => {
  const source = crlf(original)
  const moved = moveSlideSource(source, 2, 4)
  assert.equal(moved, crlf(deck(one, three, hidden, four, two)))
  assert.equal(moveSlideSource(moved, 4, 2), source)
})

test('a last slide without a final newline still ends its line when it moves', () => {
  const source = original.slice(0, -1)
  const open = four.slice(0, -1)
  const down = moveSlideSource(source, 2, 4)
  assert.equal(down, deck(one, three, hidden, open, two))
  assert.equal(moveSlideSource(down, 4, 2), source)
  const up = moveSlideSource(source, 4, 3)
  assert.equal(up, deck(one, two, open, three, hidden))
  assert.match(up, /# Four\n---\n/)
  assert.equal(moveSlideSource(up, 3, 4), source)
  const crlfSource = crlf(source)
  assert.equal(moveSlideSource(moveSlideSource(crlfSource, 4, 2), 2, 4), crlfSource)
})

test('moving a slide onto its own place changes nothing', () => {
  assert.equal(moveSlideSource(original, 3, 3), original)
})

test('the first slide holds the headmatter: it stays first', () => {
  assert.throws(() => moveSlideSource(original, 1, 3), { status: 400, reason: 'move-first' })
  assert.throws(() => moveSlideSource(original, 3, 1), { status: 400, reason: 'move-first' })
})

test('a move outside the deck is refused', () => {
  assert.throws(() => moveSlideSource(original, 2, 5), { status: 409 })
  assert.throws(() => moveSlideSource(original, 0, 2), { status: 409 })
  assert.throws(() => moveSlideSource(original, 2.5, 3), { status: 409 })
})

test('imported slides stay where their src: slide puts them', () => {
  // Visible: One, Two, A and B (imported by the src: slide), Three.
  const source = deck(one, two, stub, three)
  const origins = [{ entryIndex: 0, file: 'slides.md', imported: false }, { entryIndex: 1, file: 'slides.md', imported: false },
    { entryIndex: 2, file: 'part.md', imported: true }, { entryIndex: 2, file: 'part.md', imported: true }, { entryIndex: 3, file: 'slides.md', imported: false }]
  assert.throws(() => moveSlideSource(source, 3, 2, origins), { reason: 'move-imported' })
  // Between A and B is inside the import.
  assert.throws(() => moveSlideSource(source, 2, 3, origins), { reason: 'move-imported' })
  const up = moveSlideSource(source, 5, 3, origins)
  assert.equal(up, deck(one, two, three, stub))
  const after = [{ entryIndex: 0, file: 'slides.md', imported: false }, { entryIndex: 1, file: 'slides.md', imported: false },
    { entryIndex: 2, file: 'slides.md', imported: false }, { entryIndex: 3, file: 'part.md', imported: true }, { entryIndex: 3, file: 'part.md', imported: true }]
  assert.equal(moveSlideSource(up, 3, 5, after), source)
})

test('the deck inserts a blank visible slide and undo restores every source byte', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-slide-'))
  try {
    const entry = join(dir, 'slides.md')
    const source = crlf(deck(one, two, hidden, three))
    await writeFile(entry, source)
    let revision = (await loadDeck(entry)).revision
    revision = (await syncDeckSlideInsert(entry, revision, 1)).revision
    const inserted = await readFile(entry, 'utf8')
    assert.match(inserted, /layout: default/)
    assert.equal((await loadDeck(entry)).slides.length, 4)
    await assert.rejects(syncDeckSlideInsert(entry, revision, 2, true), { status: 409 })
    revision = (await syncDeckSlideInsert(entry, revision, 1, true)).revision
    assert.equal(await readFile(entry, 'utf8'), source)
    await assert.rejects(syncDeckSlideInsert(entry, revision, 0), { status: 409 })
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})

test('an unfinished separator cannot turn one insertion into two slides', () => {
  assert.throws(() => insertSlideSource(one + '---', 1), { status: 400 })
})

test('insertion refuses an imported anchor', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-slide-'))
  try {
    const entry = join(dir, 'slides.md')
    await writeFile(entry, deck(one, stub, three))
    await writeFile(join(dir, 'part.md'), '# A\n')
    const revision = (await loadDeck(entry)).revision
    await assert.rejects(syncDeckSlideInsert(entry, revision, 2), { reason: 'move-imported' })
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})

test('appending after a final import uses the visible deck end and undoes in the entry file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-append-'))
  try {
    const entry = join(dir, 'slides.md')
    const part = join(dir, 'part.md')
    const imported = '# A\n\n---\n\n# B\n'
    await writeFile(entry, deck(one, stub))
    await writeFile(part, imported)
    const before = await loadDeck(entry)
    const { revision, after } = await syncDeckSlideInsert(entry, before.revision, 'end')
    assert.equal(after, 3)
    assert.equal((await loadDeck(entry)).slides[3].filepath, entry)
    assert.equal(await readFile(part, 'utf8'), imported)
    await syncDeckSlideInsert(entry, revision, after, true)
    assert.equal(await readFile(entry, 'utf8'), deck(one, stub))
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})

test('the deck moves a slide on disk, and refuses an imported one', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-order-'))
  try {
    const entry = join(dir, 'slides.md')
    const source = crlf(deck(one, two, stub, three))
    await writeFile(entry, source)
    await writeFile(join(dir, 'part.md'), '# A\n\n---\n\n# B\n')
    const before = (await loadDeck(entry)).revision
    const written = []
    const revision = await syncDeckSlideMove(entry, before, 5, 2, [], paths => written.push(...paths))
    assert.equal(await readFile(entry, 'utf8'), crlf(deck(one, three, two, stub)))
    assert.deepEqual(written, [entry])
    await assert.rejects(syncDeckSlideMove(entry, before, 2, 5), { status: 409 })
    await assert.rejects(syncDeckSlideMove(entry, revision, 4, 2), { reason: 'move-imported' })
    await syncDeckSlideMove(entry, revision, 2, 5)
    assert.equal(await readFile(entry, 'utf8'), source)
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})

test('the overview and the server refuse the same moves', () => {
  // What the overview knows of each slide: its file, and whether that is not the entry.
  const at = (file, imported = file !== 'slides.md') => ({ file, imported })
  const deck = [at('slides.md'), at('slides.md'), at('part.md'), at('part.md'), at('slides.md')]
  assert.equal(slideMoveRefusal(deck, 2, 5), undefined)
  assert.equal(slideMoveRefusal(deck, 5, 2), undefined)
  assert.equal(slideMoveRefusal(deck, 1, 2), 'move-first')
  assert.equal(slideMoveRefusal(deck, 5, 1), 'move-first')
  assert.equal(slideMoveRefusal(deck, 3, 5), 'move-imported')
  // Between two slides of one imported file, whichever src: slide imports them.
  assert.equal(slideMoveRefusal(deck, 2, 3), 'move-imported')
  assert.equal(slideMoveRefusal(deck, 5, 4), 'move-imported')
  assert.equal(slideMoveRefusal(deck, 5, 3), undefined)
  assert.deepEqual([1, 2, 3, 4, 5].map(no => slideStays(deck, no)), ['move-first', undefined, 'move-imported', 'move-imported', undefined])
})

test('a slide number follows a move: the moved slide and the ones it passed', () => {
  // Slide 2 becomes 4: 3 and 4 shift up to 2 and 3.
  assert.deepEqual([1, 2, 3, 4, 5].map(no => slideAfterMove(no, 2, 4)), [1, 4, 2, 3, 5])
  assert.deepEqual([1, 2, 3, 4, 5].map(no => slideAfterMove(no, 4, 2)), [1, 3, 4, 2, 5])
  // The reverse move maps every number back.
  for (const no of [1, 2, 3, 4, 5]) assert.equal(slideAfterMove(slideAfterMove(no, 2, 4), 4, 2), no)
})

test('drawings follow their slide through a move, and its undo', () => {
  // Slide 2 becomes 4. Slide 3 had no drawing, so the number it takes (2) is cleared.
  const drawings = { 1: '<one/>', 2: '<two/>', 4: '<four/>', 5: '<five/>' }
  const patch = drawingsAfterMove(drawings, 2, 4)
  assert.deepEqual(patch, { 2: '', 3: '<four/>', 4: '<two/>' })
  const moved = { ...drawings, ...patch }
  assert.deepEqual({ ...moved, ...drawingsAfterMove(moved, 4, 2) }, { ...drawings, 3: '' })
  assert.deepEqual(drawingsAfterMove({}, 2, 4), {})
})

test('a key moves a slide one place, or one row clamped to the deck', () => {
  // Five slides, three to a row.
  const move = (no, key) => slideKeyMove(no, key, { rowCount: 3, total: 5 })
  assert.deepEqual([move(3, 'left'), move(3, 'right'), move(5, 'right'), move(1, 'left')], [2, 4, undefined, undefined])
  assert.deepEqual([move(2, 'down'), move(4, 'up'), move(4, 'down'), move(2, 'up')], [5, 1, 5, 1])
})
