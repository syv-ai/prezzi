declare module '#slidev/render-source' {
  const source: { epoch: number, fingerprint: string } | null
  export default source
}

declare module 'virtual:prezzi-holi-render-reporter' {
  export function createRenderSourceReporter(): {
    pending: (renderGeneration: number) => void
    installed: (value: { renderGeneration: number, fingerprint: string }) => void
    failed: (renderGeneration: number) => void
    dispose: () => void
  } | null
}
