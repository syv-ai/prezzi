import { test } from 'node:test'
import assert from 'node:assert/strict'
import { applyVisualChanges } from './visual-sync.ts'
import { saveFailureMessage } from './visual-refusals.ts'
import { setLanguage } from '../i18n/index.ts'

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

test('the editor explains a refusal in plain words, and never shows the server\'s technical message', () => {
  for (const [reason, word] of [['authored-rotate', 'the rotation'], ['authored-scale', 'the size'], ['authored-translate', 'the position'], ['authored-width', 'the width']]) {
    const message = saveFailureMessage('Existing x belongs to this slide, not the visual editor', reason)
    assert.match(message, new RegExp(word))
    assert.match(message, /slides\.md/)
    // Discard throws away every unsaved change, not only this one.
    assert.match(message, /Discard removes every unsaved change/)
    assert.match(message, /copy/)
    assert.doesNotMatch(message, /belongs|Existing/)
  }
  const unknown = saveFailureMessage('Unsupported HTML opening tag')
  assert.doesNotMatch(unknown, /Unsupported/)
  assert.match(unknown, /Could not save/)
  assert.match(saveFailureMessage('Frontmatter text changed'), /Markdown/)
})

test('a deck in Danish gets the refusals in Danish', () => {
  setLanguage('da')
  try {
    const message = saveFailureMessage('Existing x belongs to this slide, not the visual editor', 'authored-rotate')
    assert.match(message, /^Kunne ikke gemme: drejningen er skrevet direkte i slides\.md/)
    assert.match(message, /Kassér fjerner alle ændringer, der ikke er gemt/)
  } finally { setLanguage('en') }
})

test('a place, size or turn written by hand in slides.md is locked; one the editor wrote is not', async () => {
  const { authoredTransforms } = await import('./visual-refusals.ts')
  const none = { offset: false, scale: false, rotate: false }
  assert.deepEqual(authoredTransforms(null, none), { move: false, scale: false, rotate: false })
  assert.deepEqual(authoredTransforms('position:absolute;left:10%;transform:translate(-50%,-50%)', none), { move: false, scale: false, rotate: false })
  assert.deepEqual(authoredTransforms('translate: 10px 0px; scale: 2; rotate: 5deg', none), { move: true, scale: true, rotate: true })
  assert.deepEqual(authoredTransforms('translate: 10px 0px; scale: 2; rotate: 5deg', { offset: true, scale: true, rotate: true }), { move: false, scale: false, rotate: false })
  assert.deepEqual(authoredTransforms('color: red; rotate:0.1turn', none), { move: false, scale: false, rotate: true })
})

test('gesture ownership is rebased when an external source update rebinds the element', async () => {
  const { gestureOwnership } = await import('./visual-refusals.ts')
  const none = { offset: false, scale: false, rotate: false }
  const oldSource = gestureOwnership('width: 30%; translate: 10px 0px', '30%', none)
  assert.deepEqual(oldSource, { widthOriginal: '30%', authored: { move: true, scale: false, rotate: false } })

  const updatedSource = gestureOwnership('width: 45%; scale: 1.2', '45%', none)
  assert.deepEqual(updatedSource, { widthOriginal: '45%', authored: { move: false, scale: true, rotate: false } })
})

test('the external-change rebind refreshes gesture ownership before accepting more edits', async () => {
  const { readFile } = await import('node:fs/promises')
  const editor = await readFile(new URL('./visual-editor.ts', import.meta.url), 'utf8')
  assert.match(editor, /draft\.sourcePath = result\.receipt\.path[\s\S]{0,250}refreshOwnership\(draft\)/)
  assert.match(editor, /draft\.widthOriginal = ownership\.widthOriginal/)
  assert.match(editor, /draft\.authored = draft\.target\.kind === 'html' \? ownership\.authored/)
})

test('a locked change is explained before anything moves', async () => {
  const { lockedTransformMessage } = await import('./visual-refusals.ts')
  assert.match(lockedTransformMessage('move'), /^Locked: the position is written directly in slides\.md/)
  assert.match(lockedTransformMessage('scale'), /the size/)
  assert.match(lockedTransformMessage('rotate'), /the rotation/)
})

test('undo, delete, copy, paste and insert explain failures plainly, keeping the editor\'s own reasons', async () => {
  const { failureMessage, ForAuthor, SaveRefused } = await import('./visual-refusals.ts')
  assert.equal(failureMessage('copy', new ForAuthor('The editor is busy; try again in a moment.')), 'Could not copy: The editor is busy; try again in a moment.')
  assert.equal(failureMessage('delete the element', new SaveRefused('Element changed')), 'Could not delete the element. Try again, or reload the page.')
  assert.equal(failureMessage('delete the element', new Error('Deletion receipt is unavailable')), 'Could not delete the element. Try again, or reload the page.')
  assert.match(failureMessage('undo', new SaveRefused('Existing rotate belongs to this slide', 'authored-rotate')), /^Could not undo: the rotation is written directly in slides\.md/)
})

test('a text box keeps the + menu\'s shape to have its width changed; a hand-edited one does not', async () => {
  const { insertedTextBoxShape } = await import('./visual-elements.ts')
  assert.equal(insertedTextBoxShape('position:absolute;left:25%;top:45%;width:30%;height:12%;transform:translate(-50%,-50%);margin:0'), true)
  assert.equal(insertedTextBoxShape('position:absolute;left:25%;top:45%;width:30%;height:12%;transform:translate(-50%,-50%);margin:0; translate: 4px 0px'), true)
  assert.equal(insertedTextBoxShape('position:absolute;left:10%;top:40%;width:30%;margin:0'), false)
})

test('resizing or turning something whose place is written by hand is locked too, since both shift its place', async () => {
  const { lockedGesture } = await import('./visual-refusals.ts')
  const placed = { move: true, scale: false, rotate: false }
  assert.equal(lockedGesture(placed, 'move'), 'move')
  assert.equal(lockedGesture(placed, 'resize'), 'move')
  assert.equal(lockedGesture(placed, 'resize-width'), 'move')
  assert.equal(lockedGesture(placed, 'rotate'), 'move')
  assert.equal(lockedGesture({ move: false, scale: true, rotate: false }, 'resize'), 'scale')
  assert.equal(lockedGesture({ move: false, scale: false, rotate: true }, 'rotate'), 'rotate')
  assert.equal(lockedGesture({ move: false, scale: false, rotate: false }, 'resize-width'), undefined)
  assert.equal(lockedGesture(undefined, 'move'), undefined)
})

test('the editor owns a width it wrote, none at all, or a + text box\'s first percentage width', async () => {
  const { editorOwnsWidth } = await import('./visual-elements.ts')
  assert.equal(editorOwnsWidth(undefined, false, false), true)
  assert.equal(editorOwnsWidth('120px', true, false), true)
  assert.equal(editorOwnsWidth('30%', false, true), true)
  assert.equal(editorOwnsWidth('30%', false, true, '30%'), true)
  assert.equal(editorOwnsWidth('30%', false, true, '29%'), false)
  // A + text box whose width was changed to pixels by hand.
  assert.equal(editorOwnsWidth('120px', false, true), false)
  assert.equal(editorOwnsWidth('30%', false, false), false)
})
