// Run with `node --test packages/parser/test/save.test.mts`, after `pnpm engine:build`.
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { load, prettifySlide, save } from '@slidev/parser/fs'

const deck = [
  '---',
  'title: Deck',
  '---',
  '',
  '# One',
  '',
  '---',
  '',
  '# Two',
  '',
  '<!--',
  'A note',
  '-->',
  '',
].join('\n')

// Edits slide 2 the way the dev server's POST /__slidev/slides/2.json does, and returns the bytes saved.
async function editSecondSlide(source: string) {
  const dir = await mkdtemp(join(tmpdir(), 'slidev-parser-save-'))
  try {
    const filepath = join(dir, 'slides.md')
    await writeFile(filepath, source)
    const data = await load({ roots: [dir], userRoot: dir }, filepath)
    const slide = data.slides[1].source
    slide.content = '\n# Two, edited\n'
    prettifySlide(slide)
    const returned = await save(data.markdownFiles[slide.filepath])
    const written = await readFile(filepath, 'utf-8')
    assert.equal(returned, written)
    return written
  }
  finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test('saving a CR LF file keeps its CR LF line endings', async () => {
  const written = await editSecondSlide(deck.replaceAll('\n', '\r\n'))
  assert.equal(written, deck.replace('# Two', '# Two, edited').replaceAll('\n', '\r\n'))
})

test('saving an LF file writes LF, as upstream does', async () => {
  assert.equal(await editSecondSlide(deck), deck.replace('# Two', '# Two, edited'))
})

test('a mostly LF file with a few CR LF lines is saved as LF', async () => {
  const mixed = deck.replace('title: Deck\n', 'title: Deck\r\n').replace('# One\n', '# One\r\n')
  assert.match(await editSecondSlide(mixed.replace('\n\n<!--', '\r\n\r\n<!--')), /^[^\r]*$/)
})
