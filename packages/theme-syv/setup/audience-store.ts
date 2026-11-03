import { mkdirSync, renameSync, writeFileSync } from 'node:fs'
import * as fsp from 'node:fs/promises'
import path from 'node:path'
import { emptyResults, hasAnswers, liveFrom, mergeBack, type ResultsFile, type RoomRecord } from './audience-results.ts'

/**
 * Results files on disk: `<deck>/audience/<YYYY-MM-DD>-<code>.json` for a live
 * session and `<YYYY-MM-DD>-<code>-oevelse.json` for its rehearsal, in the same room. Writes are debounced and atomic (write a temp file, then rename), so
 * the file on disk is always whole. Unreadable files are skipped, never thrown.
 */

const RESUME_WINDOW_MS = 12 * 3600_000

type Fs = Pick<typeof fsp, 'mkdir' | 'readdir' | 'readFile' | 'rename' | 'unlink' | 'writeFile'>

export interface Store {
  /** The file being written, and where. */
  readonly current: ResultsFile | null
  readonly path: string | null
  /** Starts a new file for a room and writes it at once. */
  create(room: Omit<RoomRecord, 'stoppedAt' | 'activeId'>): Promise<ResultsFile>
  /** Continues writing an existing file (a resumed room). */
  adopt(file: ResultsFile, filePath: string): void
  /** Stops writing to the current file (after a final flush), so the next room starts a new one. */
  release(): void
  /** Schedules a write of `current`. */
  touch(): void
  /** Writes now, and waits for it. */
  flush(): Promise<void>
  /** Writes now, synchronously: for a process on its way out. */
  flushSync(): void
  /**
   * Gå live: starts the live file for the current (rehearsal) room, with the same code and no
   * answers, and stops the rehearsal file. The live file is written first, so a crash in between
   * leaves the live room to resume. Remembers the rehearsal for `backToRehearsal`.
   */
  goLive(openedAt: number): Promise<ResultsFile>
  /** Undoes `goLive`: deletes the live file, merges its answers back and writes the rehearsal again. Null without a remembered rehearsal. */
  backToRehearsal(): Promise<ResultsFile | null>
}

const audienceDir = (deckDir: string) => path.join(deckDir, 'audience')

function fileName(room: { openedAt: number; code: string; rehearsal: boolean }): string {
  const d = new Date(room.openedAt)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}-${room.code}${room.rehearsal ? '-oevelse' : ''}.json`
}

export function createStore(deckDir: string, { debounceMs = 500, fs = fsp as Fs } = {}): Store {
  let current: ResultsFile | null = null
  let filePath: string | null = null
  let timer: ReturnType<typeof setTimeout> | undefined
  let writing: Promise<void> = Promise.resolve()
  /** The rehearsal a live session came from, while `backToRehearsal` can still undo it. */
  let rehearsal: { file: ResultsFile; path: string } | null = null

  const writeFile = (file: ResultsFile, target: string) => {
    const json = JSON.stringify(file, null, 2)
    writing = writing.then(async () => {
      await fs.mkdir(path.dirname(target), { recursive: true })
      const temp = `${target}.tmp`
      await fs.writeFile(temp, json)
      await fs.rename(temp, target)
    }).catch((error) => { console.error(`[audience] could not save ${target}:`, error) })
    return writing
  }

  const write = () => {
    clearTimeout(timer)
    timer = undefined
    if (!current || !filePath) return writing
    return writeFile(current, filePath)
  }

  return {
    get current() { return current },
    get path() { return filePath },
    async create(room) {
      rehearsal = null
      current = emptyResults(room)
      filePath = path.join(audienceDir(deckDir), fileName(room))
      await write()
      return current
    },
    adopt(file, at) {
      rehearsal = null
      current = file
      filePath = at
    },
    release() {
      clearTimeout(timer)
      timer = undefined
      current = null
      filePath = null
      rehearsal = null
    },
    touch() {
      if (timer === undefined) timer = setTimeout(write, debounceMs)
    },
    flush: write,
    flushSync() {
      clearTimeout(timer)
      timer = undefined
      if (!current || !filePath) return
      mkdirSync(path.dirname(filePath), { recursive: true })
      writeFileSync(`${filePath}.tmp`, JSON.stringify(current, null, 2))
      renameSync(`${filePath}.tmp`, filePath)
    },
    async goLive(openedAt) {
      if (!current || !filePath) throw new Error('no results file to go live from')
      clearTimeout(timer)
      timer = undefined
      const from = { file: current, path: filePath }
      const live = liveFrom(from.file, openedAt)
      current = live
      filePath = path.join(audienceDir(deckDir), fileName(live.room))
      rehearsal = from
      writeFile(live, filePath)
      from.file.room.stoppedAt = openedAt
      await writeFile(from.file, from.path)
      return live
    },
    async backToRehearsal() {
      if (!rehearsal || !current || !filePath) return null
      clearTimeout(timer)
      timer = undefined
      const live = current, livePath = filePath, back = rehearsal
      rehearsal = null
      // Switch first, so any write asked for from now on goes to the rehearsal file.
      mergeBack(back.file, live)
      current = back.file
      filePath = back.path
      // Then let writes already queued for the live file land before deleting it.
      await writing
      try { await fs.unlink(livePath) } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') console.error(`[audience] could not delete ${livePath}:`, error)
      }
      await write()
      return back.file
    },
  }
}

export async function loadFile(filePath: string, fs: Fs = fsp): Promise<ResultsFile | null> {
  try {
    const file = JSON.parse(await fs.readFile(filePath, 'utf8'))
    if (file?.version !== 1 || typeof file.room?.code !== 'string' || typeof file.room?.openedAt !== 'number' || typeof file.elements !== 'object') return null
    return file as ResultsFile
  } catch { return null }
}

async function allFiles(deckDir: string, fs: Fs): Promise<{ file: ResultsFile; path: string }[]> {
  let names: string[]
  try { names = await fs.readdir(audienceDir(deckDir)) } catch { return [] }
  const loaded = await Promise.all(names.filter(n => n.endsWith('.json')).map(async (name) => {
    const at = path.join(audienceDir(deckDir), name)
    const file = await loadFile(at, fs)
    return file && { file, path: at }
  }))
  return loaded.filter(x => x !== null).sort((a, b) => b.file.room.openedAt - a.file.room.openedAt)
}

/** The newest room that was started less than 12 h ago and not stopped: a dev-server restart picks it up again. */
export async function findResumable(deckDir: string, now: number, fs: Fs = fsp) {
  return (await allFiles(deckDir, fs)).find(({ file }) => file.room.stoppedAt === null && now - file.room.openedAt < RESUME_WINDOW_MS) ?? null
}

/** The results an export shows: the newest real session (not a rehearsal) with at least one answer. */
export async function findForExport(deckDir: string, fs: Fs = fsp) {
  return (await allFiles(deckDir, fs)).find(({ file }) => !file.room.rehearsal && hasAnswers(file)) ?? null
}
