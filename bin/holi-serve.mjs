#!/usr/bin/env node
/**
 * Holi's way into a deck (holi-plugin.json): serve one slides.md that lives in
 * a Holi vault, not in presentations/, with this checkout's engine, theme and
 * blocks, and the visual editor saving back to that file.
 *
 *   node bin/holi-serve.mjs <path/to/slides.md> --port <port>
 *
 * The engine looks for a deck's theme in the deck's own folder unless it runs
 * as a global install, which it decides from the path it was invoked by: one
 * through a node_modules outside the deck (packages/slidev/node/resolver.ts,
 * getRoots). So this runs the CLI by that path, in this process, and `theme: syv`
 * and `@syv/slidev-blocks` resolve from this checkout's root node_modules.
 */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const [file, ...rest] = process.argv.slice(2)
if (!file || !rest.includes('--port')) {
  console.error('usage: holi-serve <slides.md> --port <port>')
  process.exit(2)
}
const cli = join(root, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs')
if (!existsSync(cli) || !existsSync(join(root, 'packages', 'slidev', 'dist'))) {
  console.error('Prezzi is not set up here: run scripts/holi-setup.sh')
  process.exit(1)
}
process.argv = [process.argv[0], cli, file, ...rest]
await import(cli)
