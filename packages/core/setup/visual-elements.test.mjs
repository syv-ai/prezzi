import assert from 'node:assert/strict'
import { test } from 'node:test'
import { editorOwnsWidth, elementKinds, freePlacement, insertedKind, insertedTextBoxShape } from './visual-elements.ts'

test('a new element starts below the title area and clear of the others', () => {
  assert.ok(freePlacement([{ x: 50, y: 25, width: 70, height: 20 }], 30, 12).y > 35)
  const placed = []
  for (let index = 0; index < 4; index++) placed.push({ ...freePlacement(placed, 30, 12), width: 30, height: 12 })
  for (const [i, a] of placed.entries())
    for (const b of placed.slice(i + 1))
      assert.equal(Math.abs(a.x - b.x) * 2 < 60 && Math.abs(a.y - b.y) * 2 < 24, false)
})

test('each kind marks its markup with its name, and only kinds in the table are recognised', () => {
  for (const [name, kind] of Object.entries(elementKinds)) {
    if ('prompt' in kind) continue
    assert.equal(insertedKind(name), name)
    const input = { ...kind.initial, url: `/uploads/${'a'.repeat(32)}.png` }
    assert.equal(kind.invalid(input), '')
    assert.match(kind.markup(input, `data-visual-inserted="${name}"`, 'left:1%'), new RegExp(`^<[A-Za-z]+ [^>]*data-visual-inserted="${name}"`))
  }
  for (const marker of ['', 'video', 'constructor', 'toString', undefined, null]) assert.equal(insertedKind(marker), undefined)
})

test('a resized inserted textbox loses width ownership when its source shape changes', () => {
  const sourceShape = 'position:absolute; left:50%; top:50%; height:12%; transform:translate(-50%, -50%); width:30%'
  assert.equal(editorOwnsWidth('310px', true, insertedTextBoxShape(sourceShape), '30%'), true)

  for (const style of [
    sourceShape.replace('left:50%', 'left:45px'),
    sourceShape.replace('height:12%', 'height:120px'),
    sourceShape.replace('position:absolute', 'position:relative'),
  ]) assert.equal(editorOwnsWidth('310px', true, insertedTextBoxShape(style), '30%'), false)
})

test('text is escaped and images must be uploads', () => {
  assert.match(elementKinds.text.markup({ text: '<b>&' }, '', ''), />&lt;b&gt;&amp;<\/p>$/)
  for (const url of ['javascript:alert(1)', '/uploads/x.png', `/uploads/${'a'.repeat(32)}.svg`, `/uploads/${'a'.repeat(32)}.png"`])
    assert.notEqual(elementKinds.image.invalid({ url }), '')
})

test('a prompt kind is written as the kind it stands for, never as a marker of its own', () => {
  assert.equal(elementKinds.generated.prompt.as, 'image')
  assert.equal(insertedKind('generated'), undefined)
  assert.equal('accept' in elementKinds.generated, false)
  const url = `/uploads/${'b'.repeat(32)}.jpg`
  assert.equal(elementKinds.generated.markup({ url, alt: 'x' }, 'a', 's'), elementKinds.image.markup({ url, alt: 'x' }, 'a', 's'))
})
