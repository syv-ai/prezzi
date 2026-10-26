import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseSync } from '@slidev/parser'
import { AUDIENCE_ID, audienceKinds, audienceMarkup, freshAudienceId } from './audience-markup.ts'
import { applyStructureChange, inspectStructureSource } from './visual-structure.ts'

test('a copied audience component gets a new audience-id and is otherwise unchanged', () => {
  const raw = '<AudiencePoll audience-id="abc123" data-visual-id="x">\n  <h2>Hvad?</h2>\n</AudiencePoll>'
  const fresh = freshAudienceId(raw)
  const id = /audience-id="([^"]+)"/.exec(fresh)[1]
  assert.match(id, AUDIENCE_ID)
  assert.notEqual(id, 'abc123')
  assert.equal(fresh.replace(id, 'abc123'), raw)
})

test('audience components nested in a copied block get new ids too', () => {
  const raw = '<div class="frame-shell"><h1>T</h1><AudiencePoll audience-id="abc123"><ul><li>A</li></ul></AudiencePoll><AudienceQuiz audience-id="def456"></AudienceQuiz></div>'
  const fresh = freshAudienceId(raw)
  const ids = [...fresh.matchAll(/audience-id="([^"]+)"/g)].map(m => m[1])
  assert.equal(ids.length, 2)
  assert.ok(!ids.includes('abc123') && !ids.includes('def456'))
  assert.equal(fresh.replace(/audience-id="[^"]+"/g, ''), raw.replace(/audience-id="[^"]+"/g, ''))
})

test('a component without an audience-id gets one; other markup is left alone', () => {
  assert.match(freshAudienceId('<AudienceQuiz seconds="20"><h2>Q</h2></AudienceQuiz>'), /^<AudienceQuiz audience-id="[a-z0-9]{6}" seconds="20">/)
  assert.equal(freshAudienceId('<p audience-id="abc123">x</p>'), '<p audience-id="abc123">x</p>')
  assert.equal(freshAudienceId('<AudiencePollish audience-id="abc123">x</AudiencePollish>'), '<AudiencePollish audience-id="abc123">x</AudiencePollish>')
})

test('each + menu kind writes its component with an id and plain slot text', () => {
  for (const [kind, { tag }] of Object.entries(audienceKinds)) {
    const markup = audienceMarkup(kind, 'data-visual-inserted="x"', 'left:1%')
    assert.match(markup, new RegExp(`^<${tag} audience-id="[a-z0-9]{6}" data-visual-inserted="x" style="left:1%">`))
    assert.match(markup, new RegExp(`</${tag}>$`))
    assert.match(markup, /<h2>[^<]+<\/h2>/)
  }
  assert.equal(audienceMarkup('quiz', '', '').match(/<li data-correct>/g).length, 1)
})

test('copying an audience component through the editor gives the copy a new id; authored ids still refuse', () => {
  const deck = '---\nlayout: default\n---\n<div class="frame-shell">\n<AudiencePoll audience-id="abc123">\n  <h2>Hvad?</h2>\n  <ul><li>A</li></ul>\n</AudiencePoll>\n</div>\n'
  const receipt = inspectStructureSource(deck, 1, [0, 0], { tag: 'audiencepoll', className: '', text: 'Hvad?A' })
  const copied = applyStructureChange(deck, { action: 'insert', slideNumber: 1, source: receipt, parentPath: [0], index: 1 })
  const ids = [...parseSync(copied, 'slides.md').slides[0].content.matchAll(/audience-id="([^"]+)"/g)].map(m => m[1])
  assert.equal(ids.length, 2)
  assert.equal(ids[0], 'abc123')
  assert.match(ids[1], AUDIENCE_ID)
  assert.notEqual(ids[1], 'abc123')
  const withId = '---\nlayout: default\n---\n<div id="authored">safe</div>\n'
  assert.throws(() => applyStructureChange(withId, { action: 'insert', slideNumber: 1, source: inspectStructureSource(withId, 1, [0]), parentPath: [], index: 1 }), /authored IDs/)
})
