import type { VirtualModuleTemplate } from './types'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { toAtFS } from '../resolver'

// A theme (or the deck, or an addon) can add a panel to presenter view, above the notes, by
// providing `presenter-panel.vue`. Resolved the way `custom-nav-controls.vue` is.
export const templatePresenterPanel: VirtualModuleTemplate = {
  id: '/@slidev/presenter-panel',
  getContent({ roots }) {
    const components = roots
      .flatMap((root) => {
        return [
          join(root, 'presenter-panel.vue'),
          join(root, 'PresenterPanel.vue'),
        ]
      })
      .filter(i => existsSync(i))

    const imports = components.map((i, idx) => `import __p${idx} from '${toAtFS(i)}'`).join('\n')
    const render = components.map((i, idx) => `h(__p${idx})`).join(',')

    return `${imports}
import { h } from 'vue'
export default {
  render: () => [${render}],
}`
  },
}
