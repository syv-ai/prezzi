#!/usr/bin/env node
/**
 * The vendored Slidev CLI, for a deck that lives in a Holi vault rather than
 * in presentations/. Takes Slidev's own arguments:
 *
 *   node bin/holi-slidev.mjs <path>/slides.md --port 3040          # dev server
 *   node bin/holi-slidev.mjs export <path>/slides.md --format png --output <dir>
 *   node bin/holi-slidev.mjs build <path>/slides.md --out <dir>
 *
 * The engine looks for a deck's theme in the deck's own folder unless it runs
 * as a global install, which it decides from the path it was invoked by: one
 * through a node_modules outside the deck (packages/slidev/node/resolver.ts,
 * getRoots). So this runs the CLI by that path, in this process, and the
 * deck's theme and addons (the example `theme: syv`, `@syv/slidev-blocks`, or
 * any theme installed in this checkout) resolve from here.
 */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'
import process from 'node:process'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const cli = join(root, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs')
if (!existsSync(cli) || !existsSync(join(root, 'packages', 'slidev', 'dist'))) {
  console.error('Prezzi is not set up here: run scripts/holi-setup.sh')
  process.exit(1)
}
process.argv = [process.argv[0], cli, ...process.argv.slice(2)]
// import() reads a URL: a plain path fails on Windows, or where it holds # or %.
await import(pathToFileURL(cli).href)
