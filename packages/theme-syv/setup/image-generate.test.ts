import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { generateImage, ImageGenerationError } from './image-generate.ts'

const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg==', 'base64')
const hf = { provider: 'huggingface', url: 'https://router.huggingface.co/hf-inference/models/{model}', key: 'hf_secret', model: 'Tongyi-MAI/Z-Image-Turbo' }
const openai = { provider: 'openai', url: 'http://localhost:9000/v1', key: 'sk-secret', model: 'gpt-image-1' }
const elevenlabs = { provider: 'elevenlabs', url: 'https://api.elevenlabs.io', key: 'el-secret', model: '' }

type Call = { url: string; init: RequestInit }
function fake(...answers: Array<Response | Error>) {
  const calls: Call[] = []
  const fetch = (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init })
    const answer = answers.shift()
    if (!answer) throw new Error('unexpected call')
    if (answer instanceof Error) throw answer
    return answer
  }) as unknown as typeof globalThis.fetch
  return { fetch, calls }
}

async function failure(promise: Promise<unknown>) {
  try { await promise } catch (error) {
    assert.ok(error instanceof ImageGenerationError, String(error))
    return error
  }
  throw new Error('expected a failure')
}

describe('Hugging Face inference', () => {
  it('posts { inputs } to the model url with the key and returns the bytes', async () => {
    const { fetch, calls } = fake(new Response(png, { headers: { 'content-type': 'image/png' } }))
    const result = await generateImage('a harbour at dawn', hf, { fetch })
    assert.deepEqual(result, { data: png, mime: 'image/png' })
    assert.equal(calls[0].url, 'https://router.huggingface.co/hf-inference/models/Tongyi-MAI/Z-Image-Turbo')
    assert.equal(calls[0].init.method, 'POST')
    assert.equal((calls[0].init.headers as Record<string, string>).authorization, 'Bearer hf_secret')
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), { inputs: 'a harbour at dawn' })
  })

  it('maps provider statuses to reasons and never repeats the key', async () => {
    for (const [status, reason] of [[401, 'credentials'], [403, 'credentials'], [404, 'model'], [429, 'rate-limit'], [400, 'refused'], [503, 'unavailable'], [504, 'timeout'], [418, 'failed']] as const) {
      const { fetch } = fake(new Response(JSON.stringify({ error: `bad token hf_secret (${status})` }), { status, headers: { 'content-type': 'application/json' } }))
      const error = await failure(generateImage('x', hf, { fetch }))
      assert.equal(error.reason, reason, String(status))
      assert.equal(error.detail.includes('hf_secret'), false)
      assert.match(error.detail, new RegExp(`bad token … \\(${status}\\)`))
    }
  })

  it('treats a JSON answer with 200 as a failure, not an image', async () => {
    const { fetch } = fake(new Response(JSON.stringify({ error: 'Model is loading' }), { headers: { 'content-type': 'application/json' } }))
    const error = await failure(generateImage('x', hf, { fetch }))
    assert.equal(error.reason, 'failed')
    assert.equal(error.detail, 'Model is loading')
  })
})

describe('OpenAI-compatible images API', () => {
  it('posts to <url>/images/generations and decodes b64_json', async () => {
    const { fetch, calls } = fake(Response.json({ data: [{ b64_json: png.toString('base64') }] }))
    const result = await generateImage('a fox', openai, { fetch })
    assert.deepEqual(result.data, png)
    assert.equal(calls[0].url, 'http://localhost:9000/v1/images/generations')
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), { model: 'gpt-image-1', prompt: 'a fox', n: 1 })
    assert.equal((calls[0].init.headers as Record<string, string>).authorization, 'Bearer sk-secret')
  })

  it('fetches a url answer without the key, and omits model and key when there are none', async () => {
    const { fetch, calls } = fake(
      Response.json({ data: [{ url: 'https://cdn.test/fox.png' }] }),
      new Response(png, { headers: { 'content-type': 'image/png' } }),
    )
    const result = await generateImage('a fox', { ...openai, url: 'http://local/v1/images/generations', key: '', model: '' }, { fetch })
    assert.deepEqual(result, { data: png, mime: 'image/png' })
    assert.equal(calls[0].url, 'http://local/v1/images/generations')
    assert.deepEqual(JSON.parse(String(calls[0].init.body)), { prompt: 'a fox', n: 1 })
    assert.equal('authorization' in (calls[0].init.headers as object), false)
    assert.equal(calls[1].url, 'https://cdn.test/fox.png')
    assert.equal(calls[1].init.headers, undefined)
  })

  it('fails on an answer without an image, and on a refused prompt with the provider\'s words', async () => {
    assert.equal((await failure(generateImage('x', openai, fake(Response.json({ data: [] })) ))).reason, 'failed')
    const refused = await failure(generateImage('x', openai, fake(Response.json({ error: { message: 'Your request was rejected by the safety system' } }, { status: 400 }))))
    assert.equal(refused.reason, 'refused')
    assert.equal(refused.detail, 'Your request was rejected by the safety system')
  })
})

