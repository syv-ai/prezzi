import { existsSync } from 'node:fs'
import path from 'node:path'
import { isCancel, log, select, spinner, text } from '@clack/prompts'
import { createDeck, deckSlug, defaultTitle, randomName, validatePreset, validateSlug } from './create-deck.mjs'
import { exportHtml, fileSize } from './html-export.mjs'
import { runAttached, runQuiet } from './processes.mjs'
import { isInside, slidevBinFor } from './repo.mjs'

// A spinner on a terminal; plain log lines when output is piped.
function progress() {
  if (process.stdout.isTTY)
    return spinner()
  return { start: log.step, stop: log.success, error: log.error }
}

// Runs a quiet setup step behind a spinner and shows its output only on failure.
async function setupStep(message, command, args, cwd) {
  const step = progress()
  step.start(message)
  const { code, output } = await runQuiet(command, args, { cwd })
  if (code !== 0) {
    step.error(`${message} failed`)
    throw new Error(output.trim().split('\n').slice(-30).join('\n'))
  }
  step.stop(`${message} done`)
}

// A fresh checkout needs its dependencies installed and the vendored engine built,
// and a new deck needs its workspace link; do these before Slidev would fail on them.
// Install comes first: the engine build needs the dependencies.
export async function prepareDeck({ paths }, deck) {
  if (isInside(paths.presentations, deck.dir) && !existsSync(path.join(deck.dir, 'node_modules', '@slidev', 'cli')))
    await setupStep('Linking workspaces (pnpm install)', 'pnpm', ['install'], paths.root)
  if (!existsSync(paths.engineDist))
    await setupStep('Building the vendored Slidev engine (pnpm engine:build)', 'pnpm', ['engine:build'], paths.root)
}

export async function startDeck(ctx, deck, { onLog } = {}) {
  await prepareDeck(ctx, deck)
  const step = progress()
  step.start(`Starting ${deck.name}`)
  try {
    const server = await ctx.servers.startSlidev({
      key: deck.dir,
      label: deck.title,
      cwd: deck.dir,
      slidevBin: slidevBinFor(ctx.paths, deck),
      onLog,
    })
    step.stop(`${deck.name} is running at ${server.url}`)
    return server
  }
  catch (error) {
    step.error(`${deck.name} did not start`)
    if (error.log?.length)
      log.message(error.log.slice(-30).join('\n'))
    throw error
  }
}

export const EXPORT_FORMATS = ['pdf', 'png', 'pptx', 'html']

export function exportTarget(deck, format) {
  return path.join(deck.dir, format === 'png' ? 'slides-export' : `slides-export.${format}`)
}

// pdf, png and pptx are rendered by Slidev, a page (or slide image) per
// slide; clicks only exist as separate pages (withClicks). html is one
// self-contained file that keeps every animation.
export async function exportDeck(ctx, deck, { format = 'pdf', output, withClicks = false, withoutNotes = false, range } = {}) {
  if (!EXPORT_FORMATS.includes(format))
    throw new Error(`--format must be one of ${EXPORT_FORMATS.join(', ')} (got: ${format})`)
  if (withClicks && format === 'html')
    throw new Error('--with-clicks is for pdf, png and pptx; html keeps the clicks as they are')
  if (range !== undefined && format === 'html')
    throw new Error('--range is for pdf, png and pptx; html always holds the whole deck')
  if (range !== undefined && !/^\d+(-\d+)?(,\d+(-\d+)?)*$/.test(range))
    throw new Error(`--range takes slide numbers and ranges, such as 3-10 or 1,4,7-9 (got: ${range})`)
  if (withoutNotes && format !== 'html')
    throw new Error('--without-notes is for html; pdf and png never include notes, and pptx always keeps them')
  await prepareDeck(ctx, deck)
  const target = path.resolve(output ?? exportTarget(deck, format))
  log.step(`Exporting ${deck.name} to ${target}`)
  if (format === 'html') {
    await exportHtml(ctx, deck, { target, withoutNotes, log })
    log.success(`Exported ${target} (${fileSize(target)})`)
    return target
  }
  const args = [slidevBinFor(ctx.paths, deck), 'export', 'slides.md', '--format', format, '--output', target]
  // Slidev's pptx defaults to a slide per click step; ours follows the flag, as pdf does.
  args.push(withClicks ? '--with-clicks' : '--no-with-clicks')
  if (range !== undefined)
    args.push('--range', range)
  const code = await runAttached(process.execPath, args, { cwd: deck.dir })
  if (code !== 0)
    throw new Error(`Export failed (${code})`)
  log.success(`Exported ${target}`)
  return target
}

