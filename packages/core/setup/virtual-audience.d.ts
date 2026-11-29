declare module 'virtual:prezzi-audience-results' {
  import type { Summary } from './audience-results'
  const results: { summaries: Record<string, Summary>; leaderboard: { name: string; points: number }[] } | null
  export default results
}
