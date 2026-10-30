export interface DraftTextState {
  baseline: string
  latest: string
  generation: number
  /** Unsaved texts that each end an undo step of their own: typing up to a format, then the format. */
  steps: { text: string; format: boolean }[]
}

export const createDraftTextState = (text: string): DraftTextState => ({
  baseline: text,
  latest: text,
  generation: 0,
  steps: [],
})

/** A format (bold, a size, a colour) is its own undo step, apart from the typing before and after it. */
export const recordDraftText = (state: DraftTextState, text: string, format = false): void => {
  if (state.latest === text) return
  // Back at the saved text (bold, then unbold): nothing in between is left to save.
  if (text === state.baseline) state.steps = []
  else if (format) {
    if (state.latest !== (state.steps.at(-1)?.text ?? state.baseline)) state.steps.push({ text: state.latest, format: false })
    state.steps.push({ text, format: true })
  }
  state.latest = text
  state.generation += 1
}

export const draftTextIsDirty = (state: DraftTextState): boolean => state.latest !== state.baseline

export const draftTextForRender = (state: DraftTextState): string => state.latest

/** The text the next save sends, and whether it is a format's own step. */
export const nextDraftSave = (state: DraftTextState): { text: string; format: boolean } => {
  while (state.steps[0]?.text === state.baseline) state.steps.shift()
  return state.steps[0] ?? { text: state.latest, format: false }
}

export const acknowledgeDraftText = (state: DraftTextState, savedText: string): void => {
  state.baseline = savedText
  const saved = state.steps.findIndex(step => step.text === savedText)
  if (saved >= 0) state.steps.splice(0, saved + 1)
}
