import { readFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'

/** The model used when the huggingface provider names none (issue #13). */
export const DEFAULT_HF_MODEL = 'Tongyi-MAI/Z-Image-Turbo'

/** Where each provider is reached when no url is set. `{model}` is replaced by the model. */
export const DEFAULT_URLS = {
  huggingface: 'https://router.huggingface.co/hf-inference/models/{model}',
  openai: 'https://api.openai.com/v1',
  elevenlabs: 'https://api.elevenlabs.io',
}

const PROVIDERS = {
  'huggingface': 'huggingface',
  'hf': 'huggingface',
  'openai': 'openai',
  'openai-compatible': 'openai',
  elevenlabs: 'elevenlabs',
}

/**
 * The image model the editor's "Billede fra prompt" uses: the machine owner's own
 * provider, endpoint, key and model. Read from ~/.config/prezzi/config.json
 * ({ "image": { "provider", "url", "key", "model" } }), with PREZZI_IMAGE_PROVIDER,
 * PREZZI_IMAGE_URL, PREZZI_IMAGE_KEY and PREZZI_IMAGE_MODEL overriding it field by
 * field. A file, because Holi starts decks from a GUI app that doesn't see shell
 * variables. Never stored in a deck, never sent to the browser.
 *
 * Returns null when nothing is set (no provider, url or key). `provider` is
 * 'huggingface' (the default), 'openai' (OpenAI-compatible images API), or
 * 'elevenlabs' (async image flow); an unknown name is kept in `problem`. Never throws.
 *
 * @returns {Promise<{ provider: 'huggingface' | 'openai' | 'elevenlabs', url: string, key: string, model: string, problem?: string } | null>}
 */
export async function readImageConfig(env = process.env, home = os.homedir()) {
  let file = {}
  try {
    const parsed = JSON.parse(await readFile(path.join(home, '.config', 'prezzi', 'config.json'), 'utf8'))
    if (parsed && typeof parsed.image === 'object' && parsed.image) file = parsed.image
  } catch { /* missing or unreadable: not configured */ }
  const pick = (value) => typeof value === 'string' && value.trim() ? value.trim() : ''
  const field = (name) => pick(env[`PREZZI_IMAGE_${name.toUpperCase()}`]) || pick(file[name])
  const rawProvider = field('provider')
  const key = field('key')
  let url = field('url')
  if (!rawProvider && !url && !key) return null
  const provider = PROVIDERS[rawProvider.toLowerCase() || 'huggingface']
  if (!provider) return { provider: 'huggingface', url: '', key, model: '', problem: `Unknown image provider "${rawProvider}" (use "huggingface", "openai" or "elevenlabs")` }
  const model = field('model') || (provider === 'huggingface' ? DEFAULT_HF_MODEL : '')
  url = (url || DEFAULT_URLS[provider]).replace(/\/+$/, '')
  if (!/^[a-z]+:\/\//i.test(url)) url = `https://${url}`
  try {
    if (!['http:', 'https:'].includes(new URL(url.replace('{model}', 'm')).protocol)) throw new Error('protocol')
  } catch {
    return { provider, url: '', key, model, problem: `The image url "${url}" is not an http(s) address` }
  }
  return { provider, url, key, model }
}
