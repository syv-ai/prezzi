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
import { createSession, type Session, type SessionOptions } from './audience-session.ts'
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

function session(deckDir: string, url: string | null, token = TOKEN, extra: Partial<SessionOptions> = {}): Session {
  // Presenter view counts for auto-live at once here; the settle period has its own test.
  const s = createSession({ deckDir, locale: 'da', config: url ? { url, token } : null, debounceMs: 20, presenterSettleMs: 0, ...extra })
  cleanups.push(() => s.close())
  return s
}

/** Opens the room as presenter view would, waits for its code, and goes live. */
async function goLive(s: Session) {
  await s.openRehearsal()
  await until(() => !!s.snapshot().code && s.status === 'connected')
  await s.goLive()
  assert.equal(s.snapshot().phase, 'live')
}

const files = async (dir: string) => (await fsp.readdir(path.join(dir, 'audience'))).filter(n => n.endsWith('.json')).sort()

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
const cloudSpec: ElementSpec = { id: 'cloud1', kind: 'cloud', content: { text: 'Ét ord', images: [] } }

test('start, show a poll, three phones vote: the summary counts and the file matches', async () => {
  const { url } = await relay()
  const dir = await deck()
  const s = session(dir, url)
  s.activate(poll)
  await goLive(s)
  const code = s.snapshot().code!
  const phones = await Promise.all([phone(url, code), phone(url, code), phone(url, code)])
  await until(() => phones.every(p => p.screen()?.kind === 'choice'))
  phones[0]!.answer(0); phones[1]!.answer(2); phones[2]!.answer(2)
  await until(() => (s.snapshot().summaries.poll01 as any)?.total === 3)
  assert.deepEqual(s.snapshot().summaries.poll01, { kind: 'poll', counts: [1, 0, 2], total: 3 })
  await s.close()
  const name = (await files(dir)).find(n => !n.endsWith('-oevelse.json'))
  const file = await loadFile(path.join(dir, 'audience', name!))
  assert.equal(file?.elements.poll01?.answers.length, 3)
  assert.equal(file?.room.rehearsal, false)
})

