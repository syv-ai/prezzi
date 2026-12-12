import { readFile, realpath, stat } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import type { Plugin } from 'vite'

export function holiRenderSourcePlugin(enabled: boolean): Plugin {
  const configured = enabled ? process.env.HOLI_RENDER_BRIDGE_SCRIPT : undefined
  const id = 'virtual:prezzi-holi-render-reporter'
  const resolvedId = `\0${id}`
  let asset: string | undefined
  return {
    name: 'prezzi-holi-render-source',
    async configResolved(config) {
      if (!configured || config.command !== 'serve') return
      if (!isAbsolute(configured)) throw new Error('HOLI_RENDER_BRIDGE_SCRIPT must be an absolute file path')
      const path = await realpath(configured)
      if (!(await stat(path)).isFile()) throw new Error('HOLI_RENDER_BRIDGE_SCRIPT must be a file')
      asset = await readFile(path, 'utf8')
    },
    resolveId(source) {
      if (source === id) return resolvedId
    },
    load(source) {
      if (source !== resolvedId) return
      return asset ?? 'export const createRenderSourceReporter = () => null'
    },
  }
}
