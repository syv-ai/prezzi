import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LIMITS } from '@syv/join/protocol'
import { collapse, fitImages, IMAGE_BUDGET, IMAGE_STEPS } from './audience-content.ts'

test('text is collapsed to single spaces', () => {
  assert.equal(collapse('  Hvad\n   bruger  I\tAI? '), 'Hvad bruger I AI?')
})

test('images step down until they fit the budget, and are dropped if nothing fits', async () => {
  assert.ok(IMAGE_BUDGET < LIMITS.hostScreen)
  const tried: number[] = []
  const shrinking = async (step: (typeof IMAGE_STEPS)[number]) => {
    tried.push(step.size)
    return ['x'.repeat(step.size * 1000)]
  }
  const fitted = await fitImages(shrinking, 800_000)
  assert.deepEqual(tried, [1280, 960, 720])
  assert.equal(fitted[0]!.length, 720_000)
  const nothing = await fitImages(async () => ['x'.repeat(10_000_000)], 800_000)
  assert.deepEqual(nothing, [])
})

test('the first step is used when it already fits', async () => {
  const tried: number[] = []
  await fitImages(async (step) => { tried.push(step.size); return ['small'] })
  assert.deepEqual(tried, [1280])
})