test('a new session on the same deck resumes the same code and counts votes sent while it was down', async () => {
  const { url } = await relay()
  const dir = await deck()
  const first = session(dir, url)
  first.activate(poll)
  await goLive(first)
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

test('activate while idle connects nothing and writes nothing; Test med telefon then shows that element', async () => {
  const { url, relay: r } = await relay()
  const dir = await deck()
  const s = session(dir, url)
  s.activate(poll)
  await sleep(100)
  assert.equal(r.rooms.size, 0)
  await assert.rejects(fsp.readdir(path.join(dir, 'audience')))
  assert.equal(s.status, 'idle')
  await s.openRehearsal()
  await until(() => !!s.snapshot().code)
  assert.equal(s.snapshot().phase, 'rehearsal')
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  assert.deepEqual(p.screen().options, ['A', 'B', 'C'])
  await s.close()
  const [name] = await files(dir)
  assert.ok(name!.endsWith('-oevelse.json'), name)
  assert.equal((await loadFile(path.join(dir, 'audience', name!)))?.room.rehearsal, true)
})

test('a quiz scores within its time, rejects late answers, keeps running when re-activated, and tells phones at the reveal', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(quiz)
  await goLive(s)
  const fast = await phone(url, s.snapshot().code!)
  const late = await phone(url, s.snapshot().code!)
  await until(() => fast.screen()?.kind === 'wait')
  s.startQuiz('quiz01')
  await until(() => fast.screen()?.kind === 'quiz' && !!s.snapshot().quiz?.endsAt)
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
  await goLive(s)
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

test('previous: leaving a running quiz and coming back shows it again with the same deadline; start-quiz then changes nothing', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate({ ...quiz, seconds: 5 })
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  s.startQuiz('quiz01')
  await until(() => p.screen()?.kind === 'quiz')
  const deadline = p.screen().deadline
  s.deactivate('quiz01')
  await until(() => p.screen()?.kind === 'wait')
  s.activate({ ...quiz, seconds: 5 })
  await until(() => p.screen()?.kind === 'quiz')
  assert.equal(p.screen().deadline, deadline)
  // Previous then next again: the quiz's click step sends start-quiz once more.
  s.startQuiz('quiz01')
  await sleep(150)
  assert.equal(p.screen().deadline, deadline, 'a started quiz is never restarted')
  p.answer(1)
  await until(() => (s.snapshot().summaries.quiz01 as any)?.answered === 1)
})

test('a dev-server restart mid-quiz carries on the countdown and still reveals', async () => {
  const { url } = await relay()
  const dir = await deck()
  const first = session(dir, url)
  first.activate(quiz)
  await goLive(first)
  first.startQuiz('quiz01')
  await until(() => !!first.snapshot().quiz?.endsAt)
  await first.close()

  const second = session(dir, url)
  await second.resumeIfLive()
  await until(() => second.status === 'connected')
  second.activate(quiz)
  await until(() => !!second.snapshot().quiz?.endsAt)
  await until(() => second.snapshot().quiz?.revealed === true, 4000)
})
test('Q&A: questions and votes reach phones as state; a hidden one leaves', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(qa)
  await goLive(s)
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
  await goLive(s)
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
  assert.equal(p.screen().id, 'poll01.2', 'live began at round 1')
  p.answer(1, oldScreen)
  await sleep(150)
  assert.equal((s.snapshot().summaries.poll01 as any).total, 0)
})

test('without config: openRehearsal reports no-config; with a wrong token it reports error once; stop then resume stays idle', async () => {
  const none = session(await deck(), null)
  await none.openRehearsal()
  assert.equal(none.status, 'no-config')
  none.presenterHello('w', false)
  assert.equal(none.status, 'no-config')

  const { url } = await relay()
  const bad = session(await deck(), url, 'wrong')
  await bad.openRehearsal()
  await until(() => bad.status === 'error')
  assert.equal(bad.snapshot().error, 'unauthorized')

  const dir = await deck()
  const s = session(dir, url)
  await goLive(s)
  await s.stop()
  assert.equal(s.snapshot().phase, 'ended')
  assert.equal(s.status, 'idle')
  const again = session(dir, url)
  await again.resumeIfLive()
  await sleep(100)
  assert.equal(again.status, 'idle')
})

test('an unreachable join server says so while it retries', async () => {
  const s = session(await deck(), 'http://127.0.0.1:9')
  await s.openRehearsal()
  await until(() => s.snapshot().error === 'unreachable', 3000)
  assert.equal(s.status, 'connecting')
})

test('the first presenter hello opens a room in Øvelse; editing alone never does', async () => {
  const { url, relay: r } = await relay()
  const dir = await deck()
  const s = session(dir, url)
  s.activate(poll, 2)
  s.deactivate('poll01')
  s.activate(quiz, 5)
  await sleep(100)
  assert.equal(r.rooms.size, 0)
  assert.equal(s.snapshot().phase, null)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code)
  assert.equal(s.snapshot().phase, 'rehearsal')
  const code = s.snapshot().code
  s.presenterHello('w1', false)
  s.presenterHello('w1', false)
  await sleep(100)
  assert.equal(r.rooms.size, 1)
  assert.equal(s.snapshot().code, code)
  await s.close()
  assert.deepEqual((await files(dir)).map(n => n.endsWith('-oevelse.json')), [true])
})

test('a second presenter view adopts the open room', async () => {
  const { url, relay: r } = await relay()
  const s = session(await deck(), url)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code)
  s.presenterHello('w2', false)
  await sleep(100)
  assert.equal(r.rooms.size, 1)
})

