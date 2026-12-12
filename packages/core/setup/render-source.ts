import type { AppContext } from '@slidev/types'
import { shallowRef, watch } from 'vue'
import initialSource from '#slidev/render-source'
import { createRenderSourceReporter } from 'virtual:prezzi-holi-render-reporter'

export interface EntryRenderStamp {
  epoch: number
  fingerprint: string
}

const reporter = typeof window === 'undefined' ? null : createRenderSourceReporter()
const expected = shallowRef<EntryRenderStamp | null>(initialSource)
let generation = 0
let failed = false
let installed = false
let disposed = false

function pending() {
  if (!reporter || disposed) return
  generation++
  failed = false
  installed = false
  reporter.pending(generation)
}

export function failRenderSource() {
  if (!reporter || disposed || !generation) return
  failed = true
  installed = false
  reporter.failed(generation)
}

export function onRenderSourcePending(callback: () => void) {
  watch(expected, callback, { flush: 'post' })
}

export function renderSourceTicket(stamp: EntryRenderStamp) {
  if (!reporter || disposed || failed || !expected.value
    || stamp.epoch !== expected.value.epoch || stamp.fingerprint !== expected.value.fingerprint) return null
  return generation
}

export function holdRenderSource(stamp: EntryRenderStamp) {
  if (installed && renderSourceTicket(stamp) !== null) pending()
}

export function commitRenderSource(ticket: number, stamp: EntryRenderStamp) {
  if (!reporter || ticket !== renderSourceTicket(stamp) || installed) return
  installed = true
  reporter.installed({ renderGeneration: ticket, fingerprint: stamp.fingerprint })
}

pending()

const sourcePending = (stamp: EntryRenderStamp) => {
  if (!expected.value || stamp.epoch <= expected.value.epoch) return
  expected.value = stamp
  pending()
}
const sourceFailed = (stamp: EntryRenderStamp) => {
  if (stamp.epoch === expected.value?.epoch) failRenderSource()
}

const sourceEvents = reporter ? new EventSource(`${import.meta.env.BASE_URL}__prezzi_render_source_events`) : null
if (sourceEvents) {
  sourceEvents.onmessage = event => {
    try {
      const { kind, stamp } = JSON.parse(event.data)
      if (!Number.isSafeInteger(stamp?.epoch) || stamp.epoch <= 0
        || !/^[a-f0-9]{64}$/.test(stamp.fingerprint)) return
      if (kind === 'pending') sourcePending(stamp)
      else if (kind === 'failed') sourceFailed(stamp)
    } catch { failRenderSource() }
  }
  sourceEvents.onerror = failRenderSource
  import.meta.hot?.on('vite:error', failRenderSource)
}

export function setupRenderSource(app: AppContext['app'], router: AppContext['router']) {
  if (!reporter) return
  const previous = app.config.errorHandler
  const errorHandler: NonNullable<typeof previous> = (error, instance, info) => {
    failRenderSource()
    if (previous) previous(error, instance, info)
    else console.error(error)
  }
  app.config.errorHandler = errorHandler
  const removeGuard = router.beforeEach(() => { pending() })
  window.addEventListener('error', failRenderSource)
  window.addEventListener('unhandledrejection', failRenderSource)
  const dispose = () => {
    if (disposed) return
    disposed = true
    sourceEvents?.close()
    reporter.dispose()
    removeGuard()
    window.removeEventListener('error', failRenderSource)
    window.removeEventListener('unhandledrejection', failRenderSource)
    window.removeEventListener('pagehide', dispose)
    if (app.config.errorHandler === errorHandler) app.config.errorHandler = previous
    import.meta.hot?.off('vite:error', failRenderSource)
  }
  window.addEventListener('pagehide', dispose)
  app.onUnmount(dispose)
  import.meta.hot?.dispose(dispose)
}
