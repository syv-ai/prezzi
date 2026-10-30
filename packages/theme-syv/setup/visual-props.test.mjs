import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyVisualChanges, inspectPropSource } from './visual-sync.ts'
import { stringLiterals } from './visual-props.ts'

const deck = (body) => `---\nlayout: default\n---\n<div class="frame-shell">\n  <div class="frame-content">\n${body}\n  </div>\n</div>\n`
const edit = (source, target, textBefore, textAfter) =>
  applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'prop', ...target }, textBefore, textAfter, delta: { x: 0, y: 0 } }])

test('a static prop is rewritten in place', () => {
  const source = deck('    <Label text="Rediger mig" />')
  assert.equal(edit(source, { path: [0, 0, 0], tag: 'label', prop: 'text' }, 'Rediger mig', 'Ny & "bedre" tekst'),
    deck('    <Label text="Ny &amp; &quot;bedre&quot; tekst" />'))
})

test('a kebab-case attribute answers to its camelCase prop, and single quotes stay single', () => {
  const source = deck(`    <flow-chart step-label='Start' />`)
  assert.equal(edit(source, { path: [0, 0, 0], tag: 'flowchart', prop: 'stepLabel' }, 'Start', `It's here`),
    deck(`    <flow-chart step-label='It&#39;s here' />`))
})

test('an item of a bound array of strings is rewritten without touching the others', () => {
  const source = deck(`    <Flow :steps="['Indberet', 'Triagér', 'Luk']" />`)
  const after = edit(source, { path: [0, 0, 0], tag: 'flow', prop: 'steps', index: 1 }, 'Triagér', `Vurdér "nu" & 'her'`)
  assert.equal(after, deck(`    <Flow :steps="['Indberet', 'Vurdér \\x22nu\\x22 \\x26 \\'her\\'', 'Luk']" />`))
  assert.equal(edit(after, { path: [0, 0, 0], tag: 'flow', prop: 'steps', index: 1 }, `Vurdér "nu" & 'her'`, 'Triagér'), source)
})

test('a bound string literal is rewritten and reads back as the same text', () => {
  const source = deck(`    <Chart v-bind:label='"Meldte fejl"' />`)
  const after = edit(source, { path: [0, 0, 0], tag: 'chart', prop: 'label' }, 'Meldte fejl', 'Fejl i alt')
  assert.equal(after, deck(`    <Chart v-bind:label='"Fejl i alt"' />`))
  assert.equal(edit(after, { path: [0, 0, 0], tag: 'chart', prop: 'label' }, 'Fejl i alt', 'Meldte fejl'), source)
})

test('a component found again by its text when the rendered path drifted', () => {
  const source = deck('    <Card>\n      <Label text="Inde i et kort" />\n    </Card>')
  assert.match(edit(source, { path: [0, 0, 0], tag: 'label', prop: 'text' }, 'Inde i et kort', 'Rettet'), /<Label text="Rettet" \/>/)
  assert.deepEqual(inspectPropSource(source, 1, { kind: 'prop', path: [0, 0, 0], tag: 'label', prop: 'text' }, 'Inde i et kort').path, [0, 0, 0, 0])
})

test('computed, changed, ambiguous or multi-line prop text is refused', () => {
  const target = { path: [0, 0, 0], tag: 'flow', prop: 'steps' }
  assert.throws(() => edit(deck('    <Flow :steps="steps" />'), { ...target, index: 0 }, 'a', 'b'), { status: 409 })
  assert.throws(() => edit(deck('    <Flow :steps="[`a${x}`]" />'), { ...target, index: 0 }, 'a', 'b'), { status: 409 })
  assert.throws(() => edit(deck(`    <Flow :steps="['a']" />`), { ...target, index: 0 }, 'old', 'b'), { status: 409 })
  assert.throws(() => edit(deck(`    <Flow :steps="'a'" />`), { ...target, index: 0 }, 'a', 'b'), { status: 409 })
  assert.throws(() => edit(deck('    <Label text="x" />\n    <Label text="x" />'), { path: [0, 0, 5], tag: 'label', prop: 'text' }, 'x', 'y'), /ambiguous/)
  assert.throws(() => edit(deck('    <Label text="x" />'), { path: [0, 0, 0], tag: 'label', prop: 'text' }, 'x', 'a\nb'), /single line/)
  assert.throws(() => applyVisualChanges(deck('    <Label text="x" />'), [{ slideNumber: 1, target: { kind: 'prop', path: [0, 0, 0], tag: 'label', prop: 'text' }, textBefore: 'x', textAfter: 'x', delta: { x: 4, y: 0 } }]), /Only the text/)
})

test('string literals are read with their escapes, and anything else is not a literal', () => {
  assert.deepEqual(stringLiterals(`[ 'a\\'b', "\\x22c\\u0041", \`d\`, ]`).items.map(item => item.value), [`a'b`, '"cA', 'd'])
  assert.equal(stringLiterals(`'a' + 'b'`), null)
  assert.equal(stringLiterals(`['a', b]`), null)
  assert.equal(stringLiterals('items'), null)
})

test('slide 1 without a layout is a cover, so its props are not offered for editing', () => {
  const source = `---\ntitle: Deck\n---\n<Label text="Forside" />\n\n---\n\n<Label text="Indhold" />\n`
  const target = { kind: 'prop', path: [0], tag: 'label', prop: 'text' }
  assert.throws(() => inspectPropSource(source, 1, target, 'Forside'), /default-layout/)
  assert.deepEqual(inspectPropSource(source, 2, target, 'Indhold').path, [0])
})

test('a refused prop says why, so the editor can tell the author', () => {
  const check = (body, target, text, slide = 1) => {
    try { inspectPropSource(deck(body), slide, { kind: 'prop', ...target }, text); return 'accepted' }
    catch (error) { return error.reason }
  }
  const label = { path: [0, 0, 0], tag: 'label', prop: 'text' }
  assert.equal(check('    <Label :text="title" />', label, 'x'), 'not-text')
  assert.equal(check('    <Flow :steps="steps" />', { path: [0, 0, 0], tag: 'flow', prop: 'steps', index: 0 }, 'a'), 'not-text')
  assert.equal(check('    <Label text="x" />\n    <Label text="x" />', { ...label, path: [0, 0, 5] }, 'x'), 'ambiguous')
  assert.equal(check('    <Label text="x" />', label, 'old'), 'changed')
  assert.equal(check('    <Label text="x" />', label, 'x', 4), 'changed')
  assert.equal(check('    <Label text="x" />', label, 'x'), 'accepted')
  // The literal one changed; the other Label is bound to a variable, but that is not this prop's reason.
  assert.equal(check('    <Label text="new" />\n    <Label :text="title" />', label, 'old'), 'changed')
  assert.equal(check('    <Label :text="title" />\n    <Label text="new" />', label, 'old'), 'not-text')
  const cover = `---\ntitle: Deck\n---\n<Label text="Forside" />\n`
  assert.throws(() => inspectPropSource(cover, 1, { kind: 'prop', path: [0], tag: 'label', prop: 'text' }, 'Forside'), { reason: 'layout' })
})