export async function buildDeck(ctx, deck) {
  await prepareDeck(ctx, deck)
  log.step(`Building ${deck.name}`)
  const code = await runAttached(process.execPath, [slidevBinFor(ctx.paths, deck), 'build', 'slides.md'], { cwd: deck.dir })
  if (code !== 0)
    throw new Error(`Build failed (${code})`)
  const target = path.join(deck.dir, 'dist')
  log.success(`Built ${target}`)
  return target
}

function unusedRandomSlug(presentationsDir) {
  for (;;) {
    const slug = deckSlug(randomName())
    if (!existsSync(path.join(presentationsDir, slug)))
      return slug
  }
}

// Fills in whatever `prezzi new` was not given: by prompting when `ask` is set,
// otherwise from defaults (random name, title from the name, paper preset).
// Returns the created deck, or null if the user backed out.
export async function newDeck(ctx, { name, title, subtitle, preset, ask }) {
  const { presentations, template, root } = ctx.paths
  const suggestion = unusedRandomSlug(presentations)
  const checkSlug = slug => validateSlug(slug)
    ?? (existsSync(path.join(presentations, slug)) ? `presentations/${slug} already exists` : undefined)
  const toSlug = (value) => {
    try {
      return deckSlug(value)
    }
    catch {}
  }

  let slug
  if (name !== undefined) {
    slug = deckSlug(name)
  }
  else if (ask) {
    const answer = await text({
      message: 'Name',
      placeholder: suggestion,
      defaultValue: suggestion,
      validate: value => value ? (toSlug(value) ? checkSlug(toSlug(value)) : 'Use letters or digits') : undefined,
    })
    if (isCancel(answer))
      return null
    name = answer
    slug = deckSlug(answer)
  }
  else {
    slug = suggestion
  }
  const problem = checkSlug(slug)
  if (problem)
    throw new Error(problem)

  if (title === undefined) {
    title = defaultTitle(name, slug)
    if (ask) {
      const answer = await text({ message: 'Title', placeholder: title, defaultValue: title })
      if (isCancel(answer))
        return null
      title = answer
    }
  }

  if (subtitle === undefined) {
    subtitle = ''
    if (ask) {
      const answer = await text({ message: 'Subtitle', placeholder: 'optional', defaultValue: '' })
      if (isCancel(answer))
        return null
      subtitle = answer
    }
  }

  if (preset === undefined) {
    preset = 'paper'
    if (ask) {
      const answer = await select({
        message: 'Preset',
        initialValue: 'paper',
        options: [
          { value: 'paper', label: 'paper', hint: 'light' },
          { value: 'night', label: 'night', hint: 'dark/teal' },
        ],
      })
      if (isCancel(answer))
        return null
      preset = answer
    }
  }
  const presetProblem = validatePreset(preset)
  if (presetProblem)
    throw new Error(presetProblem)

  const dir = await createDeck({ presentationsDir: presentations, templateDir: template, slug, title, subtitle, preset })
  log.success(`Created presentations/${slug} (${preset})`)
  await setupStep('Linking the new deck (pnpm install)', 'pnpm', ['install'], root)
  return { name: slug, dir, title, preset }
}
