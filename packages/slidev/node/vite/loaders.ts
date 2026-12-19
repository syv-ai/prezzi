import type { ResolvedSlidevOptions, SlideInfo, SlidePatch, SlidevData, SlidevServerOptions } from '@slidev/types'
import type { ModuleNode, Plugin, Rolldown, ViteDevServer } from 'vite'
import type { VirtualModuleContext } from '../virtual/types'
import { notNullish, range } from '@antfu/utils'
import * as parser from '@slidev/parser/fs'
import equal from 'fast-deep-equal'
import MarkdownExit from 'markdown-exit'
import YAML from 'yaml'
import { createDataUtils } from '../options'
import MarkdownItKatex from '../syntax/katex'
import markdownItLink from '../syntax/link'
import { createMakeAbsoluteImportGlob, getBodyJson, updateFrontmatterPatch } from '../utils'
import { templates } from '../virtual'
import { templateConfigs } from '../virtual/configs'
import { templateMonacoRunDeps } from '../virtual/monaco-deps'
import { templateMonacoTypes } from '../virtual/monaco-types'
import { templateSlides, VIRTUAL_SLIDE_PREFIX } from '../virtual/slides'
import { templateTitleRendererMd } from '../virtual/titles'
import { regexSlideFacadeId, regexSlideReqPath, regexSlideSourceId } from './common'
import { createRenderSource, renderSourceId, stampSlideSource } from './renderSource'

const RE_WORD_CHARS_ONLY = /^[\w-]+$/

