import { test } from 'node:test'
import assert from 'node:assert/strict'
import { en } from './en.ts'
import { da } from './da.ts'
import { language, languages, resolveLanguage, setLanguage, t } from './index.ts'

/** Every leaf of `messages` as [path, value]. */
const leaves = (messages, prefix = '') => Object.entries(messages).flatMap(([key, value]) =>
  value && typeof value === 'object' ? leaves(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]])

const at = (messages, path) => path.split('.').reduce((node, key) => node?.[key], messages)

/** Sample arguments for function messages: text, a count, a flag. */
const samples = ['x', 2, true]

test('every language has every key of English, with the same kind', () => {
  for (const [name, messages] of Object.entries(languages)) {
    const theirs = new Set(leaves(messages).map(([path]) => path))
    for (const [path, value] of leaves(en)) {
      assert.ok(theirs.has(path), `${name} is missing ${path}`)
      assert.equal(typeof at(messages, path), typeof value, `${name}.${path}`)
    }
    assert.equal(theirs.size, leaves(en).length, `${name} has keys English does not`)
  }
})

test('every message is non-empty text, and every function message returns text', () => {
  for (const messages of Object.values(languages)) {
    for (const [path, value] of leaves(messages)) {
      const text = typeof value === 'function' ? value(...samples.slice(0, value.length)) : value
      assert.equal(typeof text, 'string', path)
      assert.ok(text.trim(), path)
    }
  }
})

test('resolveLanguage prefers the deck, skips unsupported values, ignores case and defaults to English', () => {
  assert.equal(resolveLanguage('da', 'en'), 'da')
  assert.equal(resolveLanguage('en', 'da'), 'en')
  assert.equal(resolveLanguage(undefined, 'da'), 'da')
  assert.equal(resolveLanguage('fr', 'da'), 'da')
  assert.equal(resolveLanguage(42, null, ' DA '), 'da')
  assert.equal(resolveLanguage('EN'), 'en')
  assert.equal(resolveLanguage('constructor', 'toString'), 'en')
  assert.equal(resolveLanguage(), 'en')
  assert.equal(resolveLanguage('fr', null), 'en')
})

test('setLanguage switches the live `t` binding', async () => {
  const live = await import('./index.ts')
  assert.equal(t, en)
  assert.equal(language, 'en')
  setLanguage('da')
  assert.equal(live.t, da)
  assert.equal(live.language, 'da')
  assert.equal(live.t.nav.save.saved, 'Gemt')
  setLanguage('en')
  assert.equal(live.t, en)
  assert.equal(live.language, 'en')
})
