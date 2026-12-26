import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isStage } from './views.ts'

test('the stage flag is read from the query, wherever it sits', () => {
  assert.equal(isStage('?stage'), true)
  assert.equal(isStage('?x=1&stage'), true)
  assert.equal(isStage('?stage=1'), true)
  assert.equal(isStage(''), false)
  assert.equal(isStage('?staged'), false)
})
