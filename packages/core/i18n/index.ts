/**
 * prezzi's own text (editor, presenter view, audience elements) in the deck's
 * language. English is the default; a deck's `language:` headmatter, else the
 * machine's (`language` in ~/.config/prezzi/config.json or PREZZI_LANGUAGE),
 * picks another.
 *
 * `t` is set once, before anything renders: by `setup/main.ts` in the browser
 * and by the dev-server plugins on the server. Read it when the text is shown,
 * never at module top level, or the module keeps the default language.
 */
import { da } from './da.ts'
import { en, type Messages } from './en.ts'

export type { Messages }
export const languages = { en, da } as const
export type Language = keyof typeof languages

const supported = (value: unknown): value is Language =>
  typeof value === 'string' && Object.hasOwn(languages, value.trim().toLowerCase())

/** The first supported language among the candidates (deck, then machine), else English. */
export function resolveLanguage(...candidates: unknown[]): Language {
  for (const candidate of candidates) {
    if (supported(candidate)) return candidate.trim().toLowerCase() as Language
  }
  return 'en'
}

export let t: Messages = en
export let language: Language = 'en'

export function setLanguage(next: Language): void {
  language = next
  t = languages[next]
}
