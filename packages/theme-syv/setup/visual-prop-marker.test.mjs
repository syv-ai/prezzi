import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatMarker, parseMarker } from './visual-prop-marker.ts'

test('a marker is a prop name, kebab or camel, optionally with a list index', () => {
  assert.deepEqual(parseMarker('label'), { prop: 'label' })
  assert.deepEqual(parseMarker('step-label'), { prop: 'stepLabel' })
  assert.deepEqual(parseMarker('steps.2'), { prop: 'steps', index: 2 })
  assert.equal(parseMarker('steps[2]'), undefined)
  assert.equal(parseMarker(''), undefined)
  assert.equal(formatMarker({ prop: 'steps', index: 2 }), 'steps.2')
  assert.equal(formatMarker(parseMarker('step-label')), 'stepLabel')
})