test('Gå live keeps the code, phones stay connected, starts with no answers and writes -oevelse beside the live file', async () => {
  const { url } = await relay()
  const dir = await deck()
  const s = session(dir, url)
  s.activate(poll, 2)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code && s.status === 'connected')
  const code = s.snapshot().code!
  const p = await phone(url, code)
  await until(() => p.screen()?.id === 'poll01.0')
  p.answer(1)
  await until(() => (s.snapshot().summaries.poll01 as any)?.total === 1)
  await s.goLive()
  assert.equal(s.snapshot().phase, 'live')
  assert.equal(s.snapshot().code, code)
  assert.equal((s.snapshot().summaries.poll01 as any).total, 0)
  await until(() => p.screen()?.id === 'poll01.1')
  assert.equal(s.snapshot().count, 1, 'the phone is still connected')
  await s.close()
  const names = await files(dir)
  assert.equal(names.length, 2)
  const rehearsalFile = await loadFile(path.join(dir, 'audience', names.find(n => n.endsWith('-oevelse.json'))!))
  const liveFile = await loadFile(path.join(dir, 'audience', names.find(n => !n.endsWith('-oevelse.json'))!))
  assert.equal(rehearsalFile?.elements.poll01?.answers.length, 1)
  assert.notEqual(rehearsalFile?.room.stoppedAt, null)
  assert.equal(liveFile?.room.code, code)
  assert.equal(liveFile?.elements.poll01?.answers.length, 0)
})

test('a phone that voted in rehearsal votes again after Gå live', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(poll, 2)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code && s.status === 'connected')
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  p.answer(0)
  await until(() => (s.snapshot().summaries.poll01 as any)?.total === 1)
  await s.goLive()
  await until(() => p.screen()?.id === 'poll01.1')
  p.answer(2)
  await until(() => (s.snapshot().summaries.poll01 as any)?.total === 1)
  assert.deepEqual((s.snapshot().summaries.poll01 as any).counts, [0, 0, 1])
})

test('auto-live when an audience element becomes shown while presenter view is open; not when opened on it; not after 15 s without a hello', async () => {
  const { url } = await relay()
  let offset = 0
  const now = () => Date.now() + offset
  const s = session(await deck(), url, TOKEN, { now })
  // Presenter view opened on the poll's slide: the poll was shown first.
  s.activate(poll, 2)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code && s.status === 'connected')
  s.activate(poll, 2)
  s.activate({ ...poll, content: { text: 'Hvad? (rettet)', images: [] } }, 2)
  await sleep(50)
  assert.equal(s.snapshot().phase, 'rehearsal')
  // Next slide: a different element.
  s.deactivate('poll01')
  s.activate(qa, 4)
  assert.equal(s.snapshot().phase, 'live')
  assert.equal(s.snapshot().autoLive?.slide, 4)
  assert.ok(s.snapshot().autoLive!.until > now())

  const t = session(await deck(), url, TOKEN, { now })
  t.presenterHello('w2', false)
  await until(() => !!t.snapshot().code && t.status === 'connected')
  offset += 16_000
  t.activate(poll, 2)
  await sleep(50)
  assert.equal(t.snapshot().phase, 'rehearsal', 'presenter view has not said hello for 16 s')
  t.presenterHello('w2', false)
  t.deactivate('poll01')
  t.activate(quiz, 5)
  assert.equal(t.snapshot().phase, 'live')
})

test('Tilbage til øvelse within 60 s moves answers back and does not re-trigger on the same element', async () => {
  const { url } = await relay()
  const dir = await deck()
  const s = session(dir, url, TOKEN, { undoMs: 300 })
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code && s.status === 'connected')
  const p = await phone(url, s.snapshot().code!)
  s.activate(poll, 2)
  assert.equal(s.snapshot().phase, 'live')
  await until(() => p.screen()?.kind === 'choice')
  p.answer(1)
  await until(() => (s.snapshot().summaries.poll01 as any)?.total === 1)
  await s.backToRehearsal()
  assert.equal(s.snapshot().phase, 'rehearsal')
  assert.equal(s.snapshot().autoLive, undefined)
  assert.equal((s.snapshot().summaries.poll01 as any).total, 1, 'the live answer is in the rehearsal now')
  // Another window showing another element, then the poll's window reporting again.
  s.activate({ ...poll, content: { text: 'Hvad? (rettet)', images: [] } }, 2)
  s.activate(cloudSpec, 3)
  assert.equal(s.snapshot().phase, 'live', 'a different element')
  await s.backToRehearsal()
  s.activate(poll, 2)
  assert.equal(s.snapshot().phase, 'rehearsal', 'the poll, never left, stays in Øvelse')
  await sleep(100)
  assert.deepEqual((await files(dir)).map(n => n.endsWith('-oevelse.json')), [true])

  // Shown again after leaving it: auto-live again, and too late to undo after the window.
  s.deactivate('poll01')
  s.activate(poll, 2)
  assert.equal(s.snapshot().phase, 'live')
  await sleep(400)
  assert.equal(s.snapshot().autoLive, undefined)
  await s.backToRehearsal()
  assert.equal(s.snapshot().phase, 'live')
})

