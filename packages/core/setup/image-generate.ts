/** Shared image-generation seam; provider-specific adapters return checked bytes. */
export interface ImageConfig { provider: string; url: string; key: string; model: string; problem?: string }
export type ImageFailure = 'not-configured' | 'config' | 'credentials' | 'model' | 'unavailable' | 'rate-limit' | 'refused' | 'timeout' | 'failed'
export class ImageGenerationError extends Error {
  readonly reason: ImageFailure
  readonly detail: string
  constructor(reason: ImageFailure, detail = '') {
    super(detail || reason)
    this.name = 'ImageGenerationError'
    this.reason = reason
    this.detail = detail
  }
}
export interface GenerateOptions { fetch?: typeof globalThis.fetch; signal?: AbortSignal; pollIntervalMs?: number }
const maxResponseSize = 16 * 1024 * 1024
function reasonFor(status: number): ImageFailure {
  if (status === 401 || status === 403) return 'credentials'
  if (status === 404) return 'model'
  if (status === 429) return 'rate-limit'
  if (status === 400 || status === 422) return 'refused'
  if (status === 408 || status === 504) return 'timeout'
  if (status >= 500) return 'unavailable'
  return 'failed'
}
function scrub(text: string, key: string) {
  return (key ? text.split(key).join('…') : text).replace(/\s+/g, ' ').trim().slice(0, 300)
}

/** Read a response incrementally; Content-Length is only an early rejection hint. */
async function readBounded(response: Response, limit = maxResponseSize): Promise<Buffer> {
  const length = Number(response.headers.get('content-length') ?? 0)
  if (length > limit) {
    await response.body?.cancel()
    throw new ImageGenerationError('failed', 'The provider response is too large')
  }
  if (!response.body) return Buffer.alloc(0)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        throw new ImageGenerationError('failed', 'The provider response is too large')
      }
      chunks.push(value)
    }
  } finally { reader.releaseLock() }
  return Buffer.concat(chunks, size)
}
async function json(response: Response, key: string) {
  const data = await readBounded(response)
  try { return JSON.parse(data.toString('utf8')) as any }
  catch { throw new ImageGenerationError('failed', 'The provider returned invalid JSON') }
}
function delay(signal: AbortSignal | undefined, ms: number) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) { reject(signal.reason); return }
    const abort = () => { clearTimeout(timer); reject(signal?.reason) }
    const timer = setTimeout(() => { signal?.removeEventListener('abort', abort); resolve() }, ms)
    signal?.addEventListener('abort', abort, { once: true })
  })
}
async function error(response: Response, key: string): Promise<never> {
  const data = await readBounded(response, 64 * 1024).catch(() => Buffer.alloc(0))
  let message = data.toString('utf8')
  try {
    const body = JSON.parse(message)
    message = typeof body.error === 'string' ? body.error : body.error?.message ?? body.message ?? message
  } catch { /* plain-text error */ }
  throw new ImageGenerationError(reasonFor(response.status), scrub(message || `HTTP ${response.status}`, key))
}
function mime(response: Response) { return (response.headers.get('content-type') ?? '').split(';')[0].trim() }

