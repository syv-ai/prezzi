import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { DEFAULT_HF_MODEL, readImageConfig } from '../lib/image-config.mjs'

async function home(config) {
  const dir = await mkdtemp(path.join(tmpdir(), 'prezzi-home-'))
  if (config !== undefined) {
    await mkdir(path.join(dir, '.config', 'prezzi'), { recursive: true })
    await writeFile(path.join(dir, '.config', 'prezzi', 'config.json'), typeof config === 'string' ? config : JSON.stringify(config))
  }
  return dir
}

test('nothing set, an unreadable file or a file without an image section is not configured', async () => {
  const none = await home()
  const bad = await home('{ not json')
  const other = await home({ join: { url: 'https://join.example.com', token: 't' } })
  const empty = await home({ image: { model: 'only/a-model' } })
  for (const dir of [none, bad, other, empty]) {
    assert.equal(await readImageConfig({}, dir), null)
    await rm(dir, { recursive: true })
  }
})

test('a key alone means Hugging Face with the default model', async () => {
  const dir = await home({ image: { key: 'hf_secret' } })
  assert.deepEqual(await readImageConfig({}, dir), {
    provider: 'huggingface',
    url: 'https://router.huggingface.co/hf-inference/models/{model}',
    key: 'hf_secret',
    model: DEFAULT_HF_MODEL,
  })
  assert.equal(DEFAULT_HF_MODEL, 'Tongyi-MAI/Z-Image-Turbo')
  await rm(dir, { recursive: true })
})

test('an OpenAI-compatible provider keeps its url and model, and has no default model', async () => {
  const dir = await home({ image: { provider: 'openai-compatible', url: 'http://localhost:9000/v1/', key: 'k', model: 'flux' } })
  assert.deepEqual(await readImageConfig({}, dir), { provider: 'openai', url: 'http://localhost:9000/v1', key: 'k', model: 'flux' })
  const bare = await home({ image: { provider: 'OpenAI', key: 'k' } })
  assert.deepEqual(await readImageConfig({}, bare), { provider: 'openai', url: 'https://api.openai.com/v1', key: 'k', model: '' })
  await rm(dir, { recursive: true }); await rm(bare, { recursive: true })
})

test('ElevenLabs uses its async image-flow endpoint', async () => {
  const dir = await home({ image: { provider: 'elevenlabs', key: 'el-secret' } })
  assert.deepEqual(await readImageConfig({}, dir), {
    provider: 'elevenlabs', url: 'https://api.elevenlabs.io', key: 'el-secret', model: '',
  })
  await rm(dir, { recursive: true })
})

test('env alone works, and env overrides the file field by field', async () => {
  const none = await home()
  assert.deepEqual(await readImageConfig({ PREZZI_IMAGE_PROVIDER: 'openai', PREZZI_IMAGE_URL: 'http://127.0.0.1:1234', PREZZI_IMAGE_KEY: ' e ' }, none),
    { provider: 'openai', url: 'http://127.0.0.1:1234', key: 'e', model: '' })
  const dir = await home({ image: { provider: 'hf', key: 'file', model: 'a/b' } })
  assert.deepEqual(await readImageConfig({ PREZZI_IMAGE_KEY: 'env' }, dir),
    { provider: 'huggingface', url: 'https://router.huggingface.co/hf-inference/models/{model}', key: 'env', model: 'a/b' })
  assert.equal((await readImageConfig({ PREZZI_IMAGE_MODEL: 'c/d', PREZZI_IMAGE_URL: 'https://x.test/{model}' }, dir)).url, 'https://x.test/{model}')
  assert.equal((await readImageConfig({ PREZZI_IMAGE_MODEL: 'c/d' }, dir)).model, 'c/d')
  await rm(none, { recursive: true }); await rm(dir, { recursive: true })
})

test('an unknown provider or a url that is not http(s) is reported, not guessed', async () => {
  const unknown = await home({ image: { provider: 'midjourney', key: 'k' } })
  assert.match((await readImageConfig({}, unknown)).problem, /Unknown image provider "midjourney"/)
  const ftp = await home({ image: { url: 'ftp://images.test', key: 'k' } })
  assert.match((await readImageConfig({}, ftp)).problem, /not an http\(s\) address/)
  const bare = await home({ image: { provider: 'openai', url: 'images.test/v1' } })
  assert.equal((await readImageConfig({}, bare)).url, 'https://images.test/v1')
  for (const dir of [unknown, ftp, bare]) await rm(dir, { recursive: true })
})
