import { connectHost, type HostClient, type HostEvent } from '@syv/join'
import type { QuizFeedback, QuizState, Screen } from '@syv/join/protocol'
import type { AudienceSnapshot, AudienceStatus } from './audience-events.ts'
import {
  acceptAnswer, hideItem, leaderboard, openQuiz, qaState, recordParticipant, resetElement, revealQuiz, summarize,
  TEXT_LIMITS, upsertElement, QUIZ_SECONDS, type ElementSpec, type ResultsFile, type Summary,
} from './audience-results.ts'
import { createStore, findResumable } from './audience-store.ts'

/**
 * One deck's audience session in the dev server: the relay connection, the
 * results file, and which question phones are answering. Nothing connects until
 * `start` (or `resumeIfLive` finds a room that was running); until then the
 * session only remembers which element is on the shown slide.
 *
 * A screen's id is `<audience-id>.<round>`: the round goes up when an element is
 * reset, so phones treat it as a new question and earlier answers stop counting.
 */

export interface SessionOptions {
  deckDir: string
  locale: 'da' | 'en'
  /** The join server; null when this machine has none configured. */
  config: { url: string; token: string } | null
  connect?: typeof connectHost
  now?: () => number
  debounceMs?: number
}

export interface Session {
  readonly status: AudienceStatus
  resumeIfLive(): Promise<void>
  start(options: { rehearsal: boolean }): Promise<void>
  stop(): Promise<void>
  activate(spec: ElementSpec): void
  deactivate(id: string): void
  startQuiz(id: string): void
  reset(id: string): void
  hide(id: string, itemId: string): void
  snapshot(): AudienceSnapshot
  onChange(listener: () => void): () => void
  /** Saves and disconnects, leaving the room open to resume (dev server shutting down). */
  close(): Promise<void>
  /** Saves at once, synchronously (the process is exiting). */
  flushSync(): void
}

const screenId = (file: ResultsFile, id: string) => `${id}.${file.elements[id]?.round ?? 0}`
const elementOf = (screen: string) => screen.slice(0, screen.lastIndexOf('.'))

