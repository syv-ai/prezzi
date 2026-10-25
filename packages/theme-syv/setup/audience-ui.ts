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

/** How audience elements draw: saved results, a running session, waiting for Start, or plain text. */
export function audienceMode(): AudienceMode {
  if (audienceUi.final) return 'final'
  const status = audienceUi.snapshot?.status
  if (!audienceUi.enabled || !status || status === 'no-config' || status === 'error' || status === 'taken-over') return 'static'
  return status === 'idle' ? 'idle' : 'live'
}

export function setupAudience() {
  // `configs` follows headmatter edits live, so turning `audience` on or off needs no reload.
  watchEffect(() => { audienceUi.enabled = (configs as { audience?: unknown }).audience === true })
  const hot = import.meta.hot
  if (!hot) return
  hot.on(audienceEvents.snapshot, (snapshot: AudienceSnapshot) => { audienceUi.snapshot = snapshot })
  hot.send(audienceEvents.hello)
}
