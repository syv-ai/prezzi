import type { ListState, QuizFeedback } from '@syv/join/protocol'

/**
 * The results of an audience session and every rule for reading answers: what
 * counts as a valid answer per format, how words are merged, how Q&A votes and
 * quiz points work, and what a slide is shown. Pure: no I/O, so the live
 * session and an export read results the same way.
 */

export type AudienceKind = 'poll' | 'cloud' | 'qa' | 'quiz'

/** What a slide says about one element: its question, options and settings. */
export interface ElementSpec {
  id: string
  kind: AudienceKind
  content: { text: string; images: string[] }
  options?: string[]
  multi?: boolean
  /** quiz: indices of the correct options. */
  correct?: number[]
  /** quiz: seconds to answer. */
  seconds?: number
}

export const TEXT_LIMITS = { cloudEntries: 3, cloudLength: 30, qaLength: 200 } as const
export const QUIZ_SECONDS = 20

export interface Answer { pid: string; value: unknown; at: number; points?: number }
export interface QaItem { id: string; text: string; pid: string; at: number; votes: string[] }

export interface ElementResults {
  /** The spec as last shown; images are left out (the slide has them). Options are a snapshot, so a typo fix keeps votes by position. */
  spec: ElementSpec
  answers: Answer[]
  items: QaItem[]
  hidden: string[]
  /** quiz: relay times the answers opened and close. */
  window?: { openedAt: number; deadline: number }
  revealed?: boolean
  /** Counts resets, so phones see a reset question as a new one (the session puts it in the screen id). */
  round?: number
  /** Shown or answered in this file: going back to rehearsal replaces only these elements. */
  touched?: true
}

export interface RoomRecord {
  code: string
  secret: string
  joinUrl: string
  /** ms since epoch. */
  openedAt: number
  stoppedAt: number | null
  rehearsal: boolean
  locale: 'da' | 'en'
  /** The element phones are answering; answers for any other are not counted. */
  activeId: string | null
}

export interface ResultsFile {
  version: 1
  room: RoomRecord
  participants: Record<string, { name: string; joinedAt: number }>
  elements: Record<string, ElementResults>
}

export type Summary =
  | { kind: 'poll'; counts: number[]; total: number }
  | { kind: 'cloud'; words: { word: string; count: number }[] }
  | { kind: 'qa'; items: { id: string; text: string; votes: number }[] }
  | { kind: 'quiz'; counts: number[]; correct: number[]; answered: number; revealed: boolean }

export function emptyResults(room: Omit<RoomRecord, 'stoppedAt' | 'activeId'>): ResultsFile {
  return { version: 1, room: { ...room, stoppedAt: null, activeId: null }, participants: {}, elements: {} }
}

/** Records the element as the slide shows it now, keeping its answers. */
export function upsertElement(file: ResultsFile, spec: ElementSpec): void {
  const stored: ElementSpec = { ...spec, content: { text: spec.content.text, images: [] } }
  const existing = file.elements[spec.id]
  if (existing) existing.spec = stored
  else file.elements[spec.id] = { spec: stored, answers: [], items: [], hidden: [] }
  file.elements[spec.id]!.touched = true
}

/**
 * The live session's file at Gå live: the same room and code, the participants, and every
 * element with no answers in a new round, so phones that answered in rehearsal answer again.
 */
export function liveFrom(rehearsal: ResultsFile, openedAt: number): ResultsFile {
  const elements: Record<string, ElementResults> = {}
  for (const [id, element] of Object.entries(rehearsal.elements))
    elements[id] = { spec: structuredClone(element.spec), answers: [], items: [], hidden: [], round: (element.round ?? 0) + 1 }
  return {
    version: 1,
    room: { ...rehearsal.room, rehearsal: false, openedAt, stoppedAt: null },
    participants: structuredClone(rehearsal.participants),
    elements,
  }
}

/**
 * Tilbage til øvelse: what happened live goes back into the rehearsal, which is open again.
 * Elements shown or answered live replace their rehearsal versions (an older round); the rest
 * keep their rehearsal answers.
 */
