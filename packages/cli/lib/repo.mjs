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
    // The same engine by its node_modules link: run this way it is a global
    // install, so a deck outside the workspace still finds the theme and blocks
    // here (packages/slidev/node/resolver.ts, getRoots; bin/holi-slidev.mjs).
    globalSlidevBin: path.join(root, 'node_modules', '@slidev', 'cli', 'bin', 'slidev.mjs'),
  }
}

// A deck under presentations/ is a workspace with its own link to the engine;
// any other deck runs on the global one.
export function slidevBinFor(paths, deck) {
  return isInside(paths.presentations, deck.dir) ? paths.slidevBin : paths.globalSlidevBin
}

export function isInside(parent, dir) {
  const relative = path.relative(parent, dir)
  return relative !== '' && !relative.startsWith('..') && !path.isAbsolute(relative)
}
