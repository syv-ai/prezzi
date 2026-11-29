import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

/**
 * The language this machine wants prezzi's own text in (the editor, presenter
 * view, audience elements): `language` in ~/.config/prezzi/config.json, or
 * PREZZI_LANGUAGE. A deck's `language:` headmatter wins over it. Returns the
 * lowercased tag as written (`da`, `en`), or null when none is set; the caller
 * decides which tags it supports. Never throws.
 *
 * @returns {Promise<string | null>}
 */
export async function readLanguage(env = process.env, home = os.homedir()) {
  const pick = value => typeof value === 'string' && value.trim() ? value.trim().toLowerCase() : null
  const fromEnv = pick(env.PREZZI_LANGUAGE)
  if (fromEnv) return fromEnv
  try {
    const parsed = JSON.parse(await readFile(path.join(home, '.config', 'prezzi', 'config.json'), 'utf8'))
    return pick(parsed?.language)
  } catch {
    return null
  }
}
