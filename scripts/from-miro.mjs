#!/usr/bin/env node
// Compile a Miro Web SDK board export (JSON) into a Slidev slides.md.
//
// Usage:
//   node scripts/from-miro.mjs <input.json> --deck <slug>
//   node scripts/from-miro.mjs <input.json> --out <path>
//   node scripts/from-miro.mjs <input.json>                 # writes to stdout
//
// Input schema (designed for a Miro Web SDK app to emit):
//
//   {
//     "headmatter": { ...optional overrides for the deck headmatter... },
//     "slides": [
//       { "layout": "cover-classic", "title": "...", "chip": "...", "subtitle": "..." },
//       { "layout": "agenda-rows",   "items": [ { "title": "...", "body": "..." } ] },
//       { "layout": "default", "body": "# A markdown body slide\n\nWith content." }
//     ]
//   }
//
// Each slide is an object whose keys become the slide's frontmatter. The
// optional `body` key holds raw markdown rendered below the frontmatter
// (useful for `layout: default` or one-off content slides).
//
// The compiler does no semantic mapping. The Web SDK app is responsible for
// classifying Miro frames into Syv blocks; this script just emits Slidev
// YAML faithfully.

import { promises as fs } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

const DEFAULT_HEADMATTER = {
  theme: 'syv',
  themeConfig: { preset: 'night' },
  addons: ['@syv/slidev-blocks'],
  title: 'From Miro',
  colorSchema: 'dark',
  fonts: {
    sans: 'Raleway',
    serif: 'Fraunces',
    mono: 'JetBrains Mono',
    provider: 'google',
    fallbacks: false,
    weights: '300,400,500,600,700',
  },
  highlighter: 'shiki',
  transition: 'slide-left',
  aspectRatio: '16/9',
  canvasWidth: 1280,
  drawings: { persist: false },
  defaults: { layout: 'default' },
}

const args = process.argv.slice(2)
const positional = args.filter(a => !a.startsWith('--'))
const flags = Object.fromEntries(
  args
    .filter(a => a.startsWith('--'))
    .map(a => {
      const [key, ...rest] = a.slice(2).split('=')
      return [key, rest.length ? rest.join('=') : true]
    }),
)
// Support `--deck <slug>` (space-separated) as well as `--deck=<slug>`.
for (let i = 0; i < args.length - 1; i++) {
  if (args[i].startsWith('--') && !args[i].includes('=') && !args[i + 1].startsWith('--')) {
    const key = args[i].slice(2)
    flags[key] = args[i + 1]
  }
}

const inputPath = positional[0]

function usage() {
  console.error('Usage: node scripts/from-miro.mjs <input.json> [--deck <slug>] [--out <path>]')
  process.exit(1)
}

if (!inputPath) usage()

const raw = await fs.readFile(inputPath, 'utf8')
let data
try {
  data = JSON.parse(raw)
} catch (e) {
  console.error(`Invalid JSON in ${inputPath}: ${e.message}`)
  process.exit(1)
}

if (!data || !Array.isArray(data.slides)) {
  console.error('Input JSON must have a "slides" array. See header comment for schema.')
  process.exit(1)
}

const headmatter = { ...DEFAULT_HEADMATTER, ...(data.headmatter ?? {}) }
const out = renderDeck(headmatter, data.slides)

if (flags.deck) {
  const target = path.join(repoRoot, 'presentations', String(flags.deck), 'slides.md')
  await fs.writeFile(target, out)
  console.log(`Wrote ${path.relative(repoRoot, target)} (${data.slides.length} slides)`)
} else if (flags.out) {
  await fs.writeFile(String(flags.out), out)
  console.log(`Wrote ${flags.out} (${data.slides.length} slides)`)
} else {
  process.stdout.write(out)
}

function renderDeck(head, slides) {
  const parts = []
  parts.push('---\n' + yamlBlock(head) + '---\n')
  for (const slide of slides) {
    parts.push('\n')
    const { body, ...frontmatter } = slide
    parts.push('---\n' + yamlBlock(frontmatter) + '---\n')
    if (body) {
      parts.push('\n' + String(body).replace(/\n*$/, '\n'))
    }
  }
  return parts.join('')
}

function yamlBlock(obj) {
  if (!obj || typeof obj !== 'object') return ''
  return Object.entries(obj).map(([k, v]) => emit(k, v, 0)).join('')
}

function emit(key, value, indent) {
  const pad = '  '.repeat(indent)
  if (value === null || value === undefined) {
    return `${pad}${key}:\n`
  }
  if (Array.isArray(value)) {
    if (value.length === 0) return `${pad}${key}: []\n`
    const lines = [`${pad}${key}:\n`]
    for (const item of value) {
      if (item && typeof item === 'object' && !Array.isArray(item)) {
        const entries = Object.entries(item)
        if (entries.length === 0) {
          lines.push(`${pad}  - {}\n`)
          continue
        }
        const [firstK, firstV] = entries[0]
        lines.push(`${pad}  - ${renderInlineKV(firstK, firstV, indent + 2)}`)
        for (const [k, v] of entries.slice(1)) {
          lines.push(emit(k, v, indent + 2))
        }
      } else {
        lines.push(`${pad}  - ${scalar(item)}\n`)
      }
    }
    return lines.join('')
  }
  if (typeof value === 'object') {
    const entries = Object.entries(value)
    if (entries.length === 0) return `${pad}${key}: {}\n`
    return `${pad}${key}:\n` + entries.map(([k, v]) => emit(k, v, indent + 1)).join('')
  }
  return `${pad}${key}: ${scalar(value)}\n`
}

function renderInlineKV(k, v, indent) {
  if (v !== null && typeof v === 'object') {
    // First entry under a list dash gets the key on the dash line,
    // value on subsequent lines.
    if (Array.isArray(v) || Object.keys(v).length > 0) {
      const pad = '  '.repeat(indent)
      let out = `${k}:\n`
      if (Array.isArray(v)) {
        for (const item of v) out += `${pad}- ${scalar(item)}\n`
      } else {
        for (const [kk, vv] of Object.entries(v)) out += emit(kk, vv, indent)
      }
      return out
    }
    return `${k}: ${Array.isArray(v) ? '[]' : '{}'}\n`
  }
  return `${k}: ${scalar(v)}\n`
}

function scalar(v) {
  if (v === null || v === undefined) return '~'
  if (typeof v === 'boolean' || typeof v === 'number') return String(v)
  const s = String(v)
  // Quote strings that look like YAML special values, contain control chars,
  // or have characters that would confuse the parser (':' followed by space,
  // leading '-', '!', '#', '&', '*', '|', '>', '%', '@', '`', or starts with a digit
  // colon-pattern). Always quote times like 09:00.
  const needsQuote = (
    s === '' ||
    /^(true|false|yes|no|null|~|on|off)$/i.test(s) ||
    /^[-!&*|>%@`]/.test(s) ||
    /[:#]\s/.test(s) ||
    /^\s|\s$/.test(s) ||
    /^\d.*:/.test(s) ||
    /\n/.test(s)
  )
  if (needsQuote) {
    return `'${s.replace(/'/g, "''")}'`
  }
  return s
}
