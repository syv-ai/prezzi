import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isStage, viewUrl } from './views.ts'

const origin = 'http://localhost:3040'

test('each view opens at the slide the presenter is on', () => {
  assert.equal(viewUrl('presenter', 4, origin, '/'), 'http://localhost:3040/presenter/4')
  assert.equal(viewUrl('stage', 4, origin, '/'), 'http://localhost:3040/4?stage')
  assert.equal(viewUrl('notes', 4, origin, '/'), 'http://localhost:3040/notes')
})

test('a deck served under a base path keeps it', () => {
  assert.equal(viewUrl('presenter', 2, origin, '/deck/'), 'http://localhost:3040/deck/presenter/2')
  assert.equal(viewUrl('stage', 2, origin, '/deck'), 'http://localhost:3040/deck/2?stage')
})

test('the stage flag is read from the query, wherever it sits', () => {
  assert.equal(isStage('?stage'), true)
  assert.equal(isStage('?x=1&stage'), true)
  assert.equal(isStage('?stage=1'), true)
  assert.equal(isStage(''), false)
  assert.equal(isStage('?staged'), false)
})
