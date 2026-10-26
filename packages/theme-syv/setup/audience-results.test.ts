import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  acceptAnswer, emptyResults, hasAnswers, hideItem, leaderboard, normaliseWord, openQuiz, qaState, quizPoints,
  resetElement, summarize, upsertElement, type ElementSpec, type ResultsFile,
} from './audience-results.ts'

const room = { code: 'ABCDE', secret: 's', joinUrl: 'https://join.test/ABCDE', openedAt: 0, rehearsal: false, locale: 'da' as const }
const content = (text = 'Hvad?') => ({ text, images: ['data:image/png;base64,AAAA'] })
function file(...specs: ElementSpec[]): ResultsFile {
  const f = emptyResults(room)
  for (const spec of specs) upsertElement(f, spec)
  return f
}
const answer = (f: ResultsFile, id: string, pid: string, value: unknown, at = 1000, name = `name-${pid}`) => acceptAnswer(f, id, { pid, name, value, at })

const poll: ElementSpec = { id: 'p', kind: 'poll', content: content(), options: ['A', 'B', 'C'] }

test('poll: the first vote is final; a second is rejected, as is out-of-range', () => {
  const f = file(poll)
  assert.equal(answer(f, 'p', 'x', 2).accepted, true)
  assert.equal(answer(f, 'p', 'x', 0).accepted, false)
  assert.equal(answer(f, 'p', 'x', 2).accepted, false, 'a phone re-sending its vote after a reconnect')
  answer(f, 'p', 'y', 2)
  assert.equal(answer(f, 'p', 'z', 3).accepted, false)
  assert.equal(answer(f, 'p', 'z', 1.5).accepted, false)
  assert.deepEqual(summarize(f, 'p'), { kind: 'poll', counts: [0, 0, 2], total: 2 })
})

test('poll with multi takes a set of indices', () => {
  const f = file({ ...poll, multi: true })
  assert.equal(answer(f, 'p', 'x', [0, 2]).accepted, true)
  assert.equal(answer(f, 'p', 'x', [1]).accepted, false)
  assert.equal(answer(f, 'p', 'y', [1, 1]).accepted, false)
  assert.equal(answer(f, 'p', 'y', []).accepted, false)
  assert.deepEqual((summarize(f, 'p') as any).counts, [1, 0, 1])
})

test('poll: fixing an option typo keeps the votes by position; images are not stored', () => {
  const f = file(poll)
  answer(f, 'p', 'x', 1)
  upsertElement(f, { ...poll, options: ['A', 'Bee', 'C'] })
  assert.deepEqual((summarize(f, 'p') as any).counts, [0, 1, 0])
  assert.deepEqual(f.elements.p!.spec.options, ['A', 'Bee', 'C'])
  assert.deepEqual(f.elements.p!.spec.content.images, [])
})

test('cloud: words are normalised and merged; 3 different ones per person, 30 characters each', () => {
  assert.equal(normaliseWord('  Chat  GPT '), 'chat gpt')
  const f = file({ id: 'c', kind: 'cloud', content: content() })
  for (const word of ['Chat GPT', 'Copilot', 'Claude']) assert.equal(answer(f, 'c', 'x', word).accepted, true)
  assert.equal(answer(f, 'c', 'x', 'fjerde').accepted, false)
  assert.equal(answer(f, 'c', 'y', 'chat  gpt').accepted, true)
  assert.equal(answer(f, 'c', 'y', 'CHAT GPT').accepted, false, 'the same word twice, or re-sent after a reconnect')
  assert.equal(answer(f, 'c', 'y', 'x'.repeat(31)).accepted, false)
  assert.equal(answer(f, 'c', 'y', '   ').accepted, false)
  assert.deepEqual(summarize(f, 'c'), { kind: 'cloud', words: [{ word: 'chat gpt', count: 2 }, { word: 'claude', count: 1 }, { word: 'copilot', count: 1 }] })
})

