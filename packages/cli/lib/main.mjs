import { parseArgs } from 'node:util'
import { log } from '@clack/prompts'
import { buildDeck, exportDeck, newDeck, startDeck } from './actions.mjs'
import { deckAt, findDeck, listDecks } from './decks.mjs'
import { interactive } from './interactive.mjs'
import { readJoinConfig } from './join-config.mjs'
import { isAttachedRunning, openInBrowser, ServerRegistry } from './processes.mjs'
import { findRepoRoot, repoPaths } from './repo.mjs'
import { simulate } from './simulate.mjs'

const HELP = `prezzi — run, export, build and scaffold Slidev decks with the prezzi editor

Usage
  prezzi                     interactive menu (needs a terminal; prints this help otherwise)
  prezzi dev <deck>          run the deck's dev server until Ctrl+C
  prezzi export <deck>       export the deck to a file (see Export)
  prezzi build <deck>        static site for hosting, into the deck's dist/
  prezzi new [name]          scaffold presentations/DD-MM-YYYY-<name> (today's date)
  prezzi audience simulate <code>
                             fake phones answering an audience session (rehearsal)
  prezzi help                this help (also -h, --help)

<deck>
  A directory name under presentations/ or a unique part of one, e.g. "demo"
  for 29-11-2026-prezzi-demo. An unknown or ambiguous name fails and lists
  the decks.
  Or a path to any deck folder or its slides.md, such as a Holi vault's
  prezzis/talk.deck: it runs on this checkout's theme and blocks, and outputs
  land in that folder unless --output says otherwise.

dev
  --no-open                  do not open the browser
  Picks a free port from 3040 up and prints the URL. Runs in the foreground:
  the server stops when prezzi exits.

export
  --format pdf|png|pptx|html default pdf
      pdf    one PDF, one page per slide         -> <deck>/slides-export.pdf
      png    one image per slide, 2560x1440      -> <deck>/slides-export/1.png, 2.png, ...
      pptx   PowerPoint, each slide one image,   -> <deck>/slides-export.pptx
             with its speaker notes. For whoever needs a .pptx: the
             slides cannot be edited in PowerPoint.
      html   one self-contained .html file       -> <deck>/slides-export.html
             Opens from disk in any browser (double-click, email it, put it
             in a shared drive) and keeps click steps, transitions and
             animated components. Images are scaled to 2560px and
             re-encoded, so expect roughly 10-25 MB. Fonts come from Google
             Fonts, so offline it falls back to system fonts.
  --output <path>            write here instead (a directory for png)
  --with-clicks              pdf/png/pptx: a page per click step instead of per slide
  --range <slides>           pdf/png/pptx: only these slides, e.g. 3-10 or 1,4,7-9
  --without-notes            html: leave speaker notes out of the file
  pdf, png and pptx are static: animations are lost. Use html to share a deck
  as it is presented. Exported files are gitignored.

build
  Hostable single-page app in <deck>/dist/ (history routing, so it must be
  served by a web server, not opened from disk; use export --format html for that).

new
  [name]                     words (\"Launch review\") or kebab-case; a full DD-MM-YYYY-<name>
                             sets another date; default: a random adjective-noun
  --title <t>                default: the name as typed, or a kebab name in title case
  --subtitle <s>             default: none
  --theme <name>             a Slidev theme ("seriph", "syv") or package; default: default.
                             A theme that ships template/slides.md starts the deck from it
  --yes, -y                  take defaults instead of prompting
  Prompts for anything not given when on a terminal, unless --yes. Runs
  pnpm install afterwards so the deck is a workspace. Next: prezzi dev <name>.

audience simulate <code>
  --phones <n>               how many phones, default 30
  --server <url>             the join server, default from ~/.config/prezzi/config.json
                             or PREZZI_JOIN_URL
  Joins room <code> (shown in presenter view, or in the nav bar after "Test with
  phone") with fake phones that answer every question at random, a few seconds
  apart, until Ctrl+C. For rehearsing; once live, their answers count.

Behaviour
  Checkout   Inside a prezzi checkout or worktree, its decks and engine are
             used; elsewhere, the checkout prezzi is linked from.
  Setup      Before dev/export/build: runs pnpm install if the deck is not
             linked, and pnpm engine:build if the vendored engine is not built.
  Output     Progress goes to stdout; Slidev's own output is shown as it runs.
  Exit code  0 on success, 1 on any error (message on stderr), 130 on Ctrl+C.
             Unknown flags are errors.

Examples
  prezzi export demo --format html
  prezzi export demo --format pdf --with-clicks --output ~/Desktop/demo.pdf
  prezzi export demo --format png --range 3-5 --output /tmp/check
  prezzi export ~/vault/talks/launch.deck --format pptx
  prezzi new "Launch review" --subtitle "Q3" --theme syv --yes`

