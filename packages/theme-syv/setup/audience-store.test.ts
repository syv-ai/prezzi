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

test('rehearsal files are named -oevelse; go live writes <date>-<code>.json and stops the rehearsal; back to rehearsal deletes it', async () => {
  const dir = await deck()
  const opened = new Date(2026, 9, 30, 9).getTime()
  const store = createStore(dir, { debounceMs: 20 })
  const r = await store.create(room('ABCDE', opened, true))
  upsertElement(r, { id: 'p', kind: 'poll', content: { text: 'Q', images: [] }, options: ['A', 'B'] })
  acceptAnswer(r, 'p', { pid: 'x', name: 'n', value: 0, at: 1 })
  await store.flush()
  const list = async () => (await fsp.readdir(path.join(dir, 'audience'))).filter(n => n.endsWith('.json')).sort()
  assert.deepEqual(await list(), ['2026-10-30-ABCDE-oevelse.json'])
  assert.equal((await findResumable(dir, opened + 1000))?.file.room.rehearsal, true)
  assert.equal(await findForExport(dir), null)

  const live = await store.goLive(opened + 60_000)
  assert.equal(store.current, live)
  assert.equal(path.basename(store.path!), '2026-10-30-ABCDE.json')
  assert.deepEqual(await list(), ['2026-10-30-ABCDE-oevelse.json', '2026-10-30-ABCDE.json'])
  assert.notEqual((await loadFile(path.join(dir, 'audience', '2026-10-30-ABCDE-oevelse.json')))?.room.stoppedAt, null)
  const resumable = await findResumable(dir, opened + 61_000)
  assert.equal(path.basename(resumable!.path), '2026-10-30-ABCDE.json')
  acceptAnswer(live, 'p', { pid: 'y', name: 'm', value: 1, at: 2 })
  await store.flush()
  assert.equal(path.basename((await findForExport(dir))!.path), '2026-10-30-ABCDE.json')

  const back = await store.backToRehearsal()
  assert.equal(store.current, back)
  assert.equal(back?.room.rehearsal, true)
  assert.deepEqual(await list(), ['2026-10-30-ABCDE-oevelse.json'])
  assert.equal(path.basename((await findResumable(dir, opened + 62_000))!.path), '2026-10-30-ABCDE-oevelse.json')
  assert.deepEqual((await loadFile(store.path!))?.elements.p?.answers.map(a => a.pid), ['y'])
  assert.equal(await findForExport(dir), null)
  assert.equal(await store.backToRehearsal(), null, 'nothing to go back to twice')
})

test('touch() then backToRehearsal(): the live file stays deleted after the debounce', async () => {
  const dir = await deck()
  const store = createStore(dir, { debounceMs: 50 })
  const r = await store.create(room('ABCDE', Date.now(), true))
  upsertElement(r, { id: 'p', kind: 'poll', content: { text: 'Q', images: [] }, options: ['A', 'B'] })
  const live = await store.goLive(Date.now())
  acceptAnswer(live, 'p', { pid: 'y', name: 'm', value: 1, at: 2 })
  store.touch()
  await store.backToRehearsal()
  await sleep(150)
  const names = (await fsp.readdir(path.join(dir, 'audience'))).filter(n => n.endsWith('.json'))
  assert.deepEqual(names.map(n => n.endsWith('-oevelse.json')), [true])
  assert.equal(await findForExport(dir), null)
})
