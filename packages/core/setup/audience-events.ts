import { AUDIENCE_ID } from './audience-markup.ts'
import type { AudienceKind, ElementSpec, Summary } from './audience-results.ts'

/**
 * What the slides in the browser and the dev server's audience session say to
 * each other, over Vite's WebSocket. Both sides import these names and shapes.
 */

export const audienceEvents = {
  /** browser → server: an audience element is on the shown slide (ElementSpec). */
  activate: 'prezzi:audience:activate',
  /** browser → server: it no longer is ({ id }). */
  deactivate: 'prezzi:audience:deactivate',
  /** browser → server: a presenter control (AudienceAction). */
  action: 'prezzi:audience:action',
  /** browser → server: a page loaded and wants the current snapshot. */
  hello: 'prezzi:audience:hello',
  /** browser → server: presenter view is open ({ window, atEnd }), every PRESENTER_HELLO_MS; `gone: true` as it closes. */
  presenting: 'prezzi:audience:presenting',
  /** server → browser: the session as it is now (AudienceSnapshot). */
  snapshot: 'prezzi:audience:snapshot',
} as const

/** How often presenter view says it is open, and how long the session believes it after the last time. */
export const PRESENTER_HELLO_MS = 5000
export const PRESENTER_TTL_MS = 15_000

export type AudienceStatus = 'idle' | 'no-config' | 'connecting' | 'connected' | 'error' | 'taken-over'

/** Rehearsal, Live or Ended; null before any room was opened. */
export type AudiencePhase = 'rehearsal' | 'live' | 'ended'

export type AudienceAction =
  /** Test with phone: opens a room in Rehearsal when none is open. */
  | { type: 'test' }
  | { type: 'stop' }
  | { type: 'go-live' }
  | { type: 'back-to-rehearsal' }
  | { type: 'start-quiz' | 'reset'; id: string }
  | { type: 'hide'; id: string; itemId: string }

export interface AudienceSnapshot {
  status: AudienceStatus
  /** Why it is `error` (or, while `connecting`, `unreachable`: a retry before it ever connected). */
  error?: string
  phase: AudiencePhase | null
  /** The session went live by itself at this slide; `until` (this machine's clock) is when the undo goes. */
  autoLive?: { slide: number; until: number }
  code?: string
  joinUrl?: string
  count: number
  /** The element on the shown slide, which the presenter panel's Nulstil acts on. */
  active?: { id: string; kind: AudienceKind }
  summaries: Record<string, Summary>
  leaderboard: { name: string; points: number }[]
  /**
   * The quiz on the shown slide. `endsAt` (this machine's clock) once started; `allAnswered` when every
   * phone known to be connected has answered, which reveals it early.
   */
  quiz?: { id: string; endsAt?: number; revealed: boolean; allAnswered: boolean }
}

export type { ElementSpec }

const KINDS: readonly string[] = ['poll', 'cloud', 'qa', 'quiz']

/** An ElementSpec from the browser, checked; null if it isn't one. */
export function readElementSpec(value: unknown): ElementSpec | null {
  const v = value as Partial<ElementSpec> | null
  if (!v || typeof v.id !== 'string' || !AUDIENCE_ID.test(v.id) || typeof v.kind !== 'string' || !KINDS.includes(v.kind)) return null
  if (!v.content || typeof v.content.text !== 'string' || !Array.isArray(v.content.images) || !v.content.images.every(i => typeof i === 'string')) return null
  if (v.options !== undefined && (!Array.isArray(v.options) || !v.options.every(o => typeof o === 'string'))) return null
  if (v.correct !== undefined && (!Array.isArray(v.correct) || !v.correct.every(Number.isInteger))) return null
  if (v.seconds !== undefined && !(Number.isInteger(v.seconds) && v.seconds > 0 && v.seconds <= 600)) return null
  return {
    id: v.id, kind: v.kind as AudienceKind, content: { text: v.content.text, images: v.content.images },
    ...(v.options ? { options: v.options } : {}),
    ...(v.multi === true ? { multi: true } : {}),
    ...(v.correct ? { correct: v.correct } : {}),
    ...(v.seconds ? { seconds: v.seconds } : {}),
  }
}

export function readAction(value: unknown): AudienceAction | null {
  const v = value as Record<string, unknown> | null
  if (!v || typeof v.type !== 'string') return null
  if (v.type === 'test' || v.type === 'stop' || v.type === 'go-live' || v.type === 'back-to-rehearsal') return { type: v.type }
  if ((v.type === 'start-quiz' || v.type === 'reset') && typeof v.id === 'string') return { type: v.type, id: v.id }
  if (v.type === 'hide' && typeof v.id === 'string' && typeof v.itemId === 'string') return { type: 'hide', id: v.id, itemId: v.itemId }
  return null
}

/** A `presenting` hello from the browser, checked; null if it isn't one. */
export function readPresenting(value: unknown): { window: string; atEnd: boolean; gone: boolean } | null {
  const v = value as { window?: unknown; atEnd?: unknown; gone?: unknown } | null
  if (!v || typeof v.window !== 'string' || !v.window || v.window.length > 100) return null
  return { window: v.window, atEnd: v.atEnd === true, gone: v.gone === true }
}

/** The slide number an `activate` carries beside its ElementSpec, if any. */
export function readSlide(value: unknown): number | undefined {
  const slide = (value as { slide?: unknown } | null)?.slide
  return Number.isInteger(slide) && (slide as number) > 0 ? slide as number : undefined
}
