import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { createRenderSource } from './renderSource.ts'

test('entry stamps retain exact snapshot bytes across pending and obsolete compilations', () => {
  const initial = '---\r\n---\r\n<h1>Æble 🌍 e\u0301</h1>\r\n'
  const data = {
    entry: { raw: initial },
    slides: [{ content: '<h1>Æble 🌍 e\u0301</h1>', frontmatter: {}, source: {} }],
    headmatter: {},
  } as any
  const source = createRenderSource(data, true)
  const compiledInitial = source.capture().stamp
  data.slides[0].content = '<h1>Uncommitted editor mutation</h1>'
  assert.equal(source.capture().slides[0].content, '<h1>Æble 🌍 e\u0301</h1>')
  assert.equal(compiledInitial.fingerprint, createHash('sha256').update(Buffer.from(initial)).digest('hex'))
  const next = initial + '<!-- off-slide -->\r\n'
  const newer = next + '\r\n'
  const pending = source.invalidate(next)!
  assert.notEqual(pending.fingerprint, compiledInitial.fingerprint)
  assert.deepEqual(source.capture().stamp, compiledInitial)
  const newest = source.invalidate(newer)!
  data.entry.raw = next
  source.commit()
  assert.deepEqual(source.capture().stamp, compiledInitial)
  data.entry.raw = newer
  source.commit()
  assert.equal(source.capture().stamp.fingerprint, createHash('sha256').update(Buffer.from(newer)).digest('hex'))
  assert.ok(source.capture().stamp.epoch > pending.epoch)
  assert.deepEqual(source.capture().stamp, newest)
  assert.equal(compiledInitial.fingerprint, createHash('sha256').update(Buffer.from(initial)).digest('hex'))
})