export function createSlidesLoader(
  options: ResolvedSlidevOptions,
  serverOptions: SlidevServerOptions,
): Plugin {
  const { data, mode, utils, withoutNotes } = options
  const renderSource = createRenderSource(data, mode === 'dev' && !!process.env.HOLI_RENDER_BRIDGE_SCRIPT)

  const notesMd = MarkdownExit({ html: true })
  notesMd.use(markdownItLink)
  if (data.features.katex)
    notesMd.use(MarkdownItKatex, utils.katexOptions)

  const hmrSlidesIndexes = new Set<number>()
  let server: ViteDevServer | undefined
  let skipHmr: { filePath: string, fileContent: string } | null = null
  const makeAbsoluteImportGlob = createMakeAbsoluteImportGlob(options.userRoot)

  interface ResolvedSourceIds {
    md: string[]
    frontmatter: string[]
  }
  let sourceIds = resolveSourceIds(data)

  function resolveSourceIds(data: SlidevData) {
    const ids: ResolvedSourceIds = {
      md: [],
      frontmatter: [],
    }
    for (const type of ['md', 'frontmatter'] as const) {
      for (let i = 0; i < data.slides.length; i++) {
        ids[type].push(`${data.slides[i].source.filepath}__slidev_${i + 1}.${type}`)
      }
    }
    return ids
  }

  function updateServerWatcher() {
    if (!server)
      return
    server.watcher.add(Object.keys(data.watchFiles))
  }

  function getFrontmatter(pageNo: number) {
    const snapshot = renderSource.enabled ? renderSource.capture() : data
    return {
      ...(snapshot.headmatter?.defaults as object || {}),
      ...(snapshot.slides[pageNo]?.frontmatter || {}),
    }
  }

  return {
    name: 'slidev:loader',
    enforce: 'pre',

    configureServer(_server) {
      server = _server
      renderSource.configureServer(server)
      updateServerWatcher()

      server.middlewares.use(async (req, res, next) => {
        const match = req.url?.match(regexSlideReqPath)
        if (!match)
          return next()

        const [, no] = match
        const idx = Number.parseInt(no) - 1
        if (req.method === 'GET') {
          res.write(JSON.stringify(withRenderedNote(data.slides[idx])))
          return res.end()
        }
        else if (req.method === 'POST') {
          const body: SlidePatch = await getBodyJson(req)
          const slide = data.slides[idx]

          if (body.content && body.content !== slide.source.content)
            hmrSlidesIndexes.add(idx)

          if (body.content)
            slide.content = slide.source.content = body.content
          if (body.frontmatterRaw != null) {
            if (body.frontmatterRaw.trim() === '') {
              slide.source.frontmatterDoc = slide.source.frontmatterStyle = undefined
            }
            else {
              const parsed = YAML.parseDocument(body.frontmatterRaw)
              if (parsed.errors.length)
                console.error('ERROR when saving frontmatter', parsed.errors)
              else
                slide.source.frontmatterDoc = parsed
            }
          }
          if (body.note != null)
            slide.note = slide.source.note = body.note
          if (body.frontmatter) {
            updateFrontmatterPatch(slide.source, body.frontmatter)
            Object.assign(slide.frontmatter, body.frontmatter)
            // The in-place mutation above makes the post-save handleHotUpdate see
            // no frontmatter diff, so it would skip this slide and never reload
            // its frontmatter virtual module — the canvas would stay stale for
            // frontmatter-only patches (e.g. a boolean toggle). Flag it here so
            // the module is reloaded and $frontmatter repaints live, mirroring the
            // content-change handling above.
            hmrSlidesIndexes.add(idx)
          }

          parser.prettifySlide(slide.source)
          const fileContent = await parser.save(data.markdownFiles[slide.source.filepath])
          if (body.skipHmr) {
            skipHmr = {
              filePath: slide.source.filepath,
              fileContent,
            }
            server?.moduleGraph.invalidateModule(
              server.moduleGraph.getModuleById(sourceIds.md[idx])!,
            )
            if (body.frontmatter) {
              server?.moduleGraph.invalidateModule(
                server.moduleGraph.getModuleById(sourceIds.frontmatter[idx])!,
              )
            }
          }

          res.statusCode = 200
          res.write(JSON.stringify(withRenderedNote(slide)))
          return res.end()
        }

        next()
      })
    },

    closeBundle() {
      renderSource.dispose()
    },

    async handleHotUpdate(ctx) {
      const forceChangedSlides = data.watchFiles[ctx.file]
      if (!forceChangedSlides)
        return

      for (const index of forceChangedSlides) {
        hmrSlidesIndexes.add(index)
      }

      const raw = await ctx.read()
      const changedEntry = ctx.file === data.entry.filepath && renderSource.invalidate(raw)

      let newData: SlidevData | undefined
      try {
        newData = await serverOptions.loadData?.({ [ctx.file]: raw })
      }
      catch (error) {
        if (changedEntry)
          renderSource.fail(changedEntry)
        throw error
      }

      if (!newData || !renderSource.isCurrent(newData.entry.raw))
        return []

      // One save can reach the watcher as more than one change event, so the skip holds while
      // the saved file still holds the saved text, for every event that carries that text.
      if (skipHmr && newData.markdownFiles[skipHmr.filePath]?.raw !== skipHmr.fileContent)
        skipHmr = null
      if (skipHmr && raw === skipHmr.fileContent) {
        if (renderSource.enabled) {
          Object.assign(data, newData)
          renderSource.commit()
          Object.assign(utils, createDataUtils(options))
          sourceIds = resolveSourceIds(newData)
          ctx.server.moduleGraph.invalidateAll()
          updateServerWatcher()
        }
        return []
      }

      const moduleIds = new Set<string>()
      if (changedEntry) {
        range(newData.slides.length).forEach(i => hmrSlidesIndexes.add(i))
      }

      const newSourceIds = resolveSourceIds(newData)
      for (const type of ['md', 'frontmatter'] as const) {
        const old = sourceIds[type]
        const newIds = newSourceIds[type]
        for (let i = 0; i < newIds.length; i++) {
          if (old[i] !== newIds[i]) {
            moduleIds.add(`${VIRTUAL_SLIDE_PREFIX}${i + 1}/${type}`)
          }
        }
      }
      sourceIds = newSourceIds

      if (data.slides.length !== newData.slides.length) {
        moduleIds.add(templateSlides.id)
      }

      if (!equal(data.headmatter.defaults, newData.headmatter.defaults)) {
        moduleIds.add(templateSlides.id)
        range(data.slides.length).map(i => hmrSlidesIndexes.add(i))
      }

      if (!equal(data.config, newData.config))
        moduleIds.add(templateConfigs.id)

      if (!equal(data.features, newData.features)) {
        setTimeout(() => {
          ctx.server.hot.send({ type: 'full-reload' })
        }, 1)
      }

      const length = Math.min(data.slides.length, newData.slides.length)

      for (let i = 0; i < length; i++) {
        const a = data.slides[i]
        const b = newData.slides[i]

        if (
          !hmrSlidesIndexes.has(i)
          && a.content.trim() === b.content.trim()
          && a.title?.trim() === b.title?.trim()
          && equal(a.frontmatter, b.frontmatter)
        ) {
          if (a.note !== b.note) {
            ctx.server.hot.send(
              'slidev:update-note',
              {
                no: i + 1,
                note: b!.note || '',
                noteHTML: renderNote(b!.note || ''),
              },
            )
          }
          continue
        }

        ctx.server.hot.send(
          'slidev:update-slide',
          {
            no: i + 1,
            data: withRenderedNote(newData.slides[i]),
          },
        )
        hmrSlidesIndexes.add(i)
      }

      Object.assign(data, newData)
      renderSource.commit()
      if (changedEntry) {
        const initialSource = ctx.server.moduleGraph.getModuleById(renderSourceId)
        if (initialSource)
          ctx.server.moduleGraph.invalidateModule(initialSource)
      }
      Object.assign(utils, createDataUtils(options))

      if (hmrSlidesIndexes.size > 0)
        moduleIds.add(templateTitleRendererMd.id)

      for (const idx of hmrSlidesIndexes) {
        moduleIds.add(sourceIds.frontmatter[idx])
      }

      const reloadBeforeOthers: ModuleNode[] = []
      const vueModules: ModuleNode[] = []
      for (const idx of hmrSlidesIndexes) {
        const main = ctx.server.moduleGraph.getModuleById(sourceIds.md[idx])
        if (main) {
          const styles = [...main.clientImportedModules].filter(m => m.id?.includes(`&type=style`))
          if (styles.length) {
            // `pluginVue.transform(mainModule)` must be called before `pluginVue.load(styleModule)`
            // to refresh the internal descriptor cache of `@vitejs/plugin-vue`
            reloadBeforeOthers.push(main)
            vueModules.push(...styles)
          }
          else {
            vueModules.push(main)
          }
        }
      }

      hmrSlidesIndexes.clear()

      await Promise.all(reloadBeforeOthers.map(m => ctx.server.reloadModule(m)))

      const moduleEntries = [
        ...ctx.modules.filter(i => i.id === templateMonacoRunDeps.id || i.id === templateMonacoTypes.id),
        ...vueModules,
        ...Array.from(moduleIds).map(id => ctx.server.moduleGraph.getModuleById(id)),
      ]
        .filter(notNullish)
        .filter(i => !i.id?.startsWith('/@id/@vite-icons'))

      updateServerWatcher()

      return moduleEntries
    },

    resolveId: {
      order: 'pre',
      handler(id) {
        if (id.startsWith('/@slidev/') || id.includes('__slidev_'))
          return id
        return null
      },
    },

    async load(id): Promise<Rolldown.LoadResult> {
      if (id === renderSourceId)
        return `export default ${JSON.stringify(renderSource.enabled ? renderSource.capture().stamp : null)}`

      const template = templates.find(i => i.id === id)
      if (template) {
        const templateContext: VirtualModuleContext = {
          resolve: this.resolve.bind(this),
          makeAbsoluteImportGlob,
        }
        return {
          code: await template.getContent.call(templateContext, options),
          map: { mappings: '' },
        }
      }

      const matchFacade = id.match(regexSlideFacadeId)
      if (matchFacade) {
        const [, no, type] = matchFacade
        const idx = +no - 1
        const sourceId = JSON.stringify(sourceIds[type as 'md' | 'frontmatter'][idx])
        return [
          `export * from ${sourceId}`,
          `export { default } from ${sourceId}`,
        ].join('\n')
      }

      const matchSource = id.match(regexSlideSourceId)
      if (matchSource) {
        const [, no, type] = matchSource
        const idx = +no - 1
        const snapshot = renderSource.enabled ? renderSource.capture() : null
        const slide = (snapshot ?? data).slides[idx]
        if (!slide)
          return

        if (type === 'md') {
          return {
            code: renderSource.enabled
              ? stampSlideSource(slide.content, snapshot!.stamp, slide.frontmatter.layout ?? snapshot!.slides[0]?.frontmatter?.defaults?.layout ?? null)
              : slide.content,
            map: { mappings: '' },
          }
        }
        else if (type === 'frontmatter') {
          const slideBase = {
            ...withRenderedNote(slide),
            frontmatter: undefined,
            source: undefined,
            importChain: undefined,
            // remove raw content in build, optimize the bundle size
            ...(mode === 'build' ? { raw: '', content: '', note: '' } : {}),
          }
          const fontmatter = getFrontmatter(idx)

          return {
            code: [
              '// @unocss-include',
              'import { computed, reactive, shallowReactive } from "vue"',
              `export const frontmatterData = ${JSON.stringify(fontmatter)}`,
              // handle HMR, update frontmatter with update
              'if (import.meta.hot) {',
              '  import.meta.hot.data.frontmatter ??= reactive(frontmatterData)',
              '  import.meta.hot.accept(({ frontmatterData: update }) => {',
              '    const frontmatter = import.meta.hot.data.frontmatter',
              '    Object.keys(frontmatter).forEach(key => {',
              '      if (!(key in update)) delete frontmatter[key]',
              '    })',
              '    Object.assign(frontmatter, update)',
              '  })',
              '}',
              'export const frontmatter = import.meta.hot ? import.meta.hot.data.frontmatter : reactive(frontmatterData)',
              'export default frontmatter',
              'export const meta = shallowReactive({',
              '  get layout(){ return frontmatter.layout },',
              '  get transition(){ return frontmatter.transition },',
              '  get class(){ return frontmatter.class },',
              '  get clicks(){ return frontmatter.clicks },',
              '  get name(){ return frontmatter.name },',
              '  get preload(){ return frontmatter.preload },',
              // No need to be reactive, as it's only used once after reload
              '  slide: {',
              `    ...(${JSON.stringify(slideBase)}),`,
              `    frontmatter,`,
              `    filepath: ${JSON.stringify(mode === 'dev' ? slide.source.filepath : '')},`,
              `    start: ${JSON.stringify(slide.source.start)},`,
              `    sourceIndex: ${JSON.stringify(slide.source.index)},`,
              `    id: ${idx},`,
              `    no: ${no},`,
              '  },',
              '  __clicksContext: null,',
              '  __preloaded: false,',
              '})',
            ].join('\n'),
            map: { mappings: '' },
          }
        }
      }

      // Entry files, shouldn't be processed by MarkdownIt
      if (data.markdownFiles[id])
        return ''
    },
  }

  function renderNote(text: string = '') {
    if (withoutNotes)
      return ''

    let clickCount = 0
    const notesAutoRuby: Record<string, string | undefined> = (data.headmatter as any).notesAutoRuby || {}

    // Apply [click] marker
    let md = text
      // replace [click] marker with span
      .replace(/\[click(?::(\d+))?\]/gi, (_, count = 1) => {
        clickCount += Number(count)
        return `<span class="slidev-note-click-mark" data-clicks="${clickCount}"></span>`
      })

    // Apply notesAutoRuby
    const keys = Object.keys(notesAutoRuby)
      .sort((b, a) => b.length - a.length)
      // Add word boundaries to the keys when they are simple alphabets or numbers
      .map(i => RE_WORD_CHARS_ONLY.test(i) ? `\\b${i}\\b` : i)

    if (keys.length) {
      const regex = new RegExp(`(${keys.join('|')})`, 'g')
      md = md.replace(
        regex,
        (match) => {
          if (notesAutoRuby[match])
            return `<ruby>${match}<rt>${notesAutoRuby[match]}</rt></ruby>`
          return match
        },
      )
    }

    const html = notesMd.render(md)
    return html
  }

  function withRenderedNote(data: SlideInfo): SlideInfo {
    return {
      ...data,
      ...withoutNotes && { note: '' },
      noteHTML: renderNote(data?.note),
    }
  }
}