export function createSession(options: SessionOptions): Session {
  const now = options.now ?? Date.now
  const connect = options.connect ?? connectHost
  const store = createStore(options.deckDir, { debounceMs: options.debounceMs })
  const listeners = new Set<() => void>()
  let status: AudienceStatus = options.config ? 'idle' : 'no-config'
  let error: string | undefined
  let client: HostClient | null = null
  let rehearsal = false
  let room: { code: string; joinUrl: string } | null = null
  let count = 0
  /** The element on the shown slide, kept even while idle so Start can show it at once. */
  let active: ElementSpec | null = null
  /** A quiz whose screen was sent and whose window opens when the relay confirms it. */
  let startingQuiz: string | null = null
  let revealTimer: ReturnType<typeof setTimeout> | undefined
  /** Relay clock minus ours, from the last screen-set; 0 until known (relay and laptop keep NTP time). */
  let skew = 0
  /** False once another host took the room: this one must stop writing its file. */
  let owner = true
  /** Events from a client this session has let go of are ignored. */
  let generation = 0

  const file = () => (owner ? store.current : null)
  const changed = () => {
    if (file()) store.touch()
    for (const listener of listeners) {
      try { listener() } catch (e) { console.error('[audience]', e) }
    }
  }
  const send = (screen: Screen) => client?.send({ type: 'screen', screen })
  const waitScreen = (id = 'wait'): Screen => ({ id, kind: 'wait', content: { text: '', images: [] } })

  /** What phones see for the active element. A quiz shows `wait` until it is started. */
  function showActive() {
    const f = file()
    if (!f || !client) return
    if (!active) return send(waitScreen())
    const spec = active, id = screenId(f, spec.id), element = f.elements[spec.id]!
    const base = { id, content: spec.content }
    switch (spec.kind) {
      case 'poll': return send({ ...base, kind: 'choice', options: spec.options ?? [], ...(spec.multi ? { multi: true } : {}) })
      case 'cloud': return send({ ...base, kind: 'text', maxEntries: TEXT_LIMITS.cloudEntries, maxLength: TEXT_LIMITS.cloudLength })
      case 'qa':
        send({ ...base, kind: 'list', maxLength: TEXT_LIMITS.qaLength })
        return client.send({ type: 'state', screenId: id, state: qaState(f, spec.id) })
      case 'quiz': {
        // Not started yet: phones wait. Started: the quiz screen with its own deadline, so returning to
        // the slide, or a restarted dev server, carries on the countdown (or shows it ended).
        if (!element.window) return send(waitScreen(id))
        send({ ...base, kind: 'quiz', options: spec.options ?? [], seconds: spec.seconds ?? QUIZ_SECONDS, deadline: element.window.deadline })
        return element.revealed ? announceReveal(spec.id) : scheduleReveal(spec.id)
      }
    }
  }

  /**
   * Tells phones a quiz is revealed: every phone gets the right options as the screen's state, and
   * each phone that answered its own result. The relay keeps both for phones that are away (a
   * locked screen) and gives them over when they come back.
   */
  function announceReveal(id: string) {
    const f = file()
    const el = f?.elements[id]
    if (!f || !el || !client) return
    const correct = el.spec.correct ?? []
    const state: QuizState = { revealed: true, correct }
    client.send({ type: 'state', screenId: screenId(f, id), state })
    for (const answer of el.answers) {
      const feedback: QuizFeedback = { correct: correct.includes(answer.value as number), points: answer.points ?? 0 }
      client.send({ type: 'to', pid: answer.pid, payload: feedback })
    }
  }

  /** Reveals a started quiz when its time is up. */
  function scheduleReveal(id: string) {
    const f = file()
    const element = f?.elements[id]
    if (!f || !element?.window || element.revealed) return
    clearTimeout(revealTimer)
    const reveal = () => {
      const g = file()
      const el = g?.elements[id]
      if (!g || !el || el.revealed || !el.window) return
      revealQuiz(g, id)
      announceReveal(id)
      changed()
    }
    // Answers the relay stamped before the deadline may still be on their way: a short grace.
    const left = element.window.deadline - (now() + skew) + 500
    if (left <= 0) reveal()
    else revealTimer = setTimeout(reveal, left)
  }

  function onEvent(event: HostEvent) {
    const f = file()
    switch (event.type) {
      case 'status':
        if (!owner) return
        status = event.status === 'error' ? 'error' : event.status
        error = event.error
        return changed()
      case 'opened':
        void opened(event)
        return
      case 'count':
        count = event.n
        return changed()
      case 'joined':
      case 'renamed':
        if (f) recordParticipant(f, event.pid, event.name, now())
        return changed()
      case 'answer': {
        if (!f) return
        const id = elementOf(event.screenId)
        if (id !== f.room.activeId || event.screenId !== screenId(f, id)) return
        const result = acceptAnswer(f, id, { pid: event.pid, name: event.name, value: event.value, at: event.at })
        if (!result.accepted) return
        // Quiz right/wrong waits for the reveal, so the first phone can't tell the room.
        if (f.elements[id]?.spec.kind === 'qa') client?.send({ type: 'state', screenId: event.screenId, state: qaState(f, id) })
        return changed()
      }
      case 'screen-set': {
        if (!f || !startingQuiz || event.screenId !== screenId(f, startingQuiz) || event.deadline === undefined) return
        const id = startingQuiz
        startingQuiz = null
        skew = event.at - now()
        openQuiz(f, id, { openedAt: event.at, deadline: event.deadline })
        scheduleReveal(id)
        return changed()
      }
      case 'taken-over':
        owner = false
        status = 'taken-over'
        client = null
        return changed()
      case 'error':
        console.warn('[audience] the join server refused a message:', event.reason)
        return
    }
  }

  async function opened(event: { code: string; secret: string; joinUrl: string }) {
    const current = store.current
    if (!current || current.room.code !== event.code) {
      // A new room, or the old code was gone: a new file for it.
      await store.create({ code: event.code, secret: event.secret, joinUrl: event.joinUrl, openedAt: now(), rehearsal, locale: options.locale })
    }
    room = { code: event.code, joinUrl: event.joinUrl }
    const f = file()
    if (f && active) {
      upsertElement(f, active)
      f.room.activeId = active.id
    }
    // Without a shown element yet (a restarted dev server before the slide reports in), phones keep
    // what the relay shows them rather than flipping to `wait`.
    if (active) showActive()
    changed()
  }

  function open(resume?: { code: string; secret: string }) {
    const config = options.config!
    status = 'connecting'
    changed()
    const mine = ++generation
    client = connect({ url: config.url, token: config.token, locale: options.locale, ...(resume ? { resume } : {}), onEvent: (event) => { if (mine === generation) onEvent(event) } })
  }

  return {
    get status() { return status },

    async resumeIfLive() {
      if (client || !options.config) return
      const found = await findResumable(options.deckDir, now())
      if (!found) return
      store.adopt(found.file, found.path)
      rehearsal = found.file.room.rehearsal
      open({ code: found.file.room.code, secret: found.file.room.secret })
    },

    async start({ rehearsal: asRehearsal }) {
      if (client) return
      if (!options.config) {
        status = 'no-config'
        return changed()
      }
      rehearsal = asRehearsal
      owner = true
      store.release()
      open()
    },

    async stop() {
      const f = file()
      if (f) {
        f.room.stoppedAt = now()
        f.room.activeId = null
      }
      client?.send({ type: 'close' })
      const closing = client
      client = null
      setTimeout(() => closing?.close(), 200)
      clearTimeout(revealTimer)
      room = null
      count = 0
      startingQuiz = null
      status = options.config ? 'idle' : 'no-config'
      error = undefined
      generation++
      if (f) await store.flush()
      store.release()
      changed()
    },

    activate(spec) {
      const before = active
      if (before && before.id === spec.id && JSON.stringify(before) === JSON.stringify(spec)) return
      active = spec
      const f = file()
      if (f) {
        upsertElement(f, spec)
        f.room.activeId = spec.id
        // The same element with edited text (a typo fixed mid-poll) keeps its round and answers.
        showActive()
      }
      changed()
    },

    deactivate(id) {
      if (active?.id !== id) return
      active = null
      const f = file()
      if (f) f.room.activeId = null
      if (startingQuiz === id) startingQuiz = null
      send(waitScreen())
      changed()
    },

    startQuiz(id) {
      const f = file()
      if (!f || !client || active?.id !== id || active.kind !== 'quiz' || f.elements[id]?.window) return
      startingQuiz = id
      send({ id: screenId(f, id), kind: 'quiz', content: active.content, options: active.options ?? [], seconds: active.seconds ?? QUIZ_SECONDS })
    },

    reset(id) {
      const f = file()
      if (!f || !f.elements[id]) return
      resetElement(f, id)
      if (active?.id === id) clearTimeout(revealTimer)
      if (active?.id === id) showActive()
      changed()
    },

    hide(id, itemId) {
      const f = file()
      if (!f) return
      hideItem(f, id, itemId)
      if (active?.id === id) client?.send({ type: 'state', screenId: screenId(f, id), state: qaState(f, id) })
      changed()
    },

    snapshot() {
      const f = file()
      const summaries: Record<string, Summary> = {}
      if (f) for (const id of Object.keys(f.elements)) {
        const summary = summarize(f, id)
        if (summary) summaries[id] = summary
      }
      const quizElement = active?.kind === 'quiz' ? f?.elements[active.id] : undefined
      return {
        status,
        ...(error ? { error } : {}),
        rehearsal,
        ...(room ? { code: room.code, joinUrl: room.joinUrl } : {}),
        count,
        ...(active ? { active: { id: active.id, kind: active.kind } } : {}),
        summaries,
        leaderboard: f ? leaderboard(f) : [],
        ...(quizElement?.window ? { quiz: { id: active!.id, endsAt: quizElement.window.deadline - skew, revealed: !!quizElement.revealed } } : {}),
      }
    },

    onChange(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },

    flushSync() {
      if (file()) store.flushSync()
    },

    async close() {
      generation++
      clearTimeout(revealTimer)
      client?.close()
      client = null
      if (file()) await store.flush()
    },
  }
}
