import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { parseSync } from '@slidev/parser'
import { compile } from '@vue/compiler-dom'
import { applyStructureChange, inspectDeletionSource, inspectStructureSource } from './visual-structure.ts'
import { applyVisualChanges } from './visual-sync.ts'
import { deckRevision, loadDeck, syncDeckStructureChange } from './visual-deck.ts'

// Structure edits on files with CR LF line breaks. The parser hands out a slide's text with LF
// only, so every expectation here is exact file bytes, built line by line, each with its own break.
// (A checkout may convert this file's line breaks; none of the fixtures depend on them.)

// Slide 2 is long, so a position in it is far from where counting without the CRs would put it.
const slides = [
  ['---', 'theme: syv', 'layout: default', '---', '',
    '<div class="frame-shell">', '  <h1 class="title">One</h1>', '  <p class="body">Body one</p>', '</div>', ''],
  ['---', 'layout: default', 'title: Two', '---', '',
    '<div class="frame-shell">', ...Array.from({ length: 40 }, (_, i) => `  <p class="filler">Filler ${i}</p>`),
    '  <div class="box">', '    <span>Inside</span>', '  </div>',
    '  <p class="next">Next</p>',
    '  <p class="wrapped">first half', '  second half</p>',
    '  <div class="row"><span>Inline</span><span>Stays</span></div>',
    '  <p class="tail">Tail</p>', '</div>', ''],
  ['---', '', '# Markdown heading', '', '<div class="free">Free</div>', ''],
  ['---', '', 'Closing words'],
]
const lines = slides.flat()
const slideOfLine = slides.flatMap((slide, index) => slide.map(() => index + 1))

const forms = {
  'LF': () => '\n',
  'CR LF': () => '\r\n',
  'one slide LF, the others CR LF': i => slideOfLine[i] === 2 ? '\n' : '\r\n',
  'one slide CR LF, the others LF': i => slideOfLine[i] === 2 ? '\r\n' : '\n',
  'mixed within each slide': i => i % 2 ? '\r\n' : '\n',
  'LF, no final line break': i => i === lines.length - 1 ? '' : '\n',
  'CR LF, no final line break': i => i === lines.length - 1 ? '' : '\r\n',
}
const rowsOf = eol => lines.map((text, i) => ({ text, eol: eol(i) }))
const render = rows => rows.map(row => row.text + row.eol).join('')
const rowAt = (rows, text) => {
  const found = rows.flatMap((row, i) => row.text === text ? [i] : [])
  assert.ok(found.length, `no line ${text}`)
  return found[0]
}
/** The closing line of the frame-shell on a slide. */
const shellEnd = (rows, slide) => rows.findIndex((row, i) => slideOfLine[i] === slide && row.text === '</div>')
const replaced = (rows, at, count, ...added) => [...rows.slice(0, at), ...added, ...rows.slice(at + count)]

const identity = '12345678-1234-4234-8234-123456789abc'
const frame = { left: 0, top: 0, width: 100, height: 100 }
const place = { x: 50, y: 50, width: 30, height: 12 }
const placed = 'position:absolute;left:50%;top:50%;width:30%;height:12%;transform:translate(-50%,-50%)'
const url = `/uploads/${'a'.repeat(32)}.png`
const marks = (kind, gap) => `data-visual-inserted="${kind}" data-visual-id="${identity}" data-visual-gap-before="${gap}" data-visual-gap-after="0"`
const textbox = (gap, text = 'New') => `<p class="body-prose" ${marks('text', gap)} data-visual-width-source="30%" style="${placed};margin:0">${text}</p>`
const image = `<div class="slide-element-image" ${marks('image', 1)} style="${placed}"><img src="${url}" alt="A" draggable="false" style="width:100%;height:100%;object-fit:contain;pointer-events:none" /></div>`
const author = (slideNumber, more) => ({ action: 'author', slideNumber, identity, element: 'text', text: 'New', ...place, ...more })
const copy = (source, from, path, slideNumber, parentPath, index, hint) => applyStructureChange(source,
  { action: 'insert', slideNumber, identity, source: inspectStructureSource(source, from, path, hint), parentPath, index })

