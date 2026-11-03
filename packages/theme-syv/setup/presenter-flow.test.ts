import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isEndSlide } from './presenter-flow.ts'

test('end slide: the first layout end, else the last slide', () => {
  const marked = [undefined, 'end', 'default', 'end']
  assert.deepEqual([1, 2, 3, 4].map(no => isEndSlide(no, marked)), [false, true, false, false])
  const unmarked = [undefined, 'default']
  assert.deepEqual([1, 2].map(no => isEndSlide(no, unmarked)), [false, true])
  assert.equal(isEndSlide(1, []), false)
})