const OPTIONS = {
  'title': { type: 'string' },
  'subtitle': { type: 'string' },
  'theme': { type: 'string' },
  'yes': { type: 'boolean', short: 'y' },
  'format': { type: 'string' },
  'output': { type: 'string' },
  'with-clicks': { type: 'boolean' },
  'range': { type: 'string' },
  'without-notes': { type: 'boolean' },
  'no-open': { type: 'boolean' },
  'phones': { type: 'string' },
  'server': { type: 'string' },
  'help': { type: 'boolean', short: 'h' },
}

export async function main(argv) {
  // `pnpm new -- …` forwards the `--`; without this, parseArgs would read every flag after it as text.
  const args = argv[0] === '--' ? argv.slice(1) : argv
  const { values, positionals } = parseArgs({ args, options: OPTIONS, allowPositionals: true })
  const [command, target] = positionals
  if (values.help || command === 'help') {
    console.log(HELP)
    return
  }
  // Needs no checkout: it only talks to a join server.
  if (command === 'audience')
    return audience(positionals.slice(1), values)

  const ctx = { paths: repoPaths(findRepoRoot()), servers: new ServerRegistry() }
  // Servers are ours: whatever ends this process ends them too.
  process.on('exit', () => ctx.servers.killAll())
  process.on('SIGINT', () => {
    if (!isAttachedRunning())
      process.exit(130)
  })
  process.on('SIGTERM', () => process.exit(143))
  process.on('SIGHUP', () => process.exit(129))

  const deck = () => {
    if (!target)
      throw new Error(`Usage: prezzi ${command} <deck>`)
    return deckAt(target) ?? findDeck(listDecks(ctx.paths.presentations), target)
  }

  switch (command) {
    case undefined:
      if (!process.stdin.isTTY) {
        console.log(HELP)
        return
      }
      return interactive(ctx)
    case 'dev':
      return devForeground(ctx, deck(), { open: !values['no-open'] })
    case 'new': {
      const created = await newDeck(ctx, {
        name: target,
        title: values.title,
        subtitle: values.subtitle,
        theme: values.theme,
        ask: process.stdin.isTTY && !values.yes,
      })
      if (created)
        log.info(`Next: prezzi dev ${created.name}`)
      return
    }
    case 'export':
      await exportDeck(ctx, deck(), {
        format: values.format,
        output: values.output,
        withClicks: values['with-clicks'],
        withoutNotes: values['without-notes'],
        range: values.range,
      })
      return
    case 'build':
      await buildDeck(ctx, deck())
      return
    default:
      throw new Error(`Unknown command "${command}"\n\n${HELP}`)
  }
}

async function audience([sub, code], values) {
  if (sub !== 'simulate' || !code)
    throw new Error('Usage: prezzi audience simulate <code> [--phones N] [--server URL]')
  const server = values.server ?? (await readJoinConfig())?.url
  if (!server)
    throw new Error('No join server: pass --server, or set it in ~/.config/prezzi/config.json or PREZZI_JOIN_URL')
  const phones = values.phones === undefined ? 30 : Number(values.phones)
  if (!Number.isInteger(phones) || phones < 1 || phones > 500)
    throw new Error('--phones takes a whole number from 1 to 500')
  const stop = new AbortController()
  process.on('SIGINT', () => stop.abort())
  log.info(`${phones} phones joining ${code.toUpperCase()} on ${server}. Ctrl+C stops them.`)
  await simulate({ server, code, phones, signal: stop.signal, log: line => console.log(line) })
}

async function devForeground(ctx, deck, { open }) {
  let ready = false
  const server = await startDeck(ctx, deck, { onLog: line => ready && console.log(line) })
  ready = true
  if (open)
    openInBrowser(server.url)
  log.info('Ctrl+C stops it.')
  // Exit with the server; Ctrl+C is handled by the SIGINT handler above.
  await new Promise(resolve => setInterval(() => server.exited && resolve(), 500))
  throw new Error(`Slidev stopped (${server.exitCode})`)
}
