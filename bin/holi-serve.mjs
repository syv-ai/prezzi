#!/usr/bin/env node
/**
 * What Holi runs for each deck it opens (holi-plugin.json): the deck's dev
 * server, with the visual editor saving back to its slides.md.
 *
 *   node bin/holi-serve.mjs <path>/slides.md --port <port>
 */
import process from 'node:process'

const [file, ...rest] = process.argv.slice(2)
if (!file || !rest.includes('--port')) {
  console.error('usage: holi-serve <slides.md> --port <port>')
  process.exit(2)
}
await import('./holi-slidev.mjs')
