// Run with `node --test packages/slidev/node/vite/hmrRerender.test.ts`.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compileTemplate } from '@vue/compiler-sfc'
import { patchSlideHmr, rerenderSignature } from './hmrRerender.ts'

// A slide module as plugin-vue gives it: script setup, then Vue's compiled template
// (hoisted props and the render function), then the HMR tail.
const slide = (template: string, { layout = 'default', setup = '' } = {}) => {
  const { code } = compileTemplate({ source: template, id: 'slide', filename: 'slides.md__slidev_2.md' })
  return `
import InjectedLayout from "/theme/layouts/${layout}.vue"
import { useSlideContext as _useSlideContext } from "/client/context.ts"

const _sfc_main = {
  __name: 'slides.md__slidev_2',
  setup(__props, { expose: __expose }) {
  const { $clicksContext } = _useSlideContext()
  $clicksContext.setup()
  ${setup}
  return { $clicksContext, InjectedLayout }
}
}
${code.replace('export function render(', 'function _sfc_render(')}

import.meta.hot.accept(mod => {
  if (!mod) return
  const { default: updated, _rerender_only } = mod
  if (_rerender_only) {
    __VUE_HMR_RUNTIME__.rerender(updated.__hmrId, updated.render)
  } else {
    __VUE_HMR_RUNTIME__.reload(updated.__hmrId, updated)
  }
})
export default _sfc_main`
}

const same = (a: string, b: string) => assert.equal(rerenderSignature(slide(b)), rerenderSignature(slide(a)))
const differ = (a: string, b: string) => assert.notEqual(rerenderSignature(slide(b)), rerenderSignature(slide(a)))

test('on a slide without clicks, text, class, style, structure and prop edits re-render', () => {
  const before = '<p class="body-prose">Hej</p><Badge label="Komponent" />'
  same(before, '<p class="body-prose">Hej <strong>verden</strong></p><Badge label="Komponent" />')
  same(before, '<p class="body-prose changed" style="left: 20%">Hej</p><Badge label="Komponent" />')
  same(before, '<div class="body-prose">Hej</div><p>Ny</p><Badge label="Komponent tekst" />')
})

test('on a slide with clicks, any change to its markup remounts', () => {
  const before = '<p class="body-prose" v-click.fade="3">Første</p><p v-click>Andet</p><p>Hej</p>'
  differ(before, before.replace('v-click.fade="3"', 'v-click.fade="5"'))
  differ(before, '<div class="body-prose" v-click.fade="3">Første</div><p v-click>Andet</p><p>Hej</p>')
  differ(before, before.replace('class="body-prose"', 'class="body-prose changed"'))
  differ(before, before.replace('>Hej<', '>Hej igen<'))
})

test('adding or removing the slide\'s clicks remounts', () => {
  differ('<p>Hej</p>', '<p v-click>Hej</p>')
  differ('<p v-after>Hej</p>', '<p>Hej</p>')
  differ('<p>Hej</p>', '<v-clicks><p>Hej</p></v-clicks>')
})

// Fenced code, KaTeX and magic-move blocks as the markdown transformers emit them
// (syntax/codeblock/wrapper.ts, syntax/katex.ts, syntax/codeblock/magic-move.ts).
const code = (ranges: string[]) => `<p>Hej</p><CodeBlockWrapper  title="" :ranges='${JSON.stringify(ranges)}'><pre class="shiki"><code><span class="line">const a = 1</span>\n<span class="line">const b = 2</span>\n<span class="line">const c = 3</span></code></pre></CodeBlockWrapper>`
const katex = (ranges: string[]) => `<p>Hej</p><KaTexBlockWrapper  :ranges='${JSON.stringify(ranges)}'><span class="katex-display">x</span></KaTexBlockWrapper>\n`
const magicMove = (ranges: string[][]) => `<p>Hej</p><ShikiMagicMove v-bind="{}" steps-lz="abc" :title='""' :step-ranges='${JSON.stringify(ranges)}' />`

test('code, KaTeX and magic-move blocks count their steps as clicks, so changing them remounts', () => {
  differ(code(['1', '2']), code(['1', '2', '3']))
  differ(code([]), code(['1', '2']))
  differ(code(['1', '2']), code(['1', '2']).replace('>Hej<', '>Hej igen<'))
  differ(katex(['1', '2']), katex(['1', '2', '3']))
  differ(magicMove([['1'], ['2']]), magicMove([['1'], ['2'], ['3']]))
})

test('a script or layout change remounts', () => {
  const before = slide('<p>Hej</p>')
  assert.notEqual(rerenderSignature(slide('<p>Hej</p>', { layout: 'cover' })), rerenderSignature(before))
  assert.notEqual(rerenderSignature(slide('<p>Hej</p>', { setup: 'const x = 1' })), rerenderSignature(before))
})

test('the HMR tail re-renders only when the signature matches and the page does not cancel it', () => {
  const module = slide('<p>Hej</p>')
  const patched = patchSlideHmr(module, 2)!
  assert.match(patched, /if \(mod\.__slidev_hmr_signature === __slidev_hmr_signature && window\.dispatchEvent\(new CustomEvent\('slidev:before-rerender', \{ cancelable: true, detail: \{ no: 2 \} \}\)\)\) \{\n\s*__VUE_HMR_RUNTIME__\.rerender/)
  assert.ok(patched.includes(`export const __slidev_hmr_signature = ${JSON.stringify(rerenderSignature(module))}`))
  assert.ok(!patched.includes('_rerender_only)'))
})

test('a module without the HMR tail (a build) is left alone', () => {
  assert.equal(patchSlideHmr('export default {}', 1), undefined)
})
