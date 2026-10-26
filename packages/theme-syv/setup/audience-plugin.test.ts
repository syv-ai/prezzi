import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import * as fsp from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { audienceEvents } from './audience-events.ts'
import { DEACTIVATE_GRACE_MS, createAudiencePlugin } from './audience-plugin.ts'
import { acceptAnswer, upsertElement } from './audience-results.ts'
import { createStore } from './audience-store.ts'

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
const spec = { id: 'poll01', kind: 'poll', content: { text: 'Hvad?', images: [] }, options: ['A', 'B'] }

function options(deckDir: string, mode: 'dev' | 'build' | 'export', headmatter: Record<string, unknown>) {
  return { entry: path.join(deckDir, 'slides.md'), mode, data: { headmatter } } as any
}

/** A stand-in for Vite's dev server: custom-event handlers, broadcast, and an http server that closes. */
function fakeServer() {
  const handlers = new Map<string, (data: unknown, client: any) => void>()
  const broadcasts: { event: string; data: any }[] = []
  return {
    handlers, broadcasts,
    ws: { on: (event: string, handler: any) => handlers.set(event, handler), send: (event: string, data: unknown) => broadcasts.push({ event, data }) },
    httpServer: new EventEmitter(),
  }
}
function fakeClient() {
  const socket = new EventEmitter()
  const received: { event: string; data: any }[] = []
  return { socket, received, send: (event: string, data: unknown) => received.push({ event, data }) }
}
/** A session that records the calls the plugin makes. */
function recordingSession() {
  const calls: string[] = []
  const session = {
    status: 'idle', calls,
    activate: (s: any) => calls.push(`activate ${s.id}`),
    deactivate: (id: string) => calls.push(`deactivate ${id}`),
    start: async () => { calls.push('start') }, stop: async () => {}, startQuiz: () => {}, reset: () => {}, hide: () => {},
    resumeIfLive: async () => { calls.push('resume') },
    snapshot: () => ({ status: 'idle', rehearsal: false, count: 0, summaries: {}, leaderboard: [] }),
    onChange: () => () => {}, close: async () => {}, flushSync: () => {},
  }
  return session
}

test('exports read the newest real session, not a newer rehearsal', async () => {
  const dir = await fsp.mkdtemp(path.join(tmpdir(), 'audience-plugin-'))
  for (const [code, openedAt, rehearsal] of [['REALX', 1000, false], ['REHRS', 2000, true]] as const) {
    const store = createStore(dir)
    const file = await store.create({ code, secret: 's', joinUrl: 'j', openedAt, rehearsal, locale: 'da' })
    upsertElement(file, spec as any)
    acceptAnswer(file, 'poll01', { pid: 'x', name: 'n', value: rehearsal ? 0 : 1, at: 1 })
    await store.flush()
  }
  const [results] = createAudiencePlugin(options(dir, 'export', { audience: true }))
  const resolved = (results!.resolveId as any)('virtual:syv-audience-results')
  const source = await (results!.load as any)(resolved)
  const data = JSON.parse(source.replace(/^export default /, ''))
  assert.deepEqual(data.summaries.poll01.counts, [0, 1])
})

test('without audience: true nothing resumes and exports get null; turning it on later needs no restart', async () => {
  const dir = await fsp.mkdtemp(path.join(tmpdir(), 'audience-plugin-'))
  const session = recordingSession()
  const headmatter: Record<string, unknown> = {}
  const plugins = createAudiencePlugin(options(dir, 'dev', headmatter), { createSession: (() => session) as any, readJoinConfig: async () => null })
  assert.equal(await (plugins[0]!.load as any)('\0virtual:syv-audience-results'), 'export default null')
  await (plugins[1]!.configureServer as any)(fakeServer())
  assert.equal(session.calls.includes('resume'), false)
  const [exportPlugin] = createAudiencePlugin(options(dir, 'export', headmatter))
  assert.equal(await (exportPlugin!.load as any)('\0virtual:syv-audience-results'), 'export default null')
  headmatter.audience = true
  assert.equal(await (exportPlugin!.load as any)('\0virtual:syv-audience-results'), 'export default null', 'no results yet, but it reads the flag live')
})

test('windows are merged: a second window, a quick remount and a closed tab never interrupt; the last one leaving does', async () => {
  const dir = await fsp.mkdtemp(path.join(tmpdir(), 'audience-plugin-'))
  const session = recordingSession()
  const plugins = createAudiencePlugin(options(dir, 'dev', { audience: true }), { createSession: (() => session) as any, readJoinConfig: async () => null })
  const server = fakeServer()
  await (plugins[1]!.configureServer as any)(server)
  const activate = server.handlers.get(audienceEvents.activate)!
  const deactivate = server.handlers.get(audienceEvents.deactivate)!
  const a = fakeClient(), b = fakeClient()

  activate(spec, a)
  activate(spec, b)
  deactivate({ id: 'poll01' }, a)
  await sleep(DEACTIVATE_GRACE_MS + 100)
  assert.equal(session.calls.filter(c => c.startsWith('deactivate')).length, 0, 'another window still shows it')

  deactivate({ id: 'poll01' }, b)
  await sleep(200)
  activate(spec, b)
  await sleep(DEACTIVATE_GRACE_MS + 100)
  assert.equal(session.calls.filter(c => c.startsWith('deactivate')).length, 0, 'a remount within the grace')

  b.socket.emit('close')
  await sleep(DEACTIVATE_GRACE_MS + 100)
  assert.deepEqual(session.calls.filter(c => c.startsWith('deactivate')), ['deactivate poll01'])
  assert.ok(session.calls.includes('resume'))
})

test('malformed events are ignored; hello gets the snapshot', async () => {
  const dir = await fsp.mkdtemp(path.join(tmpdir(), 'audience-plugin-'))
  const session = recordingSession()
  const plugins = createAudiencePlugin(options(dir, 'dev', { audience: true }), { createSession: (() => session) as any, readJoinConfig: async () => null })
  const server = fakeServer()
  await (plugins[1]!.configureServer as any)(server)
  const client = fakeClient()
  for (const bad of [null, 42, {}, { ...spec, id: 'NOT-OK' }, { ...spec, kind: 'nope' }, { ...spec, content: null }])
    assert.doesNotThrow(() => server.handlers.get(audienceEvents.activate)!(bad, client))
  assert.doesNotThrow(() => server.handlers.get(audienceEvents.action)!({ type: 'explode' }, client))
  assert.doesNotThrow(() => server.handlers.get(audienceEvents.deactivate)!(null, client))
  assert.equal(session.calls.filter(c => c.startsWith('activate')).length, 0)
  server.handlers.get(audienceEvents.hello)!(undefined, client)
  assert.equal(client.received[0]?.event, audienceEvents.snapshot)
})
