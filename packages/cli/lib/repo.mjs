import { existsSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ownRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')

export function isPrezziRoot(dir) {
  return existsSync(path.join(dir, 'pnpm-workspace.yaml'))
    && existsSync(path.join(dir, 'presentations', '_template'))
}

// Prefer the prezzi checkout the user is standing in (worktrees included), so a
// globally linked `prezzi` serves that checkout's decks and engine. Outside any
// checkout, fall back to the one this script lives in.
export function findRepoRoot(cwd = process.cwd()) {
  for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
    if (isPrezziRoot(dir))
      return dir
    if (path.dirname(dir) === dir)
      return ownRoot
  }
}

export function repoPaths(root) {
  return {
    root,
    presentations: path.join(root, 'presentations'),
    archive: path.join(root, 'archive'),
    template: path.join(root, 'presentations', '_template'),
    slidevBin: path.join(root, 'packages', 'slidev', 'bin', 'slidev.mjs'),
    engineDist: path.join(root, 'packages', 'slidev', 'dist', 'cli.mjs'),
  }
}
