import { connectHost, type HostClient, type HostEvent } from '@syv/join'
import type { QuizFeedback, QuizState, Screen } from '@syv/join/protocol'
import { type AudiencePhase, type AudienceSnapshot, type AudienceStatus, PRESENTER_TTL_MS } from './audience-events.ts'
import {
  acceptAnswer, everyoneAnswered, hideItem, leaderboard, openQuiz, qaState, recordParticipant, resetElement, revealQuiz, summarize,
  TEXT_LIMITS, upsertElement, QUIZ_SECONDS, type ElementSpec, type ResultsFile, type Summary,
} from './audience-results.ts'
import { createStore, findResumable } from './audience-store.ts'

/**
 * One deck's audience session in the dev server: the relay connection, the
 * results file, and which question phones are answering. Nothing connects until
 * presenter view says hello, **Test with phone** (`openRehearsal`), or
 * `resumeIfLive` finds a room that was running; until then the session only
 * remembers which element is on the shown slide.
 *
 * A room opens in Rehearsal (rehearsal). `goLive` starts the live session in the same
 * room; while presenter view is open, an audience element coming on screen does it
 * by itself, and `backToRehearsal` can undo that for `UNDO_MS`.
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
  /** How long an auto-live can be undone; UNDO_MS unless a test shortens it. */
  undoMs?: number
  /** How long after its first hello a presenter view starts to count for auto-live; PRESENTER_SETTLE_MS by default. */
  presenterSettleMs?: number
  /** How long the room stays open on the end slide; END_CLOSE_MS unless a test shortens it. */
  endCloseMs?: number
}

/** On the end slide phones are thanked, and the room closes this long after unless an earlier slide is shown. */
export const END_CLOSE_MS = 30 * 60_000

export const UNDO_MS = 60_000
/**
 * Presenter view opened on an audience slide must not go live: that slide reports itself only once
 * the page has loaded and synced, often after the room has connected. So a window counts for
 * auto-live only from this long after its first hello.
 */
export const PRESENTER_SETTLE_MS = 3000

export interface Session {
  readonly status: AudienceStatus
  resumeIfLive(): Promise<void>
  /** Opens a room in Rehearsal when none is open (Test with phone, or presenter view's first hello). */
  openRehearsal(): Promise<void>
  /** Presenter view is open in `window`; its first hello opens a room if none is. */
  presenterHello(window: string, atEnd: boolean): void
  /** That presenter view closed (or reloads): it stops counting as open, and never opens a room again. */
  presenterGone(window: string): void
  /** Rehearsal → Live in the same room: answers start over, the rehearsal's are kept apart. */
  goLive(): Promise<void>
  /** Undoes an auto-live while the panel offers it: the answers since go back to the rehearsal. */
  backToRehearsal(): Promise<void>
  stop(): Promise<void>
  /** An element is on the shown slide, `slide` (1-based) for the panel's "Went live at slide N". */
  activate(spec: ElementSpec, slide?: number): void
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
  const undoMs = options.undoMs ?? UNDO_MS
  const settleMs = options.presenterSettleMs ?? PRESENTER_SETTLE_MS
  const endCloseMs = options.endCloseMs ?? END_CLOSE_MS
  const connect = options.connect ?? connectHost
  const store = createStore(options.deckDir, { debounceMs: options.debounceMs })
  const listeners = new Set<() => void>()
  let status: AudienceStatus = options.config ? 'idle' : 'no-config'
  let error: string | undefined
  let client: HostClient | null = null
  let phase: AudiencePhase | null = null
  /** `connecting` events since the client last connected: a second one means a retry. */
  let attempts = 0
  /** Presenter view windows, by id: when each first and last said hello, and whether it shows the end slide. */
  const presenters = new Map<string, { first: number; last: number; end: boolean }>()
  /** The auto-live that `backToRehearsal` can still undo. */
  let autoLive: { slide: number; until: number } | null = null
  let autoLiveTimer: ReturnType<typeof setTimeout> | undefined
  /**
   * Every open presenter view shows the end slide (`endState`): phones get `thanks`, and `endTimer`
   * closes the room. With no presenter view open, it stays as the last one left it.
   */
  let atEnd = false
  let endTimer: ReturnType<typeof setTimeout> | undefined
  /** Elements taken back to Rehearsal: they don't auto-live again until they leave the screen. */
  const suppressed = new Set<string>()
  let room: { code: string; joinUrl: string } | null = null
  let count = 0
  /**
   * Phones known to be connected: `joined` adds, `left` removes, and an answer for the shown screen
   * adds (a phone that reconnects re-sends its answer, without a `joined`). Empty after a restart.
   */
  const connected = new Set<string>()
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
  const thanksScreen: Screen = { id: 'thanks', kind: 'thanks', content: { text: '', images: [] } }

