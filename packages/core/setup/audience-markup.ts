/**
 * How audience elements are written in slides.md: their component tags, the
 * `audience-id` that keys their results, and the markup the + menu inserts.
 * An element is named by `audience-id`, not `id`: the editor refuses to copy
 * elements with an authored `id`, and copies must get a new one anyway.
 */
import { t } from '../i18n/index.ts'

export const AUDIENCE_TAGS = ['AudiencePoll', 'AudienceCloud', 'AudienceQA', 'AudienceQuiz', 'AudienceJoin'] as const
export type AudienceTag = (typeof AUDIENCE_TAGS)[number]

export const AUDIENCE_ID = /^[a-z0-9]{6}$/

const ID_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789'

export function newAudienceId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6))
  return [...bytes].map(b => ID_CHARS[b % ID_CHARS.length]).join('')
}

const OPENING = new RegExp(`<(${AUDIENCE_TAGS.join('|')})(?=[\\s>/])[^>]*>`, 'g')

/**
 * `raw` with every audience component in it given a new `audience-id`, whether it is the copied
 * block itself or inside it (a frame-shell holding a poll). Other markup is returned unchanged.
 */
export function freshAudienceId(raw: string): string {
  return raw.replace(OPENING, (opening) => {
    const id = newAudienceId()
    return /\saudience-id="[^"]*"/.test(opening)
      ? opening.replace(/(\saudience-id=")[^"]*"/, `$1${id}"`)
      : opening.replace(/^<\w+/, tag => `${tag} audience-id="${id}"`)
  })
}

/**
 * The + menu's audience kinds: the component, its menu label and the placeholder text an author
 * edits in place, in the deck's language. Getters, so the text is read when it is used.
 */
const list = (items: string[], correct?: string) =>
  `<ul>${correct ? `<li data-correct>${correct}</li>` : ''}${items.map(item => `<li>${item}</li>`).join('')}</ul>`

export const audienceKinds = {
  poll: {
    tag: 'AudiencePoll',
    get label() { return t.elements.poll },
    get body() { const { question, options } = t.elements.placeholder.poll; return `<h2>${question}</h2>${list(options)}` },
  },
  cloud: { tag: 'AudienceCloud', get label() { return t.elements.cloud }, get body() { return `<h2>${t.elements.placeholder.cloud}</h2>` } },
  qa: { tag: 'AudienceQA', get label() { return t.elements.qa }, get body() { return `<h2>${t.elements.placeholder.qa}</h2>` } },
  quiz: {
    tag: 'AudienceQuiz',
    get label() { return t.elements.quiz },
    get body() { const { question, correct, wrong } = t.elements.placeholder.quiz; return `<h2>${question}</h2>${list(wrong, correct)}` },
  },
  join: { tag: 'AudienceJoin', get label() { return t.elements.join }, get body() { return `<h2>${t.elements.placeholder.join}</h2>` } },
} as const satisfies Record<string, { label: string; tag: AudienceTag; body: string }>

export type AudienceKindName = keyof typeof audienceKinds

export function audienceMarkup(kind: AudienceKindName, attributes: string, style: string): string {
  const { tag, body } = audienceKinds[kind]
  return `<${tag} audience-id="${newAudienceId()}" ${attributes} style="${style}">${body}</${tag}>`
}
