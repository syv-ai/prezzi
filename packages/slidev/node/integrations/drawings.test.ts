import type { ResolvedSlidevOptions } from '@slidev/types'
import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { loadDrawings, writeDrawings } from './drawings.ts'

test('a drawing cleared or moved away removes its file', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'drawings-'))
  try {
    const options = { entry: join(dir, 'slides.md'), data: { config: { drawings: { persist: '.slidev/drawings' }, canvasWidth: 980, aspectRatio: 16 / 9 } } } as unknown as ResolvedSlidevOptions
    await writeFile(options.entry, '')
    await writeDrawings(options, { 2: '<path d="M0 0"/>', 3: '<path d="M1 1"/>' })
    // Slide 2 became 3: its drawing moves, and 2 is left with none.
    await writeDrawings(options, { 2: '', 3: '<path d="M0 0"/>' })
    assert.deepEqual(await loadDrawings(options), { 3: '<path d="M0 0"/>' })
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})
