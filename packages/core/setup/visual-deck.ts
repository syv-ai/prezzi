import { createHash, randomUUID } from 'node:crypto'
import { readFile, rename, unlink, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { load } from '@slidev/parser/fs'
import { applyVisualChanges, inspectPropSource, revision, type VisualChange } from './visual-sync.ts'
import { type LineEnding, lineEnding, toLF, withLineEnding } from './eol.ts'
import { type SlideResolver, VisualSyncError } from './visual-slides.ts'
import type { PropTarget } from './visual-props.ts'
import { insertSlideSource, moveSlideSource, undoInsertedSlideSource } from './visual-slide-order.ts'
import { applyStructureChange, inspectDeletionSource, inspectStructureSource, type DeletionReceipt, type ElementPath, type RenderedHint, type StructureChange } from './visual-structure.ts'

// The editor addresses slides by their number in the visible deck. Slidev's
// loader builds that deck: it drops `hide`/`disabled` slides and follows `src:`
// imports (with page ranges) into other files. Resolving through it means an
// edit always lands in the file and slide the presenter is looking at.

/**
 * A visible slide's file and index there, and the entry file's slide it comes from: itself, or
 * the `src:` slide that imports it.
 */
type SlideLocation = { filepath: string; index: number; entryIndex: number }
/**
 * A deck as the editor edits it: each file's text with LF line breaks (eol.ts), the line ending
 * to write it back with, and the revision of the bytes on disk.
 */
export type Deck = { entry: string; files: Record<string, string>; endings: Record<string, LineEnding>; revision: string; slides: SlideLocation[] }

export async function loadDeck(entry: string, roots: string[] = []): Promise<Deck> {
  const disk: Record<string, string> = {}
  const files: Record<string, string> = {}
  const endings: Record<string, LineEnding> = {}
  const read = async (path: string) => {
    if (!(path in files)) {
      disk[path] = await readFile(path, 'utf8')
      files[path] = toLF(disk[path])
      endings[path] = lineEnding(disk[path])
    }
    return files[path]
  }
  const data = await load({ roots, userRoot: dirname(entry) }, entry, read)
  return { entry, files, endings, revision: diskRevision(disk), slides: data.slides.map(slide => ({ filepath: slide.source.filepath, index: slide.source.index,
    entryIndex: (slide.importChain?.[0] ?? slide.source).index })) }
}

/** One revision for the whole deck. A single-file deck keeps its plain source revision. */
function diskRevision(disk: Record<string, string>): string {
  const paths = Object.keys(disk).sort()
  if (paths.length === 1) return revision(disk[paths[0]])
  const hash = createHash('sha256')
  for (const path of paths) hash.update(`${path}\0${disk[path]}\0`)
  return hash.digest('hex')
}

function locate(deck: Deck, slideNumber: number): SlideLocation {
  const location = Number.isInteger(slideNumber) ? deck.slides[slideNumber - 1] : undefined
  if (!location) throw new VisualSyncError('Slide no longer exists', 409)
  return location
}

/** Resolver for one file: maps a visible slide number to its slide in that file. */
function resolverFor(deck: Deck, filepath: string): SlideResolver {
  return (slides, slideNumber) => {
    const location = deck.slides[slideNumber - 1]
    return location?.filepath === filepath ? slides[location.index] : undefined
  }
}

/** Called with the files a sync wrote, once they are in place. */
export type WrittenFiles = (paths: string[]) => void

/** Writes every changed file, or none: the deck must not move while we write. */
async function commitDeck(entry: string, roots: string[], expectedRevision: string, edit: (deck: Deck) => Record<string, string>, written?: WrittenFiles): Promise<string> {
  const deck = await loadDeck(entry, roots)
  if (deck.revision !== expectedRevision) throw new VisualSyncError('The deck changed since editing began. No changes were written.', 409)
  const changed = Object.entries(edit(deck)).filter(([path, next]) => next !== deck.files[path])
  if (!changed.length) return expectedRevision
  const staged = changed.map(([path, next]) => ({ path, next: withLineEnding(next, deck.endings[path]), tmp: join(dirname(path), `.visual-sync-${randomUUID()}.tmp`) }))
  try {
    for (const file of staged) await writeFile(file.tmp, file.next, { flag: 'wx' })
    if ((await loadDeck(entry, roots)).revision !== expectedRevision)
      throw new VisualSyncError('The deck changed during sync. No changes were written.', 409)
    for (const file of staged) await rename(file.tmp, file.path)
  }
  finally { await Promise.all(staged.map(file => unlink(file.tmp).catch(() => {}))) }
  written?.(staged.map(file => file.path))
  return (await loadDeck(entry, roots)).revision
}

export function syncDeckVisualChanges(entry: string, expectedRevision: string, changes: VisualChange[], roots: string[] = [], written?: WrittenFiles): Promise<string> {
  if (!Array.isArray(changes) || !changes.length || changes.length > 100) return Promise.reject(new VisualSyncError('Provide 1–100 changes'))
  return commitDeck(entry, roots, expectedRevision, (deck) => {
    const byFile = new Map<string, VisualChange[]>()
    for (const change of changes) {
      const { filepath } = locate(deck, change.slideNumber)
      byFile.set(filepath, [...(byFile.get(filepath) ?? []), change])
    }
    const next: Record<string, string> = {}
    for (const [filepath, group] of byFile) next[filepath] = applyVisualChanges(deck.files[filepath], group, filepath, resolverFor(deck, filepath))
    return next
  }, written)
}

// Tokens refer only to source-derived snippets held by this dev server. The client
// cannot supply markup to restore; an old or replayed token fails closed.
const deleted = new Map<string, { entry: string; filepath: string; receipt: DeletionReceipt }>()

export async function syncDeckStructureChange(entry: string, expectedRevision: string, change: StructureChange, roots: string[] = [], written?: WrittenFiles): Promise<{ revision: string; identity?: string; deletionToken?: string }> {
  const operation = (change.action === 'insert' || change.action === 'author') && !change.identity
    ? { ...change, identity: randomUUID() } : change
  let saved: { entry: string; filepath: string; receipt: DeletionReceipt } | undefined
  const nextRevision = await commitDeck(entry, roots, expectedRevision, (deck) => {
    const { filepath } = locate(deck, operation.slideNumber)
    if (operation.action === 'insert' && locate(deck, operation.source.slideNumber).filepath !== filepath)
      throw new VisualSyncError('Copying between slides in different files is not supported yet')
    const record = operation.action === 'restore' ? deleted.get(operation.token) : undefined
    if (operation.action === 'restore' && (!record || record.entry !== entry || record.filepath !== filepath))
      throw new VisualSyncError('Deletion receipt is missing or belongs to another deck', 409)
    if (operation.action === 'delete') {
      const source = deck.files[filepath]
      const resolve = resolverFor(deck, filepath)
      const token = randomUUID()
      saved = { entry, filepath, receipt: { ...inspectDeletionSource(source, operation, resolve), token } }
    }
    return { [filepath]: applyStructureChange(deck.files[filepath], operation, resolverFor(deck, filepath), record?.receipt) }
  }, written)
  if (saved) deleted.set(saved.receipt.token, saved)
  if (operation.action === 'restore') deleted.delete(operation.token)
  return { revision: nextRevision,
    ...(operation.action === 'insert' || operation.action === 'author' ? { identity: operation.identity } : {}),
    ...(saved ? { deletionToken: saved.receipt.token } : {}) }
}

/** Inserts or removes a blank slide after a visible entry-file slide. */
export function syncDeckSlideInsert(entry: string, expectedRevision: string, after: number, undo = false, roots: string[] = [], written?: WrittenFiles): Promise<string> {
  return commitDeck(entry, roots, expectedRevision, deck => ({ [entry]: undo
    ? undoInsertedSlideSource(deck.files[entry], after, deck.slides.map(slide => ({ entryIndex: slide.entryIndex, file: slide.filepath, imported: slide.filepath !== entry })))
    : insertSlideSource(deck.files[entry], after, deck.slides.map(slide => ({ entryIndex: slide.entryIndex, file: slide.filepath, imported: slide.filepath !== entry })))
  }), written)
}

/** Moves visible slide `from` to become slide `to`, within the entry file (visual-slide-order.ts). */
export function syncDeckSlideMove(entry: string, expectedRevision: string, from: number, to: number, roots: string[] = [], written?: WrittenFiles): Promise<string> {
  return commitDeck(entry, roots, expectedRevision, deck => ({
    [entry]: moveSlideSource(deck.files[entry], from, to,
      deck.slides.map(slide => ({ entryIndex: slide.entryIndex, file: slide.filepath, imported: slide.filepath !== entry }))),
  }), written)
}

export async function inspectDeckStructure(entry: string, slideNumber: number, path: ElementPath, hint?: RenderedHint, roots: string[] = []) {
  const deck = await loadDeck(entry, roots)
  const { filepath } = locate(deck, slideNumber)
  return { revision: deck.revision, receipt: inspectStructureSource(deck.files[filepath], slideNumber, path, hint, resolverFor(deck, filepath)) }
}

export async function inspectDeckProp(entry: string, slideNumber: number, target: PropTarget, text: string, roots: string[] = []) {
  const deck = await loadDeck(entry, roots)
  const { filepath } = locate(deck, slideNumber)
  return { revision: deck.revision, receipt: inspectPropSource(deck.files[filepath], slideNumber, target, text, filepath, resolverFor(deck, filepath)) }
}
