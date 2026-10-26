import assert from 'node:assert/strict'
import * as fsp from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { after, test } from 'node:test'
import { createRelay } from '@syv/join'
import WebSocket from 'ws'
import type { ElementSpec } from './audience-results.ts'
import { createSession, type Session } from './audience-session.ts'
import { loadFile } from './audience-store.ts'

const TOKEN = 'test'
const cleanups: (() => unknown)[] = []
after(async () => { for (const c of cleanups.reverse()) await c() })

async function relay(port = 0) {
  const r = createRelay({ hostTokens: [TOKEN], publicUrl: 'https://join.test' })
  const server = createServer()
  server.on('upgrade', (req, socket, head) => r.handleUpgrade(req, socket, head))
  await new Promise<void>(resolve => server.listen(port, '127.0.0.1', resolve))
  const actual = (server.address() as AddressInfo).port
  const stop = () => { r.close(); return new Promise<void>(resolve => server.close(() => resolve())) }
  cleanups.push(stop)
  return { url: `http://127.0.0.1:${actual}`, port: actual, stop, relay: r }
}

const deck = () => fsp.mkdtemp(path.join(tmpdir(), 'audience-session-'))
const sleep = (ms: number) => new Promise(r => setTimeout(r, ms))
async function until(check: () => boolean, ms = 3000) {
  const end = Date.now() + ms
  while (!check()) {
    if (Date.now() > end) throw new Error('timed out')
    await sleep(20)
  }
}

function session(deckDir: string, url: string | null, token = TOKEN): Session {
  const s = createSession({ deckDir, locale: 'da', config: url ? { url, token } : null, debounceMs: 20 })
  cleanups.push(() => s.close())
  return s
}

/** A phone: joins (as `pid`, to come back), remembers screens and messages, answers. */
async function phone(url: string, code: string, pid?: string) {
  const ws = new WebSocket(`${url.replace(/^http/, 'ws')}/p/${code}`)
  const messages: any[] = []
  ws.on('message', d => messages.push(JSON.parse(d.toString())))
  await new Promise(resolve => ws.once('open', resolve))
  ws.send(JSON.stringify({ type: 'hello', ...(pid ? { pid } : {}) }))
  await until(() => messages.some(m => m.type === 'welcome'))
  cleanups.push(() => ws.close())
  const screen = () => [...messages].reverse().find(m => m.type === 'screen' || m.type === 'welcome')?.screen
  return {
    messages, screen,
    pid: messages.find(m => m.type === 'welcome').pid as string,
    welcome: () => messages.find(m => m.type === 'welcome'),
    answer: (value: unknown, screenId = screen().id) => ws.send(JSON.stringify({ type: 'answer', screenId, value })),
    close: () => new Promise(resolve => { ws.once('close', resolve); ws.close() }),
  }
}

const poll: ElementSpec = { id: 'poll01', kind: 'poll', content: { text: 'Hvad?', images: [] }, options: ['A', 'B', 'C'] }
const quiz: ElementSpec = { id: 'quiz01', kind: 'quiz', content: { text: 'Hvornår?', images: [] }, options: ['2021', '2022'], correct: [1], seconds: 2 }
const qa: ElementSpec = { id: 'qaqa01', kind: 'qa', content: { text: 'Spørgsmål', images: [] } }

test('start, show a poll, three phones vote: the summary counts and the file matches', async () => {
  const { url } = await relay()
  const dir = await deck()
  const s = session(dir, url)
  s.activate(poll)
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  const code = s.snapshot().code!
  const phones = await Promise.all([phone(url, code), phone(url, code), phone(url, code)])
  await until(() => phones.every(p => p.screen()?.kind === 'choice'))
  phones[0]!.answer(0); phones[1]!.answer(2); phones[2]!.answer(2)
  await until(() => (s.snapshot().summaries.poll01 as any)?.total === 3)
  assert.deepEqual(s.snapshot().summaries.poll01, { kind: 'poll', counts: [1, 0, 2], total: 3 })
  await s.close()
  const [name] = await fsp.readdir(path.join(dir, 'audience'))
  const file = await loadFile(path.join(dir, 'audience', name!))
  assert.equal(file?.elements.poll01?.answers.length, 3)
  assert.equal(file?.room.rehearsal, false)
})