test('Afslut nu: repeat hellos from the same window do not reopen; a new window opens a new code', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code)
  const code = s.snapshot().code
  await s.stop()
  assert.equal(s.snapshot().phase, 'ended')
  s.presenterHello('w1', false)
  await sleep(150)
  assert.equal(s.status, 'idle')
  assert.equal(s.snapshot().code, undefined)
  s.presenterHello('w2', false)
  await until(() => !!s.snapshot().code)
  assert.notEqual(s.snapshot().code, code)
  assert.equal(s.snapshot().phase, 'rehearsal')
})

test('Gå live while a quiz start is unconfirmed, then start again: one clock', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(quiz, 5)
  s.presenterHello('w1', false)
  await until(() => !!s.snapshot().code && s.status === 'connected')
  const p = await phone(url, s.snapshot().code!)
  s.startQuiz('quiz01')
  await s.goLive()
  await sleep(150)
  assert.equal(s.snapshot().quiz?.endsAt, undefined, 'the rehearsal start does not open the live quiz')
  s.startQuiz('quiz01')
  await until(() => !!s.snapshot().quiz?.endsAt)
  const endsAt = s.snapshot().quiz!.endsAt
  s.startQuiz('quiz01')
  await sleep(150)
  assert.equal(s.snapshot().quiz!.endsAt, endsAt)
  const deadlines = new Set(p.messages.filter(m => m.type === 'screen' && m.screen.id === 'quiz01.1' && m.screen.kind === 'quiz').map(m => m.screen.deadline))
  assert.equal(deadlines.size, 1)
})

const longQuiz: ElementSpec = { ...quiz, seconds: 20 }
const revealed = (s: Session) => s.snapshot().quiz?.revealed === true

test('a quiz shows phones a ready screen with its options and no clock until started', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(longQuiz, 5)
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.id === 'quiz01.1')
  assert.equal(p.screen().kind, 'wait')
  assert.deepEqual(p.screen().options, ['2021', '2022'])
  assert.equal(p.screen().content.text, 'Hvornår?')
  assert.equal(p.screen().deadline, undefined)
  assert.equal(p.screen().seconds, undefined)
  assert.deepEqual(s.snapshot().quiz, { id: 'quiz01', revealed: false, allAnswered: false })
  s.startQuiz('quiz01')
  await until(() => p.screen()?.kind === 'quiz')
  assert.equal(p.screen().id, 'quiz01.1')
  assert.ok(p.screen().deadline)
  await until(() => !!s.snapshot().quiz?.endsAt)
})

test('start-quiz twice, or after the start, keeps one clock', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(longQuiz, 5)
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  s.startQuiz('quiz01')
  s.startQuiz('quiz01')
  await until(() => !!s.snapshot().quiz?.endsAt)
  const endsAt = s.snapshot().quiz!.endsAt
  s.startQuiz('quiz01')
  await sleep(150)
  assert.equal(s.snapshot().quiz!.endsAt, endsAt)
  const started = p.messages.filter(m => m.type === 'screen' && m.screen.kind === 'quiz')
  assert.equal(new Set(started.map(m => m.screen.deadline)).size, 1)
})

