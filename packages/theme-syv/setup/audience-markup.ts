/**
 * How audience elements are written in slides.md: their component tags, the
 * `audience-id` that keys their results, and the markup the + menu inserts.
 * An element is named by `audience-id`, not `id`: the editor refuses to copy
 * elements with an authored `id`, and copies must get a new one anyway.
 */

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

/** The + menu's audience kinds: the component and Danish placeholder text an author edits in place. */
export const audienceKinds = {
  poll: { label: 'Afstemning', tag: 'AudiencePoll', body: '<h2>Hvad synes I?</h2><ul><li>Svar et</li><li>Svar to</li><li>Svar tre</li></ul>' },
  cloud: { label: 'Ordsky', tag: 'AudienceCloud', body: '<h2>Ét ord om emnet</h2>' },
  qa: { label: 'Spørgsmål', tag: 'AudienceQA', body: '<h2>Spørgsmål til oplægget</h2>' },
  quiz: { label: 'Quizspørgsmål', tag: 'AudienceQuiz', body: '<h2>Hvilket svar er rigtigt?</h2><ul><li data-correct>Det rigtige svar</li><li>Et forkert svar</li><li>Et andet forkert svar</li></ul>' },
  join: { label: 'Deltag', tag: 'AudienceJoin', body: '<h2>Deltag fra din telefon</h2>' },
} as const satisfies Record<string, { label: string; tag: AudienceTag; body: string }>

export type AudienceKindName = keyof typeof audienceKinds

export function audienceMarkup(kind: AudienceKindName, attributes: string, style: string): string {
  const { tag, body } = audienceKinds[kind]
  return `<${tag} audience-id="${newAudienceId()}" ${attributes} style="${style}">${body}</${tag}>`
}