test('a new session on the same deck resumes the same code and counts votes sent while it was down', async () => {
  const { url } = await relay()
  const dir = await deck()
  const first = session(dir, url)
  first.activate(poll)
  await first.start({ rehearsal: false })
  await until(() => !!first.snapshot().code)
  const code = first.snapshot().code!
  const p = await phone(url, code)
  await until(() => p.screen()?.kind === 'choice')
  await first.close()

  p.answer(1)
  await sleep(100)

  const second = session(dir, url)
  await second.resumeIfLive()
  await until(() => second.snapshot().code === code)
  await until(() => (second.snapshot().summaries.poll01 as any)?.total === 1)
  assert.deepEqual((second.snapshot().summaries.poll01 as any).counts, [0, 1, 0])
})

test('activate while idle connects nothing and writes nothing; Start then shows that element', async () => {
  const { url, relay: r } = await relay()
  const dir = await deck()
  const s = session(dir, url)
  s.activate(poll)
  await sleep(100)
  assert.equal(r.rooms.size, 0)
  await assert.rejects(fsp.readdir(path.join(dir, 'audience')))
  assert.equal(s.status, 'idle')
  await s.start({ rehearsal: true })
  await until(() => !!s.snapshot().code)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  assert.deepEqual(p.screen().options, ['A', 'B', 'C'])
  await s.close()
  const [name] = await fsp.readdir(path.join(dir, 'audience'))
  assert.equal((await loadFile(path.join(dir, 'audience', name!)))?.room.rehearsal, true)
})

test('a quiz scores within its time, rejects late answers, keeps running when re-activated, and tells phones at the reveal', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(quiz)
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  const fast = await phone(url, s.snapshot().code!)
  const late = await phone(url, s.snapshot().code!)
  await until(() => fast.screen()?.kind === 'wait')
  s.startQuiz('quiz01')
  await until(() => fast.screen()?.kind === 'quiz' && !!s.snapshot().quiz)
  const deadline = fast.screen().deadline
  fast.answer(1)
  await until(() => (s.snapshot().summaries.quiz01 as any)?.answered === 1)
  assert.equal(fast.messages.some(m => m.type === 'to'), false, 'no right/wrong before time is up')

  s.activate({ ...quiz, content: { text: 'Hvornår? (rettet)', images: [] } })
  await sleep(100)
  assert.equal(fast.screen().deadline, deadline, 'the running quiz was not restarted')

  await sleep(2100)
  late.answer(1)
  await until(() => s.snapshot().quiz?.revealed === true, 3000)
  await until(() => fast.messages.some(m => m.type === 'to'))
  assert.deepEqual(late.messages.find(m => m.type === 'state')?.state, { revealed: true, correct: [1] }, 'every phone sees the right answer')
  const feedback = fast.messages.find(m => m.type === 'to').payload
  assert.equal(feedback.correct, true)
  assert.ok(feedback.points > 500 && feedback.points <= 1000)
  await sleep(100)
  assert.equal(late.messages.some(m => m.type === 'to'), false)
  assert.equal((s.snapshot().summaries.quiz01 as any).answered, 1)
  assert.equal(s.snapshot().leaderboard.length, 1)
})

test('a phone away at the reveal, or joining after it, is welcomed with the right answer and its own result', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(quiz)
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  const code = s.snapshot().code!
  const away = await phone(url, code)
  s.startQuiz('quiz01')
  await until(() => away.screen()?.kind === 'quiz')
  away.answer(0)
  await until(() => (s.snapshot().summaries.quiz01 as any)?.answered === 1)
  await away.close()
  await until(() => s.snapshot().quiz?.revealed === true, 4000)

  const back = await phone(url, code, away.pid)
  assert.deepEqual(back.welcome().state, { revealed: true, correct: [1] })
  assert.deepEqual(back.welcome().to, { correct: false, points: 0 })
  const late = await phone(url, code)
  assert.deepEqual(late.welcome().state, { revealed: true, correct: [1] })
  assert.equal(late.welcome().to, undefined)

  // Showing the revealed quiz again (back to its slide) keeps it revealed on phones.
  s.deactivate('quiz01')
  await until(() => late.screen()?.kind === 'wait')
  s.activate(quiz)
  await until(() => late.screen()?.kind === 'quiz')
  await until(() => [...late.messages].reverse().find(m => m.type === 'state')?.state?.revealed === true)
})