/** Each case returns the new file, and the lines it must consist of. */
const insertions = {
  'a textbox in the first slide, which has the headmatter': (source, rows) => {
    const at = shellEnd(rows, 1)
    return [1, applyStructureChange(source, author(1, { shell: 'wrapper', frame })), replaced(rows, at, 0, { text: textbox(1), eol: rows[at - 1].eol })]
  },
  'an image far down a slide with its own frontmatter': (source, rows) => {
    const at = shellEnd(rows, 2)
    return [2, applyStructureChange(source, author(2, { shell: 'wrapper', frame, element: 'image', url, alt: 'A' })),
      replaced(rows, at, 0, { text: image, eol: rows[at - 1].eol })]
  },
  'a textbox after Markdown on a slide without a shell, at the end of the file': (source, rows) => {
    const last = rows.length - 1
    const eol = rows[last].eol || rows[last - 1].eol
    return [4, applyStructureChange(source, author(4)),
      replaced(rows, last, 1, { text: rows[last].text, eol }, { text: '', eol }, { text: textbox(2), eol: rows[last].eol })]
  },
  'a textbox on a slide without a shell that ends in HTML': (source, rows) => {
    const at = rowAt(rows, '<div class="free">Free</div>')
    const { eol } = rows[at]
    return [3, applyStructureChange(source, author(3)),
      replaced(rows, at, 1, { text: rows[at].text, eol }, { text: '', eol }, { text: textbox(2), eol })]
  },
  'a copy of a several-line block, pasted within its slide': (source, rows) => {
    const at = rowAt(rows, '  <p class="next">Next</p>')
    const { eol } = rows[at]
    // The box is the 41st element in the shell; its copy goes before the one that follows it.
    return [2, copy(source, 2, [0, 40], 2, [0], 41), replaced(rows, at, 1,
      { text: `  <div data-visual-id="${identity}" class="box">`, eol },
      { text: '    <span>Inside</span>', eol },
      { text: '  </div><p class="next">Next</p>', eol })]
  },
  'a copy of a several-line block, pasted above Markdown on another slide': (source, rows) => {
    const at = rowAt(rows, '# Markdown heading')
    const { eol } = rows[at]
    return [3, copy(source, 2, [0, 40], 3, [], 0), replaced(rows, at, 0,
      { text: `<div data-visual-id="${identity}" data-visual-gap-before="0" data-visual-gap-after="2" class="box">`, eol },
      { text: '    <span>Inside</span>', eol },
      { text: '  </div>', eol },
      { text: '', eol })]
  },
  'a copy pasted after Markdown at the end of the file': (source, rows) => {
    const last = rows.length - 1
    const eol = rows[last].eol || rows[last - 1].eol
    return [4, copy(source, 1, [0, 1], 4, [], 1), replaced(rows, last, 1, { text: rows[last].text, eol }, { text: '', eol },
      { text: `<p data-visual-id="${identity}" data-visual-gap-before="2" data-visual-gap-after="0" class="body">Body one</p>`, eol: rows[last].eol })]
  },
  'a copy of a Markdown heading, pasted into a shell': (source, rows) => {
    const at = rowAt(rows, '  <h1 class="title">One</h1>')
    return [1, copy(source, 3, [], 1, [0], 0, { text: 'Markdown heading' }), replaced(rows, at, 1,
      { text: `  <h1 data-visual-id="${identity}">Markdown heading</h1><h1 class="title">One</h1>`, eol: rows[at].eol })]
  },
}

/** Elements to delete: their path on slide 2, and the lines before and after. */
const deletions = {
  'a line far down the slide': { path: [0, 41], tag: 'p', first: '  <p class="next">Next</p>', count: 1 },
  'an element written over two lines': { path: [0, 42], tag: 'p', first: '  <p class="wrapped">first half', count: 2 },
  'the last element in the shell': { path: [0, 44], tag: 'p', first: '  <p class="tail">Tail</p>', count: 1 },
  'an element inside a line': { path: [0, 43, 0], tag: 'span', first: '  <div class="row"><span>Inline</span><span>Stays</span></div>', count: 1,
    left: '  <div class="row"><span>Stays</span></div>' },
}

/** The result is the same deck to the parser, and every slide still compiles. */
function assertSound(before, after) {
  const [was, is] = [before, after].map(source => parseSync(source, 'slides.md').slides)
  assert.deepEqual(is.map(slide => slide.frontmatter), was.map(slide => slide.frontmatter))
  for (const slide of is) {
    const errors = []
    compile(slide.content, { onError: error => errors.push(error.message) })
    assert.deepEqual(errors, [], slide.content)
  }
}
const removal = (source, slideNumber) => {
  const { path, tag, hash } = inspectStructureSource(source, slideNumber, [], { identity })
  return { action: 'remove', slideNumber, identity, path, tag, hash }
}
function deletion(source, { path, tag }) {
  const change = { action: 'delete', slideNumber: 2, path, tag, hash: inspectStructureSource(source, 2, path).hash }
  const receipt = { ...inspectDeletionSource(source, change), token: 'token' }
  const deleted = applyStructureChange(source, change)
  return { deleted, restore: from => applyStructureChange(from, { action: 'restore', slideNumber: 2, token: 'token' }, undefined, receipt) }
}

