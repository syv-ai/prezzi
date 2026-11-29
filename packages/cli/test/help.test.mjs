import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const bin = fileURLToPath(new URL('../bin/prezzi.mjs', import.meta.url))

test('prezzi --help loads the whole CLI and documents every command', () => {
  const result = spawnSync(process.execPath, [bin, '--help'], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  for (const command of ['prezzi dev', 'prezzi export', 'prezzi build', 'prezzi new', 'prezzi audience simulate', '--theme'])
    assert.match(result.stdout, new RegExp(command.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')))
})

test('a leading `--` from `pnpm new -- …` does not turn flags into text', () => {
  const result = spawnSync(process.execPath, [bin, '--', '--help'], { encoding: 'utf8' })
  assert.equal(result.status, 0, result.stderr)
  assert.match(result.stdout, /prezzi new/)
})
