import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import process from 'node:process'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

// A checkout whose path reads differently as a URL, with an engine that only
// prints how it was invoked, linked into node_modules the way pnpm links it.
function fakeCheckout(root) {
  const engine = join(root, 'packages', 'slidev')
  for (const dir of ['bin', 'node_modules/@slidev', 'packages/slidev/bin', 'packages/slidev/dist'])
    mkdirSync(join(root, dir), { recursive: true })
  for (const launcher of ['holi-serve.mjs', 'holi-slidev.mjs'])
    copyFileSync(fileURLToPath(new URL(`../bin/${launcher}`, import.meta.url)), join(root, 'bin', launcher))
  writeFileSync(join(engine, 'bin', 'slidev.mjs'), 'console.log(JSON.stringify(process.argv.slice(1)))\n')
  // A junction needs no privilege on Windows; elsewhere the type is ignored.
  symlinkSync(engine, join(root, 'node_modules', '@slidev', 'cli'), 'junction')
}

test('the launcher runs the engine by its plain path through node_modules, with the arguments untouched', (t) => {
  const tmp = realpathSync(mkdtempSync(join(tmpdir(), 'holi-slidev-')))
  t.after(() => rmSync(tmp, { recursive: true, force: true }))
  const root = join(tmp, 'prezzi #1 %20 ø')
  fakeCheckout(root)

  const cli = join(root, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs')
  const slides = join(root, 'vault', 'a.deck', 'slides.md')
  const out = join(root, 'out')
  for (const [launcher, ...args] of [
    ['holi-serve.mjs', slides, '--port', '3040'],
    ['holi-slidev.mjs', 'export', slides, '--format', 'png', '--output', out],
    ['holi-slidev.mjs', 'build', slides, '--out', out],
  ]) {
    const run = spawnSync(process.execPath, [join(root, 'bin', launcher), ...args], { encoding: 'utf8', timeout: 30_000 })
    assert.equal(run.status, 0, run.stderr)
    assert.equal(run.stdout, `${JSON.stringify([cli, ...args])}\n`)
  }
})