  /**
   * What phones see: every screen goes through here. "Tak for i dag" at the end slide (even while the
   * slide before it is still in its deactivate grace), `wait` with nothing shown, else the active
   * element. A quiz shows "Gør dig klar" until it is started.
   */
  function showActive() {
    const f = file()
    if (!f || !client) return
    if (atEnd) return send(thanksScreen)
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
        // Not started yet: "Gør dig klar", a `wait` carrying the question and options and no clock (an
        // older phone page shows it as a plain wait). Started: the quiz screen with its own deadline, so
        // returning to the slide, or a restarted dev server, carries on the countdown (or shows it ended).
        if (!element.window) return send({ ...base, kind: 'wait', options: spec.options ?? [] })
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

  function reveal(id: string) {
    clearTimeout(revealTimer)
    const f = file()
    const el = f?.elements[id]
    if (!f || !el || el.revealed || !el.window) return
    revealQuiz(f, id)
    announceReveal(id)
    changed()
  }

  /** Every phone known to be connected has answered the active quiz (and they cover the relay's count). */
  function allAnswered(id: string) {
    const element = file()?.elements[id]
    return !!element && everyoneAnswered(connected, new Set(element.answers.map(a => a.pid)), count)
  }

  /** The active quiz reveals as soon as every connected phone has answered it. */
  function revealIfAllAnswered() {
    if (active?.kind !== 'quiz') return
    const element = file()?.elements[active.id]
    if (element?.window && !element.revealed && allAnswered(active.id)) reveal(active.id)
  }

  /** Reveals a started quiz when its time is up. */
  function scheduleReveal(id: string) {
    const f = file()
    const element = f?.elements[id]
    if (!f || !element?.window || element.revealed) return
    clearTimeout(revealTimer)
    // Answers the relay stamped before the deadline may still be on their way: a short grace.
    const left = element.window.deadline - (now() + skew) + 500
    if (left <= 0) reveal(id)
    else revealTimer = setTimeout(() => reveal(id), left)
  }

  function onEvent(event: HostEvent) {
    const f = file()
    switch (event.type) {
      case 'status':
        if (!owner) return
        status = event.status === 'error' ? 'error' : event.status
        error = event.error
        if (event.status === 'connected') attempts = 0
        if (event.status === 'connecting' && ++attempts > 1) error = 'unreachable'
        return changed()
      case 'opened':
        void opened(event)
        return
      case 'count':
        count = event.n
        // The relay sends `left` before the lower count, so a phone leaving can complete "everyone answered" only here.
        revealIfAllAnswered()
        return changed()
      case 'joined':
      case 'renamed':
        if (event.type === 'joined') connected.add(event.pid)
        if (f) recordParticipant(f, event.pid, event.name, now())
        return changed()
      case 'left':
        connected.delete(event.pid)
        revealIfAllAnswered()
        return changed()
      case 'answer': {
        if (!f) return
        const id = elementOf(event.screenId)
        if (id !== f.room.activeId || event.screenId !== screenId(f, id)) return
        // Accepted or not: a reconnecting phone re-sends its answer, and that is how it is known to be back.
        connected.add(event.pid)
        const result = acceptAnswer(f, id, { pid: event.pid, name: event.name, value: event.value, at: event.at })
        if (!result.accepted) {
          // A duplicate from a phone just known to be back can be what completes "everyone answered".
          revealIfAllAnswered()
          return changed()
        }
        // Quiz right/wrong waits for the reveal, so the first phone can't tell the room.
        if (f.elements[id]?.spec.kind === 'qa') client?.send({ type: 'state', screenId: event.screenId, state: qaState(f, id) })
        if (f.elements[id]?.spec.kind === 'quiz') revealIfAllAnswered()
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
      await store.create({ code: event.code, secret: event.secret, joinUrl: event.joinUrl, openedAt: now(), rehearsal: phase !== 'live', locale: options.locale })
    }
    room = { code: event.code, joinUrl: event.joinUrl }
    const f = file()
    if (f && active) {
      upsertElement(f, active)
      f.room.activeId = active.id
    }
    // Without a shown element yet (a restarted dev server before the slide reports in), phones keep
    // what the relay shows them rather than flipping to `wait`.
    if (active || atEnd) showActive()
    changed()
  }

  function open(resume?: { code: string; secret: string }) {
    const config = options.config!
    status = 'connecting'
    changed()
    const mine = ++generation
    attempts = 0
    connected.clear()
    client = connect({ url: config.url, token: config.token, locale: options.locale, ...(resume ? { resume } : {}), onEvent: (event) => { if (mine === generation) onEvent(event) } })
    // A room opened while presenter view is already on the end slide closes on the same clock.
    syncEndTimer()
  }

  /** Presenter views that said hello within the TTL and have not said goodbye. */
  const openPresenters = () => [...presenters.values()].filter(({ last }) => now() - last < PRESENTER_TTL_MS)

  /** Presenter view is open, and has been for the settle period: an element shown now was navigated to. */
  const presenterSettled = () => openPresenters().some(({ first }) => now() - first >= settleMs)

  /** The close timer runs while a room is open at the end slide, and only then. */
  function syncEndTimer() {
    if (atEnd && client) {
      endTimer ??= setTimeout(() => {
        endTimer = undefined
        if (client) void session.stop()
      }, endCloseMs)
    } else {
      clearTimeout(endTimer)
      endTimer = undefined
    }
  }

  /** Recomputes `atEnd` from the open presenter views; any end view wins over earlier views. */
  function endState() {
    const open = openPresenters()
    const end = open.length ? open.some(p => p.end) : atEnd
    if (end !== atEnd) {
      atEnd = end
      showActive()
      changed()
    }
    syncEndTimer()
  }

  function clearAutoLive() {
    clearTimeout(autoLiveTimer)
    autoLiveTimer = undefined
    autoLive = null
  }

  /** A quiz start the relay hasn't confirmed, or a reveal timer, belongs to the file being left. */
  function forgetQuizClock() {
    startingQuiz = null
    clearTimeout(revealTimer)
  }

  /** Rehearsal → Live. The store switches files at once; the writes follow. */
  function switchToLive(): Promise<unknown> {
    phase = 'live'
    forgetQuizClock()
    const going = store.goLive(now())
    const f = file()
    if (f && active) {
      upsertElement(f, active)
      f.room.activeId = active.id
    }
    showActive()
    changed()
    return going
  }

  async function openRehearsal() {
    if (client) return
    if (!options.config) {
      status = 'no-config'
      return changed()
    }
    phase = 'rehearsal'
    owner = true
    store.release()
    open()
  }

  const session: Session = {
    get status() { return status },

    openRehearsal,

    presenterHello(window, end) {
      const seen = presenters.get(window)
      if (seen?.last === -Infinity) return
      presenters.set(window, { first: seen?.first ?? now(), last: now(), end })
      endState()
      // Only a window's first hello opens a room: after Afslut nu, the same presenter view stays closed.
      if (!seen && !client && status !== 'taken-over') void openRehearsal().catch(e => console.error('[audience] could not open:', e))
    },

    presenterGone(window) {
      const known = presenters.get(window)
      if (known) presenters.set(window, { first: known.first, last: -Infinity, end: false })
      endState()
    },

    async goLive() {
      if (phase !== 'rehearsal' || !client || !file()) return
      clearAutoLive()
      await switchToLive()
    },

    async backToRehearsal() {
      if (!autoLive || phase !== 'live' || !file()) return
      clearAutoLive()
      phase = 'rehearsal'
      forgetQuizClock()
      if (active) suppressed.add(active.id)
      const going = store.backToRehearsal()
      showActive()
      changed()
      await going
    },

    async resumeIfLive() {
      if (client || !options.config) return
      const found = await findResumable(options.deckDir, now())
      if (!found) return
      store.adopt(found.file, found.path)
      phase = found.file.room.rehearsal ? 'rehearsal' : 'live'
      open({ code: found.file.room.code, secret: found.file.room.secret })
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
      syncEndTimer()
      clearAutoLive()
      if (phase) phase = 'ended'
      room = null
      count = 0
      connected.clear()
      startingQuiz = null
      status = options.config ? 'idle' : 'no-config'
      error = undefined
      generation++
      if (f) await store.flush()
      store.release()
      changed()
    },

    activate(spec, slide = 0) {
      const before = active
      if (before && before.id === spec.id && JSON.stringify(before) === JSON.stringify(spec)) return
      active = spec
      // Shown while presenter view is open, and not before (presenter view opened on this slide): the talk has begun.
      if (before?.id !== spec.id && phase === 'rehearsal' && status === 'connected' && file() && presenterSettled() && !suppressed.has(spec.id)) {
        clearAutoLive()
        autoLive = { slide, until: now() + undoMs }
        autoLiveTimer = setTimeout(() => {
          autoLive = null
          changed()
        }, undoMs)
        void switchToLive().catch(e => console.error('[audience] could not go live:', e))
        return
      }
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
      suppressed.delete(id)
      if (active?.id !== id) return
      active = null
      const f = file()
      if (f) f.room.activeId = null
      if (startingQuiz === id) startingQuiz = null
      showActive()
      changed()
    },

    startQuiz(id) {
      // Idempotent: every window showing the quiz sends this on its click step, and Previous then Next
      // sends it again. Only one start, ever, per round.
      const f = file()
      if (!f || !client || active?.id !== id || active.kind !== 'quiz' || startingQuiz === id || f.elements[id]?.window) return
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
        phase,
        ...(autoLive ? { autoLive: { ...autoLive } } : {}),
        ...(room ? { code: room.code, joinUrl: room.joinUrl } : {}),
        count,
        ...(active ? { active: { id: active.id, kind: active.kind } } : {}),
        summaries,
        leaderboard: f ? leaderboard(f) : [],
        ...(quizElement ? {
          quiz: {
            id: active!.id,
            ...(quizElement.window ? { endsAt: quizElement.window.deadline - skew } : {}),
            revealed: !!quizElement.revealed,
            allAnswered: allAnswered(active!.id),
          },
        } : {}),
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
      clearAutoLive()
      client?.close()
      client = null
      syncEndTimer()
      if (file()) await store.flush()
    },
  }
  return session
}
