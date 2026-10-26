import { AUDIENCE_ID } from './audience-markup.ts'
import type { AudienceKind, ElementSpec, Summary } from './audience-results.ts'

/**
 * What the slides in the browser and the dev server's audience session say to
 * each other, over Vite's WebSocket. Both sides import these names and shapes.
 */

export const audienceEvents = {
  /** browser → server: an audience element is on the shown slide (ElementSpec). */
  activate: 'syv:audience:activate',
  /** browser → server: it no longer is ({ id }). */
  deactivate: 'syv:audience:deactivate',
  /** browser → server: a presenter control (AudienceAction). */
  action: 'syv:audience:action',
  /** browser → server: a page loaded and wants the current snapshot. */
  hello: 'syv:audience:hello',
  /** server → browser: the session as it is now (AudienceSnapshot). */
  snapshot: 'syv:audience:snapshot',
} as const

export type AudienceStatus = 'idle' | 'no-config' | 'connecting' | 'connected' | 'error' | 'taken-over'

export type AudienceAction =
  | { type: 'start'; rehearsal: boolean }
  | { type: 'stop' }
  | { type: 'start-quiz' | 'reset'; id: string }
  | { type: 'hide'; id: string; itemId: string }

export interface AudienceSnapshot {
  status: AudienceStatus
  /** Why it is `error`, for the nav bar. */
  error?: string
  rehearsal: boolean
  code?: string
  joinUrl?: string
  count: number
  /** The element on the shown slide, which the nav bar's reset and start act on. */
  active?: { id: string; kind: AudienceKind }
  summaries: Record<string, Summary>
  leaderboard: { name: string; points: number }[]
  /** The running or revealed quiz; `endsAt` is in this machine's clock. */
  quiz?: { id: string; endsAt?: number; revealed: boolean }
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
  if (v.type === 'start') return { type: 'start', rehearsal: v.rehearsal === true }
  if (v.type === 'stop') return { type: 'stop' }
  if ((v.type === 'start-quiz' || v.type === 'reset') && typeof v.id === 'string') return { type: v.type, id: v.id }
  if (v.type === 'hide' && typeof v.id === 'string' && typeof v.itemId === 'string') return { type: 'hide', id: v.id, itemId: v.itemId }
  return null
}