test('leaving a running quiz and coming back shows it again with the same deadline', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate({ ...quiz, seconds: 5 })
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  const p = await phone(url, s.snapshot().code!)
  s.startQuiz('quiz01')
  await until(() => p.screen()?.kind === 'quiz')
  const deadline = p.screen().deadline
  s.deactivate('quiz01')
  await until(() => p.screen()?.kind === 'wait')
  s.activate({ ...quiz, seconds: 5 })
  await until(() => p.screen()?.kind === 'quiz')
  assert.equal(p.screen().deadline, deadline)
  p.answer(1)
  await until(() => (s.snapshot().summaries.quiz01 as any)?.answered === 1)
})

test('a dev-server restart mid-quiz carries on the countdown and still reveals', async () => {
  const { url } = await relay()
  const dir = await deck()
  const first = session(dir, url)
  first.activate(quiz)
  await first.start({ rehearsal: false })
  await until(() => !!first.snapshot().code)
  first.startQuiz('quiz01')
  await until(() => !!first.snapshot().quiz)
  await first.close()

  const second = session(dir, url)
  await second.resumeIfLive()
  await until(() => second.status === 'connected')
  second.activate(quiz)
  await until(() => !!second.snapshot().quiz)
  await until(() => second.snapshot().quiz?.revealed === true, 4000)
})
test('Q&A: questions and votes reach phones as state; a hidden one leaves', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(qa)
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'list')
  p.answer({ add: 'Hvad koster det?' })
  p.answer({ add: 'Hvor ligger data?' })
  const lastState = () => [...p.messages].reverse().find(m => m.type === 'state')?.state
  await until(() => lastState()?.items.length === 2)
  s.hide('qaqa01', '1')
  await until(() => lastState()?.items.length === 1)
  assert.equal(lastState().items[0].text, 'Hvor ligger data?')
})

test('an answer for an element that is not on the slide is not counted; reset makes a new round', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(poll)
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  const oldScreen = p.screen().id
  s.deactivate('poll01')
  await until(() => p.screen()?.kind === 'wait')
  p.answer(0, oldScreen)
  await sleep(150)
  assert.equal((s.snapshot().summaries.poll01 as any).total, 0)

  s.activate(poll)
  await until(() => p.screen()?.kind === 'choice')
  p.answer(0)
  await until(() => (s.snapshot().summaries.poll01 as any).total === 1)
  s.reset('poll01')
  await until(() => p.screen()?.id !== oldScreen)
  assert.equal(p.screen().id, 'poll01.1')
  p.answer(1, oldScreen)
  await sleep(150)
  assert.equal((s.snapshot().summaries.poll01 as any).total, 0)
})

test('without config Start reports no-config; with a wrong token it reports error once; stop then resume stays idle', async () => {
  const none = session(await deck(), null)
  await none.start({ rehearsal: false })
  assert.equal(none.status, 'no-config')

  const { url } = await relay()
  const bad = session(await deck(), url, 'wrong')
  await bad.start({ rehearsal: false })
  await until(() => bad.status === 'error')
  assert.equal(bad.snapshot().error, 'unauthorized')

  const dir = await deck()
  const s = session(dir, url)
  await s.start({ rehearsal: false })
  await until(() => !!s.snapshot().code)
  await s.stop()
  assert.equal(s.status, 'idle')
  const again = session(dir, url)
  await again.resumeIfLive()
  await sleep(100)
  assert.equal(again.status, 'idle')
})