export function mergeBack(rehearsal: ResultsFile, live: ResultsFile): void {
  for (const [id, element] of Object.entries(live.elements))
    if (element.touched) rehearsal.elements[id] = structuredClone(element)
  for (const [pid, participant] of Object.entries(live.participants)) {
    const known = rehearsal.participants[pid]
    if (known) known.name = participant.name
    else rehearsal.participants[pid] = { ...participant }
  }
  rehearsal.room.stoppedAt = null
  rehearsal.room.activeId = live.room.activeId
}

/**
 * A quiz can reveal early when every connected phone has answered. `connected` must cover the
 * relay's `count`: after a restart the session doesn't know every phone yet.
 */
export function everyoneAnswered(connected: ReadonlySet<string>, answered: ReadonlySet<string>, count: number): boolean {
  if (connected.size === 0 || connected.size < count) return false
  for (const pid of connected) if (!answered.has(pid)) return false
  return true
}

export function recordParticipant(file: ResultsFile, pid: string, name: string, at: number): void {
  const known = file.participants[pid]
  if (known) known.name = name
  else file.participants[pid] = { name, joinedAt: at }
}

export const normaliseWord = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase()

const isIndex = (value: unknown, options: number): value is number => Number.isInteger(value) && (value as number) >= 0 && (value as number) < options

/** Quiz points for an answer `elapsed` ms into a question of `seconds`: 1000 at once, 500 at the bell. */
export function quizPoints(elapsed: number, seconds: number): number {
  return Math.round(1000 * (1 - Math.min(Math.max(elapsed, 0), seconds * 1000) / (2 * seconds * 1000)))
}

/** Applies one answer from a phone. Rejects anything the element's rules don't allow. */
export function acceptAnswer(file: ResultsFile, id: string, answer: { pid: string; name: string; value: unknown; at: number }): { accepted: boolean; feedback?: QuizFeedback } {
  const element = file.elements[id]
  if (!element) return { accepted: false }
  const result = applyAnswer(file, element, answer)
  if (result.accepted) element.touched = true
  return result
}

function applyAnswer(file: ResultsFile, element: ElementResults, answer: { pid: string; name: string; value: unknown; at: number }): { accepted: boolean; feedback?: QuizFeedback } {
  recordParticipant(file, answer.pid, answer.name, answer.at)
  const { spec } = element
  const options = spec.options?.length ?? 0
  const { pid, value, at } = answer
  // Phones re-send their answers when they reconnect, so a repeat must change nothing.
  const mine = element.answers.filter(a => a.pid === pid)
  switch (spec.kind) {
    case 'poll': {
      // A vote is final once sent: the phone locks it, and a crafted second one doesn't count.
      const valid = spec.multi
        ? Array.isArray(value) && value.length > 0 && value.every(v => isIndex(v, options)) && new Set(value).size === value.length
        : isIndex(value, options)
      if (!valid || mine.length) return { accepted: false }
      element.answers.push({ pid, value, at })
      return { accepted: true }
    }
    case 'cloud': {
      if (typeof value !== 'string' || !value.trim() || value.trim().length > TEXT_LIMITS.cloudLength) return { accepted: false }
      if (mine.length >= TEXT_LIMITS.cloudEntries || mine.some(a => normaliseWord(String(a.value)) === normaliseWord(value))) return { accepted: false }
      element.answers.push({ pid, value: value.trim(), at })
      return { accepted: true }
    }
    case 'qa': {
      const v = value as { add?: unknown; vote?: unknown; on?: unknown } | null
      if (v && typeof v.add === 'string') {
        const text = v.add.trim()
        if (!text || text.length > TEXT_LIMITS.qaLength) return { accepted: false }
        element.items.push({ id: String(element.items.length + 1), text, pid, at, votes: [] })
        return { accepted: true }
      }
      if (v && typeof v.vote === 'string' && typeof v.on === 'boolean') {
        const item = element.items.find(i => i.id === v.vote)
        if (!item) return { accepted: false }
        item.votes = item.votes.filter(p => p !== pid)
        if (v.on) item.votes.push(pid)
        return { accepted: true }
      }
      return { accepted: false }
    }
    case 'quiz': {
      const window = element.window
      if (!window || element.revealed || at < window.openedAt || at > window.deadline || !isIndex(value, options)) return { accepted: false }
      if (mine.length) return { accepted: false }
      const correct = (spec.correct ?? []).includes(value)
      const points = correct ? quizPoints(at - window.openedAt, spec.seconds ?? QUIZ_SECONDS) : 0
      element.answers.push({ pid, value, at, points })
      return { accepted: true, feedback: { correct, points } }
    }
  }
}