export async function generateImage(prompt: string, config: ImageConfig | null, options: GenerateOptions = {}): Promise<{ data: Buffer; mime: string }> {
  if (!config) throw new ImageGenerationError('not-configured')
  if (config.problem) throw new ImageGenerationError('config', config.problem)
  const fetch = options.fetch ?? globalThis.fetch
  const { key } = config
  const call = async (url: string, init: RequestInit = {}) => {
    try { return await fetch(url, { ...init, signal: options.signal }) }
    catch (cause) {
      if ((cause as Error)?.name === 'TimeoutError' || (options.signal?.aborted && (options.signal.reason as Error)?.name === 'TimeoutError')) throw new ImageGenerationError('timeout')
      if ((cause as Error)?.name === 'AbortError' || options.signal?.aborted) throw cause
      throw new ImageGenerationError('unavailable', scrub((cause as Error)?.message ?? String(cause), key))
    }
  }
  const auth: Record<string, string> = key ? { authorization: `Bearer ${key}` } : {}
  const adapters: Record<string, () => Promise<{ data: Buffer; mime: string }>> = {
    huggingface: async () => {
    const url = config.url.replace('{model}', config.model.split('/').map(encodeURIComponent).join('/'))
    const response = await call(url, { method: 'POST', headers: { ...auth, 'content-type': 'application/json', accept: 'image/png, image/jpeg' }, body: JSON.stringify({ inputs: prompt }) })
    if (!response.ok) return error(response, key)
    const type = mime(response)
    if (/json|text/i.test(type)) {
      const text = (await readBounded(response, 64 * 1024)).toString()
      let detail = text
      try { const body = JSON.parse(text); detail = body.error?.message ?? body.error ?? body.message ?? text } catch { /* plain text */ }
      throw new ImageGenerationError('failed', scrub(String(detail), key))
    }
    return { data: await readBounded(response), mime: type }
    },
    openai: async () => {
    const url = /\/images\/generations$/.test(config.url) ? config.url : `${config.url}/images/generations`
    const response = await call(url, { method: 'POST', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify({ ...(config.model ? { model: config.model } : {}), prompt, n: 1 }) })
    if (!response.ok) return error(response, key)
    const body = await json(response, key)
    const first = body?.data?.[0]
    if (typeof first?.b64_json === 'string' && first.b64_json) {
      if (first.b64_json.length > Math.ceil(maxResponseSize * 4 / 3)) throw new ImageGenerationError('failed', 'The image is too large')
      return { data: Buffer.from(first.b64_json, 'base64'), mime: '' }
    }
    if (typeof first?.url === 'string' && /^https?:\/\//i.test(first.url)) {
      const image = await call(first.url)
      if (!image.ok) throw new ImageGenerationError('failed', `The image link answered ${image.status}`)
      return { data: await readBounded(image), mime: mime(image) }
    }
    throw new ImageGenerationError('failed', 'The answer held no image')
    },
    elevenlabs: async () => {
    const root = config.url.replace(/\/+$/, '')
    const start = await call(`${root}/v1/flows/image`, { method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ prompt, ...(config.model ? { model_id: config.model } : {}) }) })
    if (!start.ok) return error(start, key)
    const job = await json(start, key)
    const id = job?.generation_id ?? job?.id
    if (typeof id !== 'string' || !id) throw new ImageGenerationError('failed', 'ElevenLabs returned no generation id')
    const interval = options.pollIntervalMs ?? 1000
    while (true) {
      if (options.signal?.aborted) throw options.signal.reason
      const status = await call(`${root}/v1/flows/image/${encodeURIComponent(id)}`, { headers: { 'xi-api-key': key } })
      if (!status.ok) return error(status, key)
      const result = await json(status, key)
      const state = String(result.status ?? result.state ?? '').toLowerCase()
      if (['failed', 'error', 'cancelled', 'canceled'].includes(state))
        throw new ImageGenerationError('failed', scrub(result.error ?? result.message ?? `ElevenLabs job ${state}`, key))
      if (['completed', 'complete', 'succeeded', 'success'].includes(state)) {
        const imageUrl = result.image_url ?? result.url ?? result.image?.url ?? result.output?.url
        const encoded = result.image_base64 ?? result.b64_json ?? result.image?.base64
        if (typeof encoded === 'string') {
          if (encoded.length > Math.ceil(maxResponseSize * 4 / 3)) throw new ImageGenerationError('failed', 'The image is too large')
          return { data: Buffer.from(encoded, 'base64'), mime: '' }
        }
        if (typeof imageUrl !== 'string' || !/^https?:\/\//i.test(imageUrl)) throw new ImageGenerationError('failed', 'ElevenLabs returned no image')
        const image = await call(imageUrl)
        if (!image.ok) throw new ImageGenerationError('failed', `The image link answered ${image.status}`)
        return { data: await readBounded(image), mime: mime(image) }
      }
      await delay(options.signal, interval)
    }
    },
  }
  const adapter = adapters[config.provider]
  if (!adapter) throw new ImageGenerationError('config', `Unknown image provider "${config.provider}"`)
  return adapter()
}
