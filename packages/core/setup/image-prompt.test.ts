import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createImagePrompt, failureMessage } from './image-prompt.ts'
import { setLanguage } from '../i18n/index.ts'

const url = `/uploads/${'a'.repeat(32)}.png`

function server(...answers: Array<() => Promise<Response>>) {
  const calls: { url: string; method: string; signal?: AbortSignal | null }[] = []
  const fetch = (async (target: string, init: RequestInit = {}) => {
    calls.push({ url: target, method: init.method ?? 'GET', signal: init.signal })
    if ((init.method ?? 'GET') === 'DELETE') return Response.json({})
    if (init.method === 'HEAD') return new Response(null, { status: 200 })
    const answer = answers.shift()
    if (!answer) throw new Error('unexpected call')
    return answer()
  }) as unknown as typeof globalThis.fetch
  return { fetch, calls }
}

describe('image from prompt in the nav', () => {
  it('generates, then inserts the image as the prompt kind with the prompt as alt text', async () => {
    const { fetch, calls } = server(async () => Response.json({ url }))
    const inserted: unknown[] = []
    const state = createImagePrompt({ fetch, insert: async (kind, input) => { inserted.push([kind, input]) } })
    await state.generate('generated', '  a fox ')
    assert.deepEqual(inserted, [['generated', { url, alt: 'a fox' }]])
    assert.equal(state.phase, 'idle')
    assert.equal(state.url, '')
    assert.deepEqual(calls.map(call => [call.method, call.url]), [['POST', '/__prezzi_image']])
  })

  it('shows a failure with retry; retry generates again', async () => {
    const { fetch } = server(
      async () => Response.json({ reason: 'rate-limit', detail: 'slow down' }, { status: 502 }),
      async () => Response.json({ url }),
    )
    let inserts = 0
    const state = createImagePrompt({ fetch, insert: async () => { inserts++ } })
    await state.generate('generated', 'a fox')
    assert.equal(state.phase, 'failed')
    assert.equal(state.message, `${failureMessage('rate-limit')} (slow down)`)
    assert.equal(inserts, 0)
    await state.retry('generated')
    assert.equal(state.phase, 'idle')
    assert.equal(inserts, 1)
  })

  it('regenerates on retry when orphan cleanup removed the saved image', async () => {
    const calls: string[] = []
    const fetch = (async (_target: string, init: RequestInit = {}) => {
      calls.push(init.method ?? 'GET')
      if (init.method === 'HEAD') return new Response(null, { status: 404 })
      return Response.json({ url })
    }) as unknown as typeof globalThis.fetch
    let fail = true
    let inserts = 0
    const state = createImagePrompt({ fetch, insert: async () => { inserts++; if (fail) throw new Error('lost response') } })
    await state.generate('generated', 'a fox')
    fail = false
    await state.retry('generated')
    assert.deepEqual(calls, ['POST', 'HEAD', 'POST'])
    assert.equal(inserts, 2)
    assert.equal(state.phase, 'idle')
  })

  it('keeps an image that could not be inserted for retry, and removes it when closed', async () => {
    const { fetch, calls } = server(async () => Response.json({ url }))
    let fail = true
    const state = createImagePrompt({ fetch, insert: async () => { if (fail) throw new Error('Elements can only be added to slides written as HTML.') } })
    await state.generate('generated', 'a fox')
    assert.equal(state.phase, 'failed')
    assert.match(state.message, /could not be inserted: Elements can only/)
    assert.equal(state.url, url)
    fail = false
    await state.retry('generated')
    assert.equal(state.phase, 'idle')
    assert.equal(calls.filter(call => call.method === 'POST').length, 1)

    const again = server(async () => Response.json({ url }))
    const other = createImagePrompt({ fetch: again.fetch, insert: async () => { throw new Error('nope') } })
    await other.generate('generated', 'x')
    await other.dismiss()
    assert.equal(other.phase, 'idle')
    assert.equal(again.calls.some(call => call.method === 'DELETE'), false)
  })

  it('cancel aborts the request and inserts nothing, even if the answer was already on its way', async () => {
    let release!: () => void
    const { fetch, calls } = server(() => new Promise<Response>(resolve => { release = () => resolve(Response.json({ url })) }))
    let inserts = 0
    const state = createImagePrompt({ fetch, insert: async () => { inserts++ } })
    const running = state.generate('generated', 'a fox')
    await new Promise(resolve => setTimeout(resolve, 0))
    assert.equal(state.phase, 'generating')
    state.cancel()
    assert.equal(calls[0].signal?.aborted, true)
    assert.equal(state.phase, 'idle')
    release()
    await running
    assert.equal(inserts, 0)
    assert.equal(calls.at(-1)?.method, 'DELETE')
  })

  it('does not insert onto a different slide after a slow generation', async () => {
    let slide = 1
    const { fetch } = server(async () => Response.json({ url }))
    let inserts = 0
    const state = createImagePrompt({ fetch, currentSlide: () => slide, insert: async () => { inserts++ } })
    const original = state.generate('generated', 'a fox')
    slide = 2
    await original
    assert.equal(inserts, 0)
    assert.equal(state.phase, 'failed')
    assert.match(state.message, /switched slides/)
    assert.equal(state.url, url)
  })

  it('does not delete an image when insertion may have committed before rejecting', async () => {
    const { fetch, calls } = server(async () => Response.json({ url }))
    const state = createImagePrompt({ fetch, insert: async () => { throw new Error('lost response') } })
    await state.generate('generated', 'a fox')
    await state.dismiss()
    assert.equal(calls.some(call => call.method === 'DELETE'), false)
  })

  it('names the config file when no model is set up, and reads the server\'s status', async () => {
    assert.match(failureMessage('not-configured', 'ignored'), /No image model is set up\. .*~\/\.config\/prezzi\/config\.json/)
    assert.doesNotMatch(failureMessage('not-configured', 'ignored'), /ignored/)
    setLanguage('da')
    try { assert.match(failureMessage('not-configured'), /^Ingen billedmodel er sat op\. /) } finally { setLanguage('en') }
    const { fetch } = server(async () => Response.json({ configured: false }), async () => { throw new Error('down') })
    const state = createImagePrompt({ fetch, insert: async () => {} })
    assert.deepEqual(await state.check(), { configured: false })
    assert.deepEqual(await state.check(), { configured: false })
  })

  it('a network failure is a failure, not a broken image', async () => {
    const { fetch } = server(async () => { throw new TypeError('Failed to fetch') })
    let inserts = 0
    const state = createImagePrompt({ fetch, insert: async () => { inserts++ } })
    await state.generate('generated', 'x')
    assert.equal(state.phase, 'failed')
    assert.equal(inserts, 0)
  })
})
