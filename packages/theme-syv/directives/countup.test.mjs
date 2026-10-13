import { test } from 'node:test'
import assert from 'node:assert/strict'
import { easeInOut, parseCount } from './countup.ts'

test('a count keeps the text around the number and its Danish format', () => {
  const stat = parseCount('6.214')
  assert.equal(stat.value, 6214)
  assert.equal(stat.format(6214), '6.214')
  assert.equal(stat.format(0), '0')
  const share = parseCount('ca. 42 %')
  assert.equal(share.value, 42)
  assert.equal(share.format(21), 'ca. 21 %')
  const decimal = parseCount('3,5x')
  assert.equal(decimal.value, 3.5)
  assert.equal(decimal.format(1.25), '1,3x')
  assert.equal(parseCount('6214').format(6214), '6214')
})

test('text without exactly one number is left alone', () => {
  assert.equal(parseCount('ingen tal'), null)
  assert.equal(parseCount('2 af 3'), null)
})

test('the count starts at 0 and lands on the final value', () => {
  assert.equal(easeInOut(0), 0)
  assert.equal(easeInOut(1), 1)
})
