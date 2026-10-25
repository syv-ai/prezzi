import assert from 'node:assert/strict'
import * as fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { acceptAnswer, emptyResults, upsertElement } from './audience-results.ts'
import { createStore, findForExport, findResumable, loadFile } from './audience-store.ts'

const deck = () => fsp.mkdtemp(path.join(tmpdir(), 'audience-deck-'))
const room = (code: string, openedAt: number, rehearsal = false) => ({ code, secret: 's', joinUrl: `https://j/${code}`, openedAt, rehearsal, locale: 'da' as const })
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))

test('a new file is named by date and code and written at once', async () => {
  const dir = await deck()
  const store = createStore(dir)
  await store.create(room('ABCDE', new Date(2026, 9, 25, 14).getTime()))
  assert.equal(path.basename(store.path!), '2026-10-25-ABCDE.json')
  assert.equal((await loadFile(store.path!))?.room.code, 'ABCDE')
})

test('100 touches within the debounce make at most 2 writes, and the last state is on disk', async () => {
  const dir = await deck()
  let renames = 0
  const fs = { ...fsp, rename: async (a: string, b: string) => { renames++; return fsp.rename(a, b) } }
  const store = createStore(dir, { debounceMs: 100, fs })
  const file = await store.create(room('ABCDE', Date.now()))
  renames = 0
  upsertElement(file, { id: 'p', kind: 'poll', content: { text: 'Q', images: [] }, options: ['A', 'B'] })
  for (let i = 0; i < 100; i++) {
    acceptAnswer(file, 'p', { pid: `p${i}`, name: 'n', value: i % 2, at: i })
    store.touch()
  }
  await sleep(250)
  assert.ok(renames >= 1 && renames <= 2, `renames: ${renames}`)
  assert.equal((await loadFile(store.path!))?.elements.p?.answers.length, 100)
})

test('flush writes immediately', async () => {
  const dir = await deck()
  const store = createStore(dir, { debounceMs: 60_000 })
  const file = await store.create(room('ABCDE', Date.now()))
  file.room.activeId = 'x'
  store.touch()
  await store.flush()
  assert.equal((await loadFile(store.path!))?.room.activeId, 'x')
})

test('resumable: newest unstopped room under 12 h old', async () => {
  const dir = await deck()
  const now = Date.now()
  const old = createStore(dir); await old.create(room('OLDXX', now - 13 * 3600_000))
  const stopped = createStore(dir); const s = await stopped.create(room('STOPD', now - 3600_000)); s.room.stoppedAt = now; await stopped.flush()
  assert.equal(await findResumable(dir, now), null)
  const live = createStore(dir); await live.create(room('LIVEX', now - 2 * 3600_000))
  assert.equal((await findResumable(dir, now))?.file.room.code, 'LIVEX')
})

test('export: newest real session with answers, skipping newer rehearsals, empty rooms and corrupt files', async () => {
  const dir = await deck()
  const withAnswer = async (code: string, openedAt: number, rehearsal = false, answered = true) => {
    const store = createStore(dir)
    const file = await store.create(room(code, openedAt, rehearsal))
    upsertElement(file, { id: 'p', kind: 'poll', content: { text: 'Q', images: [] }, options: ['A'] })
    if (answered) acceptAnswer(file, 'p', { pid: 'x', name: 'n', value: 0, at: 1 })
    await store.flush()
  }
  await withAnswer('REALX', 1000)
  await withAnswer('EMPTY', 2000, false, false)
  await withAnswer('REHRS', 3000, true)
  await fsp.writeFile(path.join(dir, 'audience', '2099-01-01-BROKE.json'), '{ broken')
  assert.equal((await findForExport(dir))?.file.room.code, 'REALX')
})

test('a deck without an audience folder has nothing to resume or export', async () => {
  const dir = await deck()
  assert.equal(await findResumable(dir, Date.now()), null)
  assert.equal(await findForExport(dir), null)
  assert.equal(emptyResults(room('X', 0)).room.stoppedAt, null)
})
