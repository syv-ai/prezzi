import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { readJoinConfig } from '../lib/join-config.mjs'

async function home(config) {
  const dir = await mkdtemp(path.join(tmpdir(), 'prezzi-home-'))
  if (config !== undefined) {
    await mkdir(path.join(dir, '.config', 'prezzi'), { recursive: true })
    await writeFile(path.join(dir, '.config', 'prezzi', 'config.json'), typeof config === 'string' ? config : JSON.stringify(config))
  }
  return dir
}

test('the config file gives url and token', async () => {
  const dir = await home({ join: { url: 'https://join.example.com/', token: 't' } })
  assert.deepEqual(await readJoinConfig({}, dir), { url: 'https://join.example.com', token: 't' })
  await rm(dir, { recursive: true })
})

test('env alone works, and env overrides the file field by field', async () => {
  const none = await home()
  assert.deepEqual(await readJoinConfig({ PREZZI_JOIN_URL: 'http://localhost:8080', PREZZI_JOIN_TOKEN: 'dev' }, none), { url: 'http://localhost:8080', token: 'dev' })
  const dir = await home({ join: { url: 'https://join.example.com', token: 'file' } })
  assert.deepEqual(await readJoinConfig({ PREZZI_JOIN_TOKEN: 'env' }, dir), { url: 'https://join.example.com', token: 'env' })
  assert.deepEqual(await readJoinConfig({ PREZZI_JOIN_URL: 'http://x' }, dir), { url: 'http://x', token: 'file' })
  await rm(none, { recursive: true }); await rm(dir, { recursive: true })
})

test('missing, invalid or url-less config is not configured; a url without token keeps an empty token', async () => {
  const none = await home()
  assert.equal(await readJoinConfig({}, none), null)
  const bad = await home('{ not json')
  assert.equal(await readJoinConfig({}, bad), null)
  const noUrl = await home({ join: { token: 't' } })
  assert.equal(await readJoinConfig({}, noUrl), null)
  const noToken = await home({ join: { url: 'https://join.example.com' } })
  assert.deepEqual(await readJoinConfig({}, noToken), { url: 'https://join.example.com', token: '' })
  const bare = await home({ join: { url: 'join.example.com', token: 't' } })
  assert.deepEqual(await readJoinConfig({}, bare), { url: 'https://join.example.com', token: 't' })
  const ftp = await home({ join: { url: 'ftp://join.example.com', token: 't' } })
  assert.equal(await readJoinConfig({}, ftp), null)
  const junk = await home({ join: { url: 'http://exa mple', token: 't' } })
  assert.equal(await readJoinConfig({}, junk), null)
  for (const dir of [none, bad, noUrl, noToken, bare, ftp, junk]) await rm(dir, { recursive: true })
})
