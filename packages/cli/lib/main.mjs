import { parseArgs } from 'node:util'
import { log } from '@clack/prompts'
import { buildDeck, exportDeck, newDeck, startDeck } from './actions.mjs'
import { findDeck, listDecks } from './decks.mjs'
import { interactive } from './interactive.mjs'
import { isAttachedRunning, openInBrowser, ServerRegistry } from './processes.mjs'
import { findRepoRoot, repoPaths } from './repo.mjs'

const HELP = `prezzi — browse and run the Syv.ai decks

Usage
  prezzi                     interactive session: pick decks, start/stop, export
  prezzi dev <deck>          run one deck until Ctrl+C (--no-open to skip the browser)
  prezzi new [name]          scaffold presentations/DD-MM-YYYY-<name>
      --title <t> --subtitle <s> --preset paper|night
      --yes                  take defaults instead of prompting
  prezzi export <deck>       --format pdf|png (default pdf), --output <path>
  prezzi build <deck>        static build into the deck's dist/

<deck> is a directory name under presentations/ or a unique part of one.
Dev servers belong to this process: quitting prezzi stops them.`

const OPTIONS = {
  'title': { type: 'string' },
  'subtitle': { type: 'string' },
  'preset': { type: 'string' },
  'yes': { type: 'boolean', short: 'y' },
  'format': { type: 'string' },
  'output': { type: 'string' },
  'no-open': { type: 'boolean' },
  'help': { type: 'boolean', short: 'h' },
}

export async function main(argv) {
  const { values, positionals } = parseArgs({ args: argv, options: OPTIONS, allowPositionals: true })
  const [command, target] = positionals
  if (values.help || command === 'help') {
    console.log(HELP)
    return
  }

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
    return findDeck(listDecks(ctx.paths.presentations), target)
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
        preset: values.preset,
        ask: process.stdin.isTTY && !values.yes,
      })
      if (created)
        log.info(`Next: prezzi dev ${created.name}`)
      return
    }
    case 'export':
      await exportDeck(ctx, deck(), { format: values.format, output: values.output })
      return
    case 'build':
      await buildDeck(ctx, deck())
      return
    default:
      throw new Error(`Unknown command "${command}"\n\n${HELP}`)
  }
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