test('every connected phone answered: reveal at once; a disconnected phone does not hold it up; one silent connected phone does', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(longQuiz, 5)
  await goLive(s)
  const code = s.snapshot().code!
  const [a, b, c] = await Promise.all([phone(url, code), phone(url, code), phone(url, code)])
  await until(() => s.snapshot().count === 3)
  s.startQuiz('quiz01')
  await until(() => [a, b, c].every(p => p!.screen()?.kind === 'quiz'))
  a!.answer(1)
  b!.answer(0)
  await until(() => (s.snapshot().summaries.quiz01 as any)?.answered === 2)
  await sleep(200)
  assert.equal(revealed(s), false, 'c is connected and has not answered')
  assert.equal(s.snapshot().quiz?.allAnswered, false)
  await c!.close()
  await until(() => revealed(s), 2000)
  assert.equal(s.snapshot().quiz?.allAnswered, true)
  await until(() => a!.messages.some(m => m.type === 'to'))
})

test('after a restart the first answer does not reveal while count exceeds the known phones', async () => {
  const { url } = await relay()
  const dir = await deck()
  const first = session(dir, url)
  first.activate(longQuiz, 5)
  await goLive(first)
  const code = first.snapshot().code!
  const a = await phone(url, code)
  await phone(url, code)
  first.startQuiz('quiz01')
  await until(() => a.screen()?.kind === 'quiz')
  await first.close()

  const second = session(dir, url)
  await second.resumeIfLive()
  await until(() => second.status === 'connected')
  second.activate(longQuiz, 5)
  await until(() => second.snapshot().count === 2)
  a.answer(1)
  await until(() => (second.snapshot().summaries.quiz01 as any)?.answered === 1)
  await sleep(200)
  assert.equal(revealed(second), false)
})

test('a phone that answered, left and reconnected without joined re-sends its answer and counts again: early reveal fires', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(longQuiz, 5)
  await goLive(s)
  const code = s.snapshot().code!
  const a = await phone(url, code)
  const b = await phone(url, code)
  await until(() => s.snapshot().count === 2)
  s.startQuiz('quiz01')
  await until(() => a.screen()?.kind === 'quiz' && b.screen()?.kind === 'quiz')
  a.answer(1)
  await until(() => (s.snapshot().summaries.quiz01 as any)?.answered === 1)
  await a.close()
  await until(() => s.snapshot().count === 1)
  const back = await phone(url, code, a.pid)
  await until(() => s.snapshot().count === 2)
  back.answer(1, 'quiz01.1')
  await sleep(150)
  assert.equal(revealed(s), false, 'b has not answered')
  b.answer(0)
  await until(() => revealed(s), 2000)
})

test('presenter view opened on an audience slide stays in Øvelse even when the slide reports after the room connected', async () => {
  const { url } = await relay()
  let offset = 0
  const s = session(await deck(), url, TOKEN, { now: () => Date.now() + offset, presenterSettleMs: 3000 })
  s.presenterHello('w1', false)
  await until(() => s.status === 'connected')
  s.activate(qa, 4)
  assert.equal(s.snapshot().phase, 'rehearsal')
  offset += 3000
  s.presenterHello('w1', false)
  s.deactivate('qaqa01')
  s.activate(quiz, 5)
  assert.equal(s.snapshot().phase, 'live', 'after the settle period, the next element goes live')
})

test('presenter view reloaded on an audience slide: the old window said goodbye, so the new one stays in Øvelse', async () => {
  const { url } = await relay()
  let offset = 0
  const s = session(await deck(), url, TOKEN, { now: () => Date.now() + offset, presenterSettleMs: 3000 })
  s.presenterHello('old', false)
  await until(() => s.status === 'connected')
  offset += 10_000
  s.presenterGone('old')
  s.presenterHello('new', false)
  s.activate(poll, 2)
  assert.equal(s.snapshot().phase, 'rehearsal')
  s.presenterHello('old', false)
  assert.equal(s.snapshot().phase, 'rehearsal')
})

