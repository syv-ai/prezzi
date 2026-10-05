export interface DraftTextState {
  baseline: string
  latest: string
  generation: number
}

export const createDraftTextState = (text: string): DraftTextState => ({
  baseline: text,
  latest: text,
  generation: 0,
})

export const recordDraftText = (state: DraftTextState, text: string): void => {
  if (state.latest === text) return
  state.latest = text
  state.generation += 1
}

export const draftTextIsDirty = (state: DraftTextState): boolean => state.latest !== state.baseline

export const draftTextForRender = (state: DraftTextState): string => state.latest

export const acknowledgeDraftText = (state: DraftTextState, savedText: string): void => {
  state.baseline = savedText
}
