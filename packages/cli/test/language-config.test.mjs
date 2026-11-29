import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { test } from 'node:test'
import { readLanguage } from '../lib/language-config.mjs'

async function home(config) {
  const dir = await mkdtemp(path.join(tmpdir(), 'prezzi-home-'))
  if (config !== undefined) {
    await mkdir(path.join(dir, '.config', 'prezzi'), { recursive: true })
    await writeFile(path.join(dir, '.config', 'prezzi', 'config.json'), typeof config === 'string' ? config : JSON.stringify(config))
  }
  return dir
}

test('PREZZI_LANGUAGE wins over the config file, trimmed and lowercased', async () => {
  const dir = await home({ language: 'en' })
  assert.equal(await readLanguage({ PREZZI_LANGUAGE: ' DA ' }, dir), 'da')
  await rm(dir, { recursive: true })
})

test('the config file gives `language` when the env has none', async () => {
  const dir = await home({ language: 'Da' })
  assert.equal(await readLanguage({}, dir), 'da')
  assert.equal(await readLanguage({ PREZZI_LANGUAGE: '  ' }, dir), 'da')
  await rm(dir, { recursive: true })
})

test('no file, invalid JSON, or no usable `language` gives null', async () => {
  const dirs = await Promise.all([home(), home('{ not json'), home({ image: {} }), home({ language: 42 }), home({ language: '' })])
  for (const dir of dirs) assert.equal(await readLanguage({}, dir), null)
  await Promise.all(dirs.map(dir => rm(dir, { recursive: true })))
})
