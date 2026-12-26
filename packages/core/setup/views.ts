export function isStage(search: string): boolean {
  return new URLSearchParams(search).has('stage')
}