export function openQuiz(file: ResultsFile, id: string, window: { openedAt: number; deadline: number }): void {
  const element = file.elements[id]
  if (!element) return
  element.window = window
  element.revealed = false
}

export function revealQuiz(file: ResultsFile, id: string): void {
  const element = file.elements[id]
  if (element) element.revealed = true
}

export function resetElement(file: ResultsFile, id: string): void {
  const element = file.elements[id]
  if (!element) return
  element.answers = []
  element.items = []
  element.hidden = []
  delete element.window
  delete element.revealed
  element.round = (element.round ?? 0) + 1
}

/** Hides a Q&A question from the slide and the phones. */
export function hideItem(file: ResultsFile, id: string, itemId: string): void {
  const element = file.elements[id]
  if (element && !element.hidden.includes(itemId)) element.hidden.push(itemId)
}

function visibleItems(element: ElementResults) {
  return element.items
    .filter(item => !element.hidden.includes(item.id))
    .map(item => ({ id: item.id, text: item.text, votes: item.votes.length, at: item.at }))
    .sort((a, b) => b.votes - a.votes || a.at - b.at)
    .map(({ id, text, votes }) => ({ id, text, votes }))
}

export function qaState(file: ResultsFile, id: string): ListState {
  const element = file.elements[id]
  return { items: element ? visibleItems(element) : [] }
}

/** What a slide draws for an element. */
export function summarize(file: ResultsFile, id: string): Summary | null {
  const element = file.elements[id]
  if (!element) return null
  const { spec, answers } = element
  const counts = () => {
    const tally = Array.from({ length: spec.options?.length ?? 0 }, () => 0)
    for (const answer of answers) for (const index of Array.isArray(answer.value) ? answer.value : [answer.value])
      if (isIndex(index, tally.length)) tally[index]!++
    return tally
  }
  switch (spec.kind) {
    case 'poll':
      return { kind: 'poll', counts: counts(), total: answers.length }
    case 'cloud': {
      const words = new Map<string, number>()
      for (const answer of answers) {
        const word = normaliseWord(String(answer.value))
        if (word) words.set(word, (words.get(word) ?? 0) + 1)
      }
      return { kind: 'cloud', words: [...words].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count || a.word.localeCompare(b.word)) }
    }
    case 'qa':
      return { kind: 'qa', items: visibleItems(element) }
    case 'quiz':
      return { kind: 'quiz', counts: counts(), correct: spec.correct ?? [], answered: answers.length, revealed: !!element.revealed }
  }
}

/** Quiz points summed over the session, best first, with each participant's latest name. Nobody with 0 points. */
export function leaderboard(file: ResultsFile, top = 10): { name: string; points: number }[] {
  const totals = new Map<string, number>()
  for (const element of Object.values(file.elements)) {
    if (element.spec.kind !== 'quiz') continue
    for (const answer of element.answers) totals.set(answer.pid, (totals.get(answer.pid) ?? 0) + (answer.points ?? 0))
  }
  return [...totals]
    .filter(([, points]) => points > 0)
    .map(([pid, points]) => ({ name: file.participants[pid]?.name ?? '?', points }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name))
    .slice(0, top)
}

export function hasAnswers(file: ResultsFile): boolean {
  return Object.values(file.elements).some(element => element.answers.length > 0 || element.items.length > 0)
}
