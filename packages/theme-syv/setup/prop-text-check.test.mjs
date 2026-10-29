import { test } from 'node:test'
import assert from 'node:assert/strict'
import { uneditablePropText } from './prop-text-check.ts'

const component = (script, template) => `<script setup lang="ts">\n${script}\n</script>\n\n<template>\n${template}\n</template>\n`
const problems = (script, template) => uneditablePropText(component(script, template), '/deck/components/X.vue')

test('a text prop shown without data-visual-prop is reported with its line', () => {
  const found = problems('defineProps<{ label: string; count: number }>()', '  <div class="box">\n    <p>{{ label }}</p>\n    <b>{{ count }}</b>\n  </div>')
  assert.equal(found.length, 1)
  assert.equal(found[0].line, 7)
  assert.match(found[0].message, /"label" without data-visual-prop.*<span data-visual-prop="label">/)
})

test('marked text props, items and v-for items pass', () => {
  assert.deepEqual(problems('const props = defineProps<{ label: string; steps: string[] }>()', `  <div>
    <p data-visual-prop="label">{{ props.label }}</p>
    <p data-visual-prop="steps.0">{{ steps[0] }}</p>
    <span v-for="(step, i) in steps" :key="i" :data-visual-prop="\`steps.\${i}\`">{{ step }}</span>
  </div>`), [])
})

test('list items and v-for items without a marker are reported', () => {
  const found = problems('interface Props { steps: Array<string> }\nwithDefaults(defineProps<Props>(), { steps: () => [] })', `  <ol>
    <li v-for="step in steps" :key="step">{{ step }}</li>
    <li>{{ steps[2] }}</li>
  </ol>`)
  assert.equal(found.length, 2)
  assert.match(found[0].message, /:data-visual-prop="`steps.\$\{i\}`"/)
})

test('runtime declarations count, and a marker must hold only the prop', () => {
  const found = problems('defineProps({ title: String, sub: { type: String, default: "" }, n: Number })', `  <div>
    <h2 data-visual-prop="title">Om {{ title }}</h2>
    <p data-visual-prop="title">{{ sub }}</p>
    <p>{{ n }}</p>
  </div>`)
  assert.equal(found.length, 2)
  assert.match(found[0].message, /only content/)
  assert.match(found[1].message, /names another prop/)
})

test('a marker must name the item shown, not only its prop', () => {
  const found = problems('defineProps<{ steps: string[]; other: string[] }>()', `  <div>
    <p data-visual-prop="steps.0">{{ steps[1] }}</p>
    <p :data-visual-prop="'steps.' + 0">{{ steps[1] }}</p>
    <span v-for="(step, i) in steps" :key="i" :data-visual-prop="\`steps.\${0}\`">{{ step }}</span>
    <span v-for="(step, i) in steps" :key="i" data-visual-prop="steps.0">{{ step }}</span>
    <div v-for="(step, i) in steps" :key="i"><span v-for="(x, j) in other" :key="j" :data-visual-prop="\`steps.\${j}\`">{{ step }}</span></div>
  </div>`)
  assert.equal(found.length, 5)
  for (const problem of found) assert.match(problem.message, /names another prop or item/)
  assert.match(found[0].message, /Mark it data-visual-prop="steps.1"/)
  assert.match(found[2].message, /Mark it :data-visual-prop="`steps.\$\{i\}`"/)
})

test('bound markers that agree with the item shown pass', () => {
  assert.deepEqual(problems('defineProps<{ label: string; steps: string[] }>()', `  <div>
    <p :data-visual-prop="'label'">{{ label }}</p>
    <p :data-visual-prop="\`steps.\${ 1 }\`">{{ steps[1] }}</p>
    <template v-for="(step, i) in steps" :key="i">
      <span :data-visual-prop="'steps.' + i">{{ step }}</span>
      <b :data-visual-prop="\`steps.\${i}\`">{{ steps[i] }}</b>
    </template>
  </div>`), [])
})

test('a bound marker the check cannot read, or an item with no index, is reported', () => {
  const found = problems('defineProps<{ steps: string[] }>()', `  <div>
    <p v-for="(step, i) in steps" :key="i" :data-visual-prop="markerFor(i)">{{ step }}</p>
    <p v-for="step in steps" :key="step" :data-visual-prop="\`steps.\${i}\`">{{ step }}</p>
    <div v-for="(step, i) in steps" :key="i"><p v-for="i in 3" :key="i" :data-visual-prop="\`steps.\${i}\`">{{ step }}</p></div>
  </div>`)
  assert.equal(found.length, 3)
  assert.match(found[0].message, /form the check cannot read/)
  assert.match(found[1].message, /names no index of its own/)
  assert.match(found[2].message, /names no index of its own/)
})

test('an index computed from an expression is reported, not compared as written', () => {
  // 'steps.' + 1 + 1 names item 11, while steps[1+1] shows item 2: the same text, different items.
  const found = problems('defineProps<{ steps: string[] }>()', `  <div>
    <p :data-visual-prop="'steps.' + 1 + 1">{{ steps[1+1] }}</p>
    <p data-visual-prop="steps.2">{{ steps[1+1] }}</p>
    <p v-for="(step, i) in steps" :key="i" :data-visual-prop="'steps.' + i + 1">{{ step }}</p>
    <p v-for="(step, i) in steps" :key="i" :data-visual-prop="\`steps.\${i + 1}\`">{{ step }}</p>
  </div>`)
  assert.equal(found.length, 4)
  assert.match(found[0].message, /expression the check cannot follow/)
  assert.match(found[1].message, /expression the check cannot follow/)
  assert.match(found[2].message, /form the check cannot read/)
  assert.match(found[3].message, /form the check cannot read/)
})

test('a text prop outside an element is reported with how to wrap it', () => {
  const found = uneditablePropText('<script setup lang="ts">\ndefineProps<{ title: string; steps: string[] }>()\n</script>\n<template>{{ title }}<template v-for="(step, i) in steps" :key="i">{{ step }}</template></template>\n', '/deck/components/Z.vue')
  assert.equal(found.length, 2)
  assert.match(found[0].message, /"title" outside an element.*Wrap it in a marked element: <span data-visual-prop="title">\{\{ title \}\}<\/span>/)
  assert.match(found[1].message, /"steps" outside an element.*<span :data-visual-prop="`steps.\$\{i\}`">/)
})

test('SVG text, computed text and components without text props are left alone', () => {
  assert.deepEqual(problems('defineProps<{ label: string }>()', '  <svg viewBox="0 0 10 10"><text>{{ label }}</text></svg>'), [])
  assert.deepEqual(problems('defineProps<{ label: string }>()', '  <p>{{ label.toUpperCase() }}</p>'), [])
  assert.deepEqual(problems('defineProps<{ focus: number }>()', '  <p>{{ focus }}</p>'), [])
  assert.deepEqual(uneditablePropText('<template><p>Hej</p></template>', '/deck/components/Y.vue'), [])
})

test('a kebab-case marker names its camelCase prop, as the editor reads it', () => {
  assert.deepEqual(problems('defineProps<{ stepLabel: string }>()', '  <p data-visual-prop="step-label">{{ stepLabel }}</p>'), [])
})
