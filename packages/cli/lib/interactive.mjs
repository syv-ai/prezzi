import path from 'node:path'
import { styleText } from 'node:util'
import { confirm, intro, isCancel, log, note, outro, select } from '@clack/prompts'
import { buildDeck, exportDeck, newDeck, startDeck } from './actions.mjs'
import { listDecks } from './decks.mjs'
import { openInBrowser } from './processes.mjs'

const dim = text => styleText('dim', text)
const green = text => styleText('green', text)

function deckLabel(deck, server) {
  const preset = deck.preset ? dim(` · ${deck.preset}`) : ''
  const running = server ? green(`  ● :${server.port}`) : ''
  return `${deck.title}${preset}${running}`
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

function reportExited(ctx) {
  for (const server of ctx.servers.takeExited())
    log.warn(`${server.label} stopped on its own (${server.exitCode}). Last lines:\n${server.log.slice(-8).join('\n')}`)
}

// Shows an error without leaving the session.
async function attempt(action) {
  try {
    return await action()
  }
  catch (error) {
    log.error(error.message)
  }
}

export async function interactive(ctx) {
  intro(`prezzi ${dim(ctx.paths.root)}`)
  let last
  for (;;) {
    reportExited(ctx)
    const decks = listDecks(ctx.paths.presentations)
    const archived = listDecks(ctx.paths.archive)
    const running = ctx.servers.size
    const choice = await select({
      message: running ? `Presentations ${dim(`(${plural(running, 'server')} running)`)}` : 'Presentations',
      initialValue: last,
      maxItems: 12,
      options: [
        ...decks.map(deck => ({ value: deck.name, label: deckLabel(deck, ctx.servers.get(deck.dir)), hint: deck.name })),
        { value: ':new', label: '+ New presentation' },
        ...(archived.length ? [{ value: ':archive', label: `Archive ${dim(`(${archived.length})`)}` }] : []),
        { value: ':quit', label: running ? `Quit and stop ${plural(running, 'server')}` : 'Quit' },
      ],
    })
    if (choice === ':quit' || (isCancel(choice) && await confirmQuit(ctx)))
      break
    if (isCancel(choice))
      continue
    last = choice
    if (choice === ':new') {
      await attempt(() => newDeckMenu(ctx))
    }
    else if (choice === ':archive') {
      await archiveMenu(ctx, archived)
    }
    else {
      await deckMenu(ctx, decks.find(deck => deck.name === choice))
    }
  }
  const stopped = ctx.servers.size
  await ctx.servers.stopAll()
  outro(stopped ? `Stopped ${plural(stopped, 'server')}.` : 'Bye.')
}

async function confirmQuit(ctx) {
  if (!ctx.servers.size)
    return true
  const answer = await confirm({ message: `Quit and stop ${plural(ctx.servers.size, 'server')}?` })
  return answer === true || isCancel(answer)
}

const EXPORTS = {
  'html': { format: 'html' },
  'pdf': { format: 'pdf' },
  'pdf-clicks': { format: 'pdf', withClicks: true },
  'pptx': { format: 'pptx' },
  'png': { format: 'png' },
}

async function deckMenu(ctx, deck) {
  for (;;) {
    const server = ctx.servers.get(deck.dir)
    const choice = await select({
      message: `${deck.title} ${dim(server ? server.url : deck.name)}`,
      options: [
        ...(server
          ? [
              { value: 'open', label: 'Open in browser' },
              { value: 'log', label: 'Show log' },
              { value: 'stop', label: 'Stop server' },
            ]
          : [{ value: 'start', label: 'Start and open in browser' }]),
        { value: 'html', label: 'Export HTML', hint: 'one file to share, keeps animations' },
        { value: 'pdf', label: 'Export PDF' },
        { value: 'pdf-clicks', label: 'Export PDF with click steps', hint: 'a page per click' },
        { value: 'pptx', label: 'Export PowerPoint', hint: 'slides as images, with notes' },
        { value: 'png', label: 'Export PNGs', hint: 'one per slide' },
        { value: 'build', label: 'Build', hint: 'static site in dist/' },
        { value: 'back', label: 'Back' },
      ],
    })
    if (isCancel(choice) || choice === 'back')
      return
    if (choice === 'start') {
      const started = await attempt(() => startDeck(ctx, deck))
      if (started)
        openInBrowser(started.url)
      return
    }
    if (choice === 'open') {
      openInBrowser(server.url)
      return
    }
    if (choice === 'log') {
      note(server.log.slice(-30).join('\n') || '(no output yet)', `${deck.name} log`)
    }
    else if (choice === 'stop') {
      await ctx.servers.stop(deck.dir)
      log.success(`Stopped ${deck.name}`)
      return
    }
    else if (EXPORTS[choice]) {
      const target = await attempt(() => exportDeck(ctx, deck, EXPORTS[choice]))
      if (target && await confirm({ message: 'Open it?' }) === true)
        openInBrowser(target)
    }
    else if (choice === 'build') {
      await attempt(() => buildDeck(ctx, deck))
    }
  }
}

async function newDeckMenu(ctx) {
  const deck = await newDeck(ctx, { ask: true })
  if (!deck)
    return
  if (await confirm({ message: 'Start it now?' }) === true) {
    const server = await startDeck(ctx, deck)
    openInBrowser(server.url)
  }
}

// Archived decks are not workspaces and cannot run on the current engine, but
// most keep a local build from when they were delivered; serve that.
async function archiveMenu(ctx, archived) {
  for (;;) {
    const choice = await select({
      message: 'Archive',
      maxItems: 12,
      options: [
        ...archived.map(deck => ({
          value: deck.name,
          label: `${deck.title}${ctx.servers.get(deck.dir) ? green(`  ● :${ctx.servers.get(deck.dir).port}`) : deck.hasBuild ? '' : dim('  no local build')}`,
          hint: deck.name,
        })),
        { value: ':back', label: 'Back' },
      ],
    })
    if (isCancel(choice) || choice === ':back')
      return
    const deck = archived.find(candidate => candidate.name === choice)
    const server = ctx.servers.get(deck.dir)
    if (server) {
      const action = await select({
        message: `${deck.title} ${dim(server.url)}`,
        options: [
          { value: 'open', label: 'Open in browser' },
          { value: 'stop', label: 'Stop serving' },
          { value: 'back', label: 'Back' },
        ],
      })
      if (action === 'open')
        openInBrowser(server.url)
      if (action === 'stop')
        await ctx.servers.stop(deck.dir)
    }
    else if (deck.hasBuild) {
      const started = await ctx.servers.startStatic({ key: deck.dir, label: deck.title, dir: path.join(deck.dir, 'dist') })
      log.success(`Serving the last build of ${deck.name} at ${started.url}`)
      openInBrowser(started.url)
      return
    }
    else {
      log.warn(`${deck.name} has no local build (dist/). Archived decks don't run on the current engine; restore it into presentations/ to work on it.`)
    }
  }
}