test('end slide: phones get thanks; going back cancels the close and restores the screen; 30 min later the room closes', async () => {
  const { url } = await relay()
  const s = session(await deck(), url, TOKEN, { endCloseMs: 300 })
  s.activate(poll, 2)
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  s.deactivate('poll01')
  s.presenterHello('w1', true)
  await until(() => p.screen()?.kind === 'thanks')
  s.presenterHello('w1', true)
  s.presenterHello('w1', false)
  s.activate(poll, 2)
  await until(() => p.screen()?.kind === 'choice')
  await sleep(450)
  assert.equal(s.status, 'connected', 'going back cancelled the close')
  s.presenterHello('w1', true)
  await until(() => p.screen()?.kind === 'thanks')
  await until(() => s.snapshot().phase === 'ended', 2000)
  assert.equal(s.status, 'idle')
  await until(() => p.messages.some(m => m.type === 'room-closed'))
})

test('audience slide then end slide: thanks survives the deactivate grace', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(poll, 7)
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  s.presenterHello('w1', true)
  await until(() => p.screen()?.kind === 'thanks')
  s.deactivate('poll01')
  await sleep(150)
  assert.equal(p.screen()?.kind, 'thanks')
})

test('after a restart, a phone re-sending its saved quiz answer completes "everyone answered"', async () => {
  const { url } = await relay()
  const dir = await deck()
  const first = session(dir, url)
  first.activate(longQuiz, 5)
  await goLive(first)
  const code = first.snapshot().code!
  const a = await phone(url, code)
  const b = await phone(url, code)
  first.startQuiz('quiz01')
  await until(() => a.screen()?.kind === 'quiz' && b.screen()?.kind === 'quiz')
  a.answer(1)
  await until(() => (first.snapshot().summaries.quiz01 as any)?.answered === 1)
  await first.close()

  const second = session(dir, url)
  await second.resumeIfLive()
  await until(() => second.status === 'connected')
  second.activate(longQuiz, 5)
  await until(() => second.snapshot().count === 2)
  b.answer(0, 'quiz01.1')
  await until(() => (second.snapshot().summaries.quiz01 as any)?.answered === 2)
  await sleep(150)
  assert.equal(revealed(second), false, 'a is not known to be connected yet')
  // a reconnects and re-sends the answer already saved: a duplicate, but it shows a is here.
  a.answer(1, 'quiz01.1')
  await until(() => revealed(second), 2000)
})

test('any presenter view at the end keeps thanks and the close timer despite other views\' heartbeats', async () => {
  const { url } = await relay()
  const s = session(await deck(), url, TOKEN, { endCloseMs: 300 })
  s.activate(poll, 2)
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  s.presenterHello('w1', false)
  s.presenterHello('w2', false)
  // w1 reaches the end; w2 remains on the poll and continues sending heartbeats.
  s.presenterHello('w1', true)
  await until(() => p.screen()?.kind === 'thanks')
  for (let i = 0; i < 5; i++) {
    s.presenterHello('w2', false)
    await sleep(100)
  }
  assert.equal(p.screen()?.kind, 'thanks', 'a non-end presenter heartbeat cannot cancel the end state')
  await until(() => s.snapshot().phase === 'ended', 2000)
})

test('a non-end presenter saying goodbye does not change another view\'s end state', async () => {
  const { url } = await relay()
  const s = session(await deck(), url)
  s.activate(poll, 2)
  await goLive(s)
  const p = await phone(url, s.snapshot().code!)
  await until(() => p.screen()?.kind === 'choice')
  s.presenterHello('w1', true)
  s.presenterHello('w2', false)
  await until(() => p.screen()?.kind === 'thanks')
  s.presenterGone('w2')
  assert.equal(p.screen()?.kind, 'thanks')
})

test('Afslut nu on the end slide, then a new presenter view there: the new room closes after the delay', async () => {
  const { url } = await relay()
  const s = session(await deck(), url, TOKEN, { endCloseMs: 400 })
  s.presenterHello('w1', true)
  await until(() => !!s.snapshot().code)
  const code = s.snapshot().code
  await s.stop()
  s.presenterGone('w1')
  s.presenterHello('w2', true)
  await until(() => !!s.snapshot().code && s.snapshot().code !== code)
  await until(() => s.snapshot().phase === 'ended', 2000)
  assert.equal(s.status, 'idle')
})
