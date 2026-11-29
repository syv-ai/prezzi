import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

/**
 * Where this machine's join server is, for audience participation: the relay's
 * address and the token that lets it open rooms. Read from
 * ~/.config/prezzi/config.json ({ "join": { "url", "token" } }), with
 * PREZZI_JOIN_URL / PREZZI_JOIN_TOKEN overriding it field by field. A file,
 * because Holi starts decks from a GUI app that doesn't see shell variables.
 * Never stored in a deck. Returns null when no URL is set; never throws.
 *
 * @returns {Promise<{ url: string, token: string } | null>}
 */
export async function readJoinConfig(env = process.env, home = os.homedir()) {
  let file = {}
  try {
    const parsed = JSON.parse(await readFile(path.join(home, '.config', 'prezzi', 'config.json'), 'utf8'))
    if (parsed && typeof parsed.join === 'object' && parsed.join) file = parsed.join
  } catch { /* missing or unreadable: not configured */ }
  const pick = (value) => typeof value === 'string' && value.trim() ? value.trim() : ''
  let url = pick(env.PREZZI_JOIN_URL) || pick(file.url)
  if (!url) return null
  // `join.example.com` is taken to mean https://join.example.com; anything that still isn't an http(s) URL is not configured.
  if (!/^[a-z]+:\/\//i.test(url)) url = `https://${url}`
  try {
    if (!['http:', 'https:'].includes(new URL(url).protocol)) return null
  } catch { return null }
  return { url: url.replace(/\/+$/, ''), token: pick(env.PREZZI_JOIN_TOKEN) || pick(file.token) }
}