for (const [form, eol] of Object.entries(forms)) {
  const rows = rowsOf(eol)
  const source = render(rows)

  for (const [name, insert] of Object.entries(insertions)) {
    test(`${form}: ${name} is written there, and undo gives the original bytes`, () => {
      const [slideNumber, added, expected] = insert(source, rows)
      assert.equal(added, render(expected))
      assertSound(source, added)
      assert.equal(applyStructureChange(added, removal(added, slideNumber)), source)
    })
  }

  for (const [name, target] of Object.entries(deletions)) {
    test(`${form}: deleting ${name} removes exactly it, and undo puts it back`, () => {
      const at = rowAt(rows, target.first)
      const left = target.left ? [{ text: target.left, eol: rows[at].eol }] : []
      const { deleted, restore } = deletion(source, target)
      assert.equal(deleted, render(replaced(rows, at, target.count, ...left)))
      assertSound(source, deleted)
      // Restored lines take the break of the line they return in front of: the original bytes,
      // unless the breaks differ from line to line.
      const next = rows[at + target.count].eol
      const back = target.left ? rows : replaced(rows, at, target.count,
        ...rows.slice(at, at + target.count).map(row => ({ text: row.text, eol: next })))
      assert.equal(restore(deleted), render(back))
      if (form !== 'mixed within each slide') assert.equal(restore(deleted), source)
      assertSound(source, restore(deleted))
    })
  }
}

for (const [form, source] of [
  ['with a blank line before the next slide', ['---', 'layout: default', '---', '', '<p>a</p>', '', '---', 'layout: default', '---', '', '---', 'layout: default', '---', '', '<p>c</p>', ''].join('\r\n')],
  ['at the end of the file', ['---', 'layout: default', '---', '', '<p>a</p>', '', '---', 'layout: default', '---', ''].join('\r\n')],
]) {
  test(`CR LF: a textbox on an empty slide ${form} leaves its frontmatter whole`, () => {
    const added = applyStructureChange(source, author(2))
    const frontmatterEnd = source.indexOf('---', source.indexOf('---\r\nlayout', 3) + 3) + '---\r\n'.length
    assert.equal(added, source.slice(0, frontmatterEnd) + textbox(0) + source.slice(frontmatterEnd))
    assertSound(source, added)
    assert.equal(applyStructureChange(added, removal(added, 2)), source)
  })
}

test('line breaks in a new text box are written as the file writes them, never doubled', () => {
  const rows = rowsOf(forms['CR LF'])
  const at = shellEnd(rows, 1)
  for (const text of ['two\nlines', 'two\r\nlines']) {
    const added = applyStructureChange(render(rows), author(1, { shell: 'wrapper', frame, text }))
    assert.equal(added, render(replaced(rows, at, 0, { text: textbox(1, 'two\r\nlines'), eol: '\r\n' })))
  }
})

test('structure edits work on the mixed file a text edit leaves behind', () => {
  const edited = applyVisualChanges(render(rowsOf(forms['CR LF'])), [{
    slideNumber: 2, target: { kind: 'html', path: [0, 41], tag: 'p' }, textBefore: 'Next', textAfter: 'Edited', delta: { x: 0, y: 0 },
  }])
  for (const slideNumber of [1, 2, 3]) {
    const added = applyStructureChange(edited, author(slideNumber, slideNumber < 3 ? { shell: 'wrapper', frame } : {}))
    assertSound(edited, added)
    assert.equal(applyStructureChange(added, removal(added, slideNumber)), edited)
  }
  const { deleted, restore } = deletion(edited, deletions['the last element in the shell'])
  assertSound(edited, deleted)
  assert.equal(restore(deleted), edited)
})

test('the dev server edits a CR LF deck and its imported file, and undo restores both', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'visual-eol-'))
  try {
    const entry = join(dir, 'slides.md'), part = join(dir, 'part.md')
    const files = {
      [entry]: ['---', 'layout: default', '---', '', '<p>Entry</p>', '', '---', 'src: ./part.md', '---', ''].join('\r\n'),
      [part]: ['---', 'layout: default', '---', '', '<div class="frame-shell">', '  <h1>Imported</h1>', '  <p>Body</p>', '</div>', ''].join('\r\n'),
    }
    for (const [path, source] of Object.entries(files)) await writeFile(path, source)
    const apply = async change => syncDeckStructureChange(entry, deckRevision(await loadDeck(entry)), change)

    await apply(author(2, { shell: 'wrapper', frame }))
    const added = await readFile(part, 'utf8')
    assert.equal(added, files[part].replace('</p>\r\n</div>', () => `</p>\r\n${textbox(1)}\r\n</div>`))
    // The element is on the deck's second slide, and on the first of its own file.
    await apply({ ...removal(added, 1), slideNumber: 2 })
    assert.equal(await readFile(part, 'utf8'), files[part])

    const { hash } = inspectStructureSource(files[part], 1, [0, 1])
    const { deletionToken } = await apply({ action: 'delete', slideNumber: 2, path: [0, 1], tag: 'p', hash })
    assert.equal(await readFile(part, 'utf8'), files[part].replace('  <p>Body</p>\r\n', ''))
    await apply({ action: 'restore', slideNumber: 2, token: deletionToken })
    assert.equal(await readFile(part, 'utf8'), files[part])
    assert.equal(await readFile(entry, 'utf8'), files[entry])
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})