describe('ElevenLabs image flows', () => {
  it('starts a job with xi-api-key, polls until complete, then fetches its image', async () => {
    const { fetch, calls } = fake(
      Response.json({ generation_id: 'job/1' }),
      Response.json({ status: 'pending' }),
      Response.json({ status: 'completed', image_url: 'https://cdn.test/image.png' }),
      new Response(png, { headers: { 'content-type': 'image/png' } }),
    )
    const result = await generateImage('a fox', elevenlabs, { fetch, pollIntervalMs: 0 })
    assert.deepEqual(result, { data: png, mime: 'image/png' })
    assert.equal(calls[0].url, 'https://api.elevenlabs.io/v1/flows/image')
    assert.equal((calls[0].init.headers as Record<string, string>)['xi-api-key'], 'el-secret')
    assert.equal(calls[1].url, 'https://api.elevenlabs.io/v1/flows/image/job%2F1')
    assert.equal((calls[1].init.headers as Record<string, string>)['xi-api-key'], 'el-secret')
    assert.equal(calls[3].init.headers, undefined)
  })

  it('reports failed and remotely cancelled jobs, and cancels polling promptly', async () => {
    const failed = await failure(generateImage('x', elevenlabs, { fetch: fake(Response.json({ id: 'j' }), Response.json({ status: 'failed', error: 'bad el-secret' })).fetch }))
    assert.equal(failed.reason, 'failed')
    assert.equal(failed.detail.includes('el-secret'), false)
    const cancelled = await failure(generateImage('x', elevenlabs, { fetch: fake(Response.json({ id: 'j' }), Response.json({ status: 'cancelled' })).fetch }))
    assert.equal(cancelled.reason, 'failed')
    const controller = new AbortController()
    const { fetch } = fake(Response.json({ id: 'j' }), Response.json({ status: 'pending' }))
    const running = generateImage('x', elevenlabs, { fetch, signal: controller.signal, pollIntervalMs: 10000 })
    setTimeout(() => controller.abort(new DOMException('cancelled', 'AbortError')), 5)
    await assert.rejects(running, { name: 'AbortError' })
  })
})

describe('any provider', () => {
  it('reports missing or broken config before calling anything', async () => {
    const { fetch, calls } = fake()
    assert.equal((await failure(generateImage('x', null, { fetch }))).reason, 'not-configured')
    assert.equal((await failure(generateImage('x', { ...hf, problem: 'Unknown image provider "y"' }, { fetch }))).reason, 'config')
    assert.equal((await failure(generateImage('x', { ...hf, provider: 'y' }, { fetch }))).reason, 'config')
    assert.equal(calls.length, 0)
  })

  it('turns a network error into unavailable, a timeout into timeout, and lets a cancel through', async () => {
    const down = await failure(generateImage('x', hf, fake(new TypeError('fetch failed'))))
    assert.equal(down.reason, 'unavailable')
    const late = await failure(generateImage('x', hf, fake(new DOMException('timed out', 'TimeoutError'))))
    assert.equal(late.reason, 'timeout')
    await assert.rejects(generateImage('x', hf, fake(new DOMException('aborted', 'AbortError'))), { name: 'AbortError' })
  })

  it('enforces the response cap while streaming, despite a missing content length', async () => {
    let cancelled = false
    const body = new ReadableStream<Uint8Array>({
      start(controller) { controller.enqueue(new Uint8Array(10 * 1024 * 1024)); controller.enqueue(new Uint8Array(10 * 1024 * 1024)) },
      cancel() { cancelled = true },
    })
    const response = new Response(body)
    const error = await failure(generateImage('x', hf, { fetch: fake(response).fetch }))
    assert.equal(error.reason, 'failed')
    assert.equal(cancelled, true)
  })

  it('passes the signal to the provider call', async () => {
    const { fetch, calls } = fake(new Response(png, { headers: { 'content-type': 'image/png' } }))
    const signal = new AbortController().signal
    await generateImage('x', hf, { fetch, signal })
    assert.equal(calls[0].init.signal, signal)
  })
})
