import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyVisualChanges } from './visual-sync.ts'
import { saveFailureMessage } from './visual-refusals.ts'

const slide = (style) => `---\ntheme: syv\n---\n\n---\n\n<p style="${style}">Hej</p>\n`
const change = (over) => ({ slideNumber: 2, target: { kind: 'html', path: [0], tag: 'p' }, textBefore: 'Hej', textAfter: 'Hej', delta: { x: 0, y: 0 }, ...over })

test('a size, turn, place or width the author wrote is refused with a reason the editor can explain', () => {
  const cases = [
    ['rotate: 5deg', { rotation: { before: 5, after: 20 } }, 'authored-rotate'],
    ['scale: 2', { scale: { before: 2, after: 3 } }, 'authored-scale'],
    ['translate: 10px 0px', { delta: { x: 5, y: 0 } }, 'authored-translate'],
    ['width: 120px', { width: { before: 120, after: 200 } }, 'authored-width'],
  ]
  for (const [style, over, reason] of cases) {
    assert.throws(() => applyVisualChanges(slide(style), [change(over)]), error => error.reason === reason, style)
  }
})

test('the editor explains a refusal in plain Danish, and never shows the server\'s English', () => {
  for (const [reason, word] of [['authored-rotate', 'drejningen'], ['authored-scale', 'størrelsen'], ['authored-translate', 'placeringen'], ['authored-width', 'bredden']]) {
    const message = saveFailureMessage('Existing x belongs to this slide, not the visual editor', reason)
    assert.match(message, new RegExp(word))
    assert.match(message, /slides\.md/)
    // Kassér throws away every unsaved change, not only this one.
    assert.match(message, /Kassér fjerner alle ændringer, der ikke er gemt/)
    assert.match(message, /kopiér/)
    assert.doesNotMatch(message, /belongs|Existing/)
  }
  const unknown = saveFailureMessage('Unsupported HTML opening tag')
  assert.doesNotMatch(unknown, /Unsupported/)
  assert.match(unknown, /Kunne ikke gemme/)
  assert.match(saveFailureMessage('Cover text changed'), /Markdown/)
})
