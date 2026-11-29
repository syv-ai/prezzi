import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareVersions, releaseAction, versionCheck } from './holi-release.mjs'

test('versions compare numerically, and a pre-release before its release', () => {
  assert.ok(compareVersions('0.10.0', '0.9.9') > 0)
  assert.ok(compareVersions('1.0.0-beta', '1.0.0') < 0)
  assert.ok(compareVersions('1.0.0-alpha', '1.0.0-beta') < 0)
  assert.equal(compareVersions('0.3.0', '0.3.0'), 0)
})

test('main tags a new version, skips one already tagged, and refuses to go back', () => {
  const tags = ['v0.1.0', 'v0.2.0', 'v0.2.1', 'not-a-release']
  assert.deepEqual(releaseAction('0.3.0', tags), { action: 'tag', tag: 'v0.3.0' })
  assert.deepEqual(releaseAction('0.2.1', tags), { action: 'none', tag: 'v0.2.1' })
  assert.deepEqual(releaseAction('0.1.0', []), { action: 'tag', tag: 'v0.1.0' })
  assert.throws(() => releaseAction('0.2.0-fix', tags), /older than the released v0\.2\.1/)
  assert.throws(() => releaseAction('0.3', tags), /not semver/)
})

test('a PR warns when shipped files change without a bump', () => {
  assert.equal(versionCheck('0.2.1', '0.2.1', ['packages/core/styles/index.css']).length, 1)
  assert.equal(versionCheck('0.2.1', '0.2.1', ['examples/theme-syv/styles/tokens.css']).length, 1)
  assert.equal(versionCheck('0.2.1', '0.2.1', ['holi/skills/using-prezzi/SKILL.md']).length, 1)
  assert.deepEqual(versionCheck('0.2.1', '0.2.1', ['presentations/08-10-2026-x/slides.md', 'docs/a.md', 'README.md']), [])
  assert.deepEqual(versionCheck('0.2.1', '0.3.0', ['packages/cli/lib/main.mjs']), [])
  assert.throws(() => versionCheck('0.3.0', '0.2.9', []), /back to 0\.2\.9/)
})
