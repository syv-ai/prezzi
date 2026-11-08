import type { Plugin } from 'vite'
import { regexSlideSourceId } from './common'
import { patchSlideHmr } from './hmrRerender'

/**
 * Re-render a slide on a hot update when its script and clicks are unchanged, and
 * remount it otherwise so v-click resolves correctly (hmrRerender.ts).
 */
export function createHmrPatchPlugin(): Plugin {
  return {
    name: 'slidev:hmr-patch',
    transform: {
      filter: {
        id: {
          include: regexSlideSourceId,
        },
      },
      handler(code, id) {
        const match = id.match(regexSlideSourceId)
        if (!match)
          return
        return patchSlideHmr(code, Number(match[1]))
      },
    },
  }
}
