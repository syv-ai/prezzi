import { reactive, watchEffect } from 'vue'
import { configs } from '@slidev/client/env.ts'
import finalResults from 'virtual:syv-audience-results'
import { type AudienceAction, type AudienceSnapshot, audienceEvents } from './audience-events'
import type { Summary } from './audience-results'

/**
 * The audience session as the browser sees it. In the dev server it follows
 * the session's snapshots; in an export or a build it holds the saved final
 * results. The nav bar and every audience element read this one object.
 */
export const audienceUi = reactive({
  /** The deck has `audience: true`. */
  enabled: false,
  snapshot: null as AudienceSnapshot | null,
  final: finalResults as { summaries: Record<string, Summary>; leaderboard: { name: string; points: number }[] } | null,
  /** Sends a presenter control to the session. */
  act(action: AudienceAction) {
    import.meta.hot?.send(audienceEvents.action, action)
  },
})

export type AudienceMode = 'static' | 'idle' | 'live' | 'final'

/**
 * How audience elements draw: saved results, a running session, no room yet (the editing view), or
 * plain text. A room without a code to show (the join server can't be reached, or isn't set up)
 * draws plain question slides with no QR code; a reconnecting room keeps its code and stays live.
 */
export function audienceMode(): AudienceMode {
  if (audienceUi.final) return 'final'
  const snapshot = audienceUi.snapshot
  if (!audienceUi.enabled || !snapshot) return 'static'
  if (snapshot.status === 'idle') return 'idle'
  return snapshot.code ? 'live' : 'static'
}

/** One line on the session's connection, for the nav bar and the presenter panel. Empty when there is nothing to say. */
export function audienceStatusLabel(s: AudienceSnapshot | null): string {
  if (!s) return ''
  switch (s.status) {
    case 'connected': return `Forbundet · ${s.count} ${s.count === 1 ? 'deltager' : 'deltagere'}`
    case 'connecting':
      if (s.error === 'unreachable') return 'Kan ikke nå join-serveren — prøver igen'
      return s.code ? 'Forbinder…' : 'Åbner rummet …'
    case 'no-config': return 'Ingen join-server konfigureret'
    case 'taken-over': return 'Session kører et andet sted'
    case 'error': return s.error === 'unauthorized' ? 'Join-serveren afviste tokenet' : 'Forbindelsen fejlede'
    default: return ''
  }
}

export function setupAudience() {
  // `configs` follows headmatter edits live, so turning `audience` on or off needs no reload.
  watchEffect(() => { audienceUi.enabled = (configs as { audience?: unknown }).audience === true })
  const hot = import.meta.hot
  if (!hot) return
  hot.on(audienceEvents.snapshot, (snapshot: AudienceSnapshot) => { audienceUi.snapshot = snapshot })
  hot.send(audienceEvents.hello)
}