test('qa: questions get ids, one vote per person that can be undone, hidden ones leave', () => {
  const f = file({ id: 'q', kind: 'qa', content: content() })
  answer(f, 'q', 'x', { add: 'Hvad koster det?' }, 1)
  answer(f, 'q', 'y', { add: 'Hvor ligger data?' }, 2)
  assert.equal(answer(f, 'q', 'y', { add: 'x'.repeat(201) }).accepted, false)
  answer(f, 'q', 'x', { vote: '2', on: true })
  answer(f, 'q', 'x', { vote: '2', on: true })
  answer(f, 'q', 'z', { vote: '2', on: true })
  answer(f, 'q', 'z', { vote: '1', on: true })
  answer(f, 'q', 'z', { vote: '1', on: false })
  assert.deepEqual(qaState(f, 'q'), { items: [{ id: '2', text: 'Hvor ligger data?', votes: 2 }, { id: '1', text: 'Hvad koster det?', votes: 0 }] })
  hideItem(f, 'q', '2')
  assert.deepEqual(qaState(f, 'q').items.map(i => i.id), ['1'])
  assert.deepEqual((summarize(f, 'q') as any).items.map((i: any) => i.id), ['1'])
  assert.equal(answer(f, 'q', 'x', { vote: '9', on: true }).accepted, false)
})

test('quiz: points fall from 1000 to 500 over the time; wrong, late and repeat answers score nothing', () => {
  assert.equal(quizPoints(0, 20), 1000)
  assert.equal(quizPoints(10_000, 20), 750)
  assert.equal(quizPoints(20_000, 20), 500)
  const f = file({ id: 'z', kind: 'quiz', content: content(), options: ['A', 'B'], correct: [1], seconds: 20 })
  assert.equal(answer(f, 'z', 'x', 1, 50).accepted, false, 'not open yet')
  openQuiz(f, 'z', { openedAt: 100, deadline: 20_100 })
  assert.deepEqual(answer(f, 'z', 'a', 1, 100), { accepted: true, feedback: { correct: true, points: 1000 } })
  assert.deepEqual(answer(f, 'z', 'b', 1, 10_100), { accepted: true, feedback: { correct: true, points: 750 } })
  assert.deepEqual(answer(f, 'z', 'c', 1, 20_100), { accepted: true, feedback: { correct: true, points: 500 } })
  assert.deepEqual(answer(f, 'z', 'd', 0, 5_000), { accepted: true, feedback: { correct: false, points: 0 } })
  assert.equal(answer(f, 'z', 'e', 1, 20_101).accepted, false, 'late')
  assert.equal(answer(f, 'z', 'a', 0, 200).accepted, false, 'second answer')
  assert.deepEqual(summarize(f, 'z'), { kind: 'quiz', counts: [1, 3], correct: [1], answered: 4, revealed: false })
})

test('leaderboard sums quiz points across questions with the latest name, and leaves out 0 points', () => {
  const f = file(
    { id: 'z1', kind: 'quiz', content: content(), options: ['A', 'B'], correct: [0], seconds: 10 },
    { id: 'z2', kind: 'quiz', content: content(), options: ['A', 'B'], correct: [1], seconds: 10 },
  )
  openQuiz(f, 'z1', { openedAt: 0, deadline: 10_000 })
  openQuiz(f, 'z2', { openedAt: 0, deadline: 10_000 })
  answer(f, 'z1', 'x', 0, 0, 'odder')
  answer(f, 'z2', 'x', 1, 0, 'Lone')
  answer(f, 'z1', 'y', 0, 10_000, 'ræv')
  answer(f, 'z1', 'w', 1, 0, 'ugle')
  assert.deepEqual(leaderboard(f), [{ name: 'Lone', points: 2000 }, { name: 'ræv', points: 500 }])
})

test('reset empties answers, questions and hidden items', () => {
  const f = file({ id: 'q', kind: 'qa', content: content() })
  answer(f, 'q', 'x', { add: 'Hej?' })
  hideItem(f, 'q', '1')
  assert.equal(hasAnswers(f), true)
  resetElement(f, 'q')
  assert.equal(f.elements.q!.round, 1)
  assert.deepEqual([f.elements.q!.answers, f.elements.q!.items, f.elements.q!.hidden], [[], [], []])
  assert.equal(hasAnswers(f), false)
})

test('an answer for an element the file does not know is rejected', () => {
  assert.equal(answer(file(), 'nope', 'x', 0).accepted, false)
})
