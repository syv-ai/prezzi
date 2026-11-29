import { reactive } from 'vue'
import type { ElementInput, ElementKindName } from './visual-elements'
import { t } from '../i18n/index.ts'

/**
 * "Image from prompt" as the nav bar shows it (custom-nav-controls.vue): the dev
 * server draws the image (POST /__prezzi_image), then the editor inserts it like an
 * uploaded one. One generation at a time. A cancelled or failed one inserts
 * nothing; an image that was drawn but could not be inserted is kept for "Try
 * again" and removed again when the message is closed.
 */

export type ImagePromptPhase = 'idle' | 'generating' | 'inserting' | 'failed'

export interface ImagePromptStatus { configured: boolean; provider?: string; model?: string; problem?: string }

/** Why a generation failed, by the reason the dev server gives (setup/image-upload.ts). */
const reasons = (): Record<string, string> => ({
  'not-configured': t.image.notConfigured,
  'config': t.image.config,
  'credentials': t.image.credentials,
  'model': t.image.model,
  'unavailable': t.image.unavailable,
  'rate-limit': t.image.rateLimit,
  'refused': t.image.refused,
  'timeout': t.image.timeout,
  'prompt': t.image.prompt,
  'failed': t.image.failed,
})

/** The message for a failed generation: what went wrong, then the provider's own words. */
export function failureMessage(reason: string | undefined, detail = '') {
  const text = reasons()[reason ?? ''] ?? t.image.failed
  return detail && reason !== 'not-configured' ? `${text} (${detail})` : text
}

interface Deps {
  fetch: typeof globalThis.fetch
  insert: (kind: ElementKindName, input: ElementInput) => Promise<void>
  base?: string
  currentSlide?: () => unknown
}

export function createImagePrompt({ fetch, insert, base = '/', currentSlide }: Deps) {
  const endpoint = `${base.replace(/\/$/, '')}/__prezzi_image`
  let controller: AbortController | undefined
  let insertionMayHaveCommitted = false
  let urlSlide: unknown
  const state = reactive({
    phase: 'idle' as ImagePromptPhase,
    /** The last prompt, kept for "Try again" and as the image's alt text. */
    prompt: '',
    message: '',
    /** An image that was drawn but is not on a slide yet. */
    url: '',
    status: null as ImagePromptStatus | null,

    /** Asks the dev server whether an image model is set up (it re-reads the config each time). */
    async check() {
      try {
        const response = await fetch(endpoint)
        state.status = response.ok ? await response.json() : { configured: false }
      } catch { state.status = { configured: false } }
      return state.status!
    },

    async generate(kind: ElementKindName, prompt: string) {
      if (state.phase === 'generating' || state.phase === 'inserting') return
      const requestedSlide = currentSlide?.()
      await state.dismiss()
      state.prompt = prompt.trim()
      state.message = ''
      state.phase = 'generating'
      const current = controller = new AbortController()
      try {
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ prompt: state.prompt }),
          signal: current.signal,
        })
        const body = await response.json().catch(() => ({})) as { url?: string; reason?: string; detail?: string }
        if (current.signal.aborted) {
          if (typeof body.url === 'string') void remove(body.url)
          return
        }
        if (!response.ok || typeof body.url !== 'string') {
          state.message = failureMessage(body.reason ?? (response.ok ? 'failed' : undefined), body.detail)
          state.phase = 'failed'
          return
        }
        state.url = body.url
        urlSlide = requestedSlide
      } catch (error) {
        if (current.signal.aborted) return
        state.message = `${t.image.unavailable} (${error instanceof Error ? error.message : String(error)})`
        state.phase = 'failed'
        return
      } finally {
        if (controller === current) controller = undefined
      }
      if (currentSlide && currentSlide() !== requestedSlide) {
        state.message = t.image.switchedSlide
        state.phase = 'failed'
        return
      }
      await place(kind)
    },

    /** Stops a generation that is still running; the server drops its result. */
    cancel() {
      if (state.phase !== 'generating') return
      controller?.abort()
      state.phase = 'idle'
    },

    /** Inserts the image that is already drawn, or draws it again. */
    async retry(kind: ElementKindName) {
      if (state.phase !== 'failed') return
      if (state.url) {
        if (currentSlide && currentSlide() !== urlSlide) { state.message = t.image.switchBack; return }
        // Orphan cleanup may have removed an image whose insertion response was
        // lost. Reuse it only while the server can still serve the saved file.
        try {
          const response = await fetch(`${base.replace(/\/$/, '')}${state.url}`, { method: 'HEAD' })
          if (response.ok) return place(kind)
        } catch {}
        state.url = ''
        urlSlide = undefined
      }
      const prompt = state.prompt
      state.phase = 'idle'
      return state.generate(kind, prompt)
    },

    /** Closes the message; a drawn image that never reached a slide is removed. */
    async dismiss() {
      if (state.phase === 'generating' || state.phase === 'inserting') return
      if (state.url && !insertionMayHaveCommitted) void remove(state.url)
      state.url = ''
      urlSlide = undefined
      insertionMayHaveCommitted = false
      state.message = ''
      state.phase = 'idle'
    },
  })

  async function place(kind: ElementKindName) {
    state.phase = 'inserting'
    try {
      await insert(kind, { url: state.url, alt: state.prompt })
      state.url = ''
      urlSlide = undefined
      insertionMayHaveCommitted = false
      state.phase = 'idle'
    } catch (error) {
      insertionMayHaveCommitted = true
      state.message = t.image.insertFailed(error instanceof Error ? error.message : String(error))
      state.phase = 'failed'
    }
  }

  function remove(url: string) {
    return fetch(`${base.replace(/\/$/, '')}/__prezzi_upload${url.slice('/uploads'.length)}`, { method: 'DELETE' }).catch(() => {})
  }

  return state
}
