import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classifyOwner, lockedMessage } from './visual-source.ts'

test('text rendered by a slide is source-backed; text rendered by a .vue file is not', () => {
  assert.deepEqual(classifyOwner('/r/presentations/08-10-2026-x/slides.md__slidev_52.md'), { kind: 'slide' })
  assert.deepEqual(classifyOwner('/r/presentations/08-10-2026-x/pages/intro.md__slidev_3.md'), { kind: 'slide' })
  assert.deepEqual(classifyOwner('/r/presentations/08-10-2026-x/components/BackendTrees.vue'), { kind: 'component', file: 'components/BackendTrees.vue' })
  assert.deepEqual(classifyOwner('/r/examples/theme-syv/components/SyvFooter.vue'), { kind: 'component', file: 'examples/theme-syv/components/SyvFooter.vue' })
  assert.deepEqual(classifyOwner('/r/packages/core/components/AudiencePoll.vue'), { kind: 'component', file: 'packages/core/components/AudiencePoll.vue' })
  assert.deepEqual(classifyOwner('/vault/kunder/talk.deck/components/Chart.vue'), { kind: 'component', file: 'components/Chart.vue' })
  assert.deepEqual(classifyOwner(undefined), { kind: 'unknown' })
})

test('a locked notice names the file the text lives in', () => {
  assert.match(lockedMessage(classifyOwner('/r/presentations/d/components/CountUp.vue')), /components\/CountUp\.vue/)
  assert.match(lockedMessage('markdown'), /Markdown/)
})
