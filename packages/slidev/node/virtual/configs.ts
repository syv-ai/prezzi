import type { VirtualModuleTemplate } from './types'
import { isString } from '@antfu/utils'
import { getSlideTitle, sharedMd } from '../commands/shared'

export const templateConfigs: VirtualModuleTemplate = {
  id: '/@slidev/configs',
  getContent({ data, remote }) {
    const config = {
      ...data.config,
      remote,
      slidesTitle: getSlideTitle(data),
    }

    if (isString(config.info))
      config.info = sharedMd.render(config.info)

    return [
      'import { reactive } from "vue"',
      `export const configData = ${JSON.stringify(config)}`,
      'let configs',
      'if (import.meta.hot) {',
      '  const firstLoad = !import.meta.hot.data.configs',
      '  import.meta.hot.data.configs ??= reactive(configData)',
      '  configs = import.meta.hot.data.configs',
      '  import.meta.hot.accept(({ configData: update }) => {',
      '    if (firstLoad || !update) return',
      '    Object.keys(configs).forEach((key) => { if (!(key in update)) delete configs[key] })',
      '    Object.assign(configs, update)',
      '  })',
      '} else {',
      '  configs = configData',
      '}',
      'export default configs',
    ].join('\n')
  },
}
