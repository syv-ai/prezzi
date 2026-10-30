import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Comment, Fragment, Text, createVNode, h } from 'vue'
import { hasSlotContent } from './slot-content.ts'

test('a slot of only comments or blank text has no content', () => {
  assert.equal(hasSlotContent(undefined), false)
  assert.equal(hasSlotContent([]), false)
  assert.equal(hasSlotContent([createVNode(Comment, null, ' note '), createVNode(Text, null, '\n  ')]), false)
  assert.equal(hasSlotContent([createVNode(Fragment, null, [createVNode(Comment, null, 'x')])]), false)
})

test('a slot with an element or text has content', () => {
  assert.equal(hasSlotContent([createVNode(Comment, null, 'x'), h('span', 'Title')]), true)
  assert.equal(hasSlotContent([createVNode(Text, null, 'Title')]), true)
  assert.equal(hasSlotContent([createVNode(Fragment, null, [h('b', 'x')])]), true)
})
