import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Fragment, Text } from 'vue'
import { restoreRendered } from './visual-rendered.ts'

// Just enough of the DOM for restoreRendered.
class FakeText {
  nodeType = 3
  data: string
  constructor(data: string) { this.data = data }
  get textContent() { return this.data }
}
class FakeElement {
  nodeType = 1
  tag: string
  childNodes: any[]
  constructor(tag: string, children: any[] = []) { this.tag = tag; this.childNodes = children }
  get firstChild() { return this.childNodes[0] }
  get textContent(): string { return this.childNodes.map(child => child.textContent).join('') }
  set textContent(text: string) { this.childNodes = [new FakeText(text)] }
  replaceChildren(...nodes: any[]) { this.childNodes = nodes }
  get html(): string { return this.childNodes.map(child => child instanceof FakeText ? child.data : `<${child.tag}>${child.html}</${child.tag}>`).join('') }
}

test('text typed beside formatted text goes back to what Vue rendered', () => {
  const start = new FakeText('Hej ')
  const strongText = new FakeText('verden')
  const strong = new FakeElement('strong', [strongText])
  const p = new FakeElement('p', [start, strong])
  const vnode = { type: 'p', el: p, children: [
    { type: Text, el: start, children: 'Hej ' },
    { type: 'strong', el: strong, children: [{ type: Text, el: strongText, children: 'verden' }] },
  ] }
  // The editor typed into the text nodes and added one of its own.
  start.data = 'Start Hej '
  strongText.data = 'verden slut'
  p.childNodes.push(new FakeText(' mere'))
  assert.equal(restoreRendered(vnode), true)
  assert.equal(p.html, 'Hej <strong>verden</strong>')
  assert.equal(p.childNodes[0], start)
  assert.equal(p.childNodes[1], strong)
})

test('an element whose formatting the editor removed gets it back', () => {
  const text = new FakeText('Hej')
  const strong = new FakeElement('strong', [text])
  const p = new FakeElement('p', [new FakeText('Hej')])
  assert.equal(restoreRendered({ type: 'p', el: p, children: [{ type: 'strong', el: strong, children: [{ type: Text, el: text, children: 'Hej' }] }] }), true)
  assert.equal(p.html, '<strong>Hej</strong>')
})

test('plain text goes back to the text Vue rendered', () => {
  const p = new FakeElement('p', [new FakeText('Hej'), new FakeElement('strong', [new FakeText('!')])])
  assert.equal(restoreRendered({ type: 'p', el: p, children: 'Hej' }), true)
  assert.equal(p.html, 'Hej')
  const same = new FakeText('Uændret')
  const q = new FakeElement('p', [same])
  restoreRendered({ type: 'p', el: q, children: 'Uændret' })
  assert.equal(q.childNodes[0], same)
})

test('content with a component or fragment in it is left as it is', () => {
  const p = new FakeElement('p', [new FakeText('Hej')])
  assert.equal(restoreRendered({ type: 'p', el: p, children: [{ type: Fragment, el: new FakeText(''), children: [] }] }), false)
  assert.equal(restoreRendered({ type: {}, el: p }), false)
  assert.equal(p.html, 'Hej')
})
