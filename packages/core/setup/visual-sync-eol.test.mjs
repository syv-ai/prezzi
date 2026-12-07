import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { applyVisualChanges } from './visual-sync.ts'
import { syncDeckVisualChanges, deckRevision, loadDeck } from './visual-deck.ts'

// Text, frontmatter and prop edits on files with CR LF line breaks. The parser hands out a slide's
// text with LF only, so every expectation is exact file bytes, built line by line, each with its
// own break. (A checkout may convert this file's line breaks; no fixture depends on them.)

const slides = [
  ['---', 'theme: syv', 'layout: default', 'title: One', '---', '',
    '<div class="frame-shell">', '  <h1 class="title">One</h1>', '  <p class="body">Body one</p>', '</div>', ''],
  ['---', 'layout: default', 'title: Two', '---', '',
    '<div class="frame-shell">', ...Array.from({ length: 40 }, (_, i) => `  <p class="filler">Filler ${i}</p>`),
    '  <p class="next">Next</p>',
    '  <p class="wrapped">first half', '  second half</p>',
    '  <Label text="Inside" />',
    '  <p class="tail">Tail</p>', '</div>', ''],
  ['---', 'layout: default', '---', '', '<p class="last">Last</p>'],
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
  assert.equal(found.length, 1, `line ${text}`)
  return found[0]
}
const withText = (rows, from, to) => rows.map(row => row.text === from ? { ...row, text: to } : row)
const none = { x: 0, y: 0 }
const html = (slideNumber, path, tag, textBefore, textAfter, delta = none) =>
  ({ slideNumber, target: { kind: 'html', path, tag }, textBefore, textAfter, delta })
const front = (slideNumber, field, textBefore, textAfter, delta = none) =>
  ({ slideNumber, target: { kind: 'frontmatter', field }, textBefore, textAfter, delta })
const prop = (textBefore, textAfter) =>
  ({ slideNumber: 2, target: { kind: 'prop', path: [0, 42], tag: 'label', prop: 'text' }, textBefore, textAfter, delta: none })

/** Edits that rewrite one line each: the file must be the same rows with that line's text replaced. */
const oneLine = {
  'text of an element': [html(1, [0, 1], 'p', 'Body one', 'Body 1'), '  <p class="body">Body one</p>', '  <p class="body">Body 1</p>'],
  'text far down a slide': [html(2, [0, 40], 'p', 'Next', 'Edited'), '  <p class="next">Next</p>', '  <p class="next">Edited</p>'],
  'text of the first element with a move': [html(1, [0, 0], 'h1', 'One', 'Uno', { x: 12, y: -5 }), null, null],
  'a frontmatter text': [front(2, 'title', 'Two', 'Deux'), 'title: Two', 'title: Deux'],
  'the text of a component prop': [prop('Inside', 'Outside'), '  <Label text="Inside" />', '  <Label text="Outside" />'],
}

for (const [formName, eol] of Object.entries(forms)) {
  const rows = rowsOf(eol)
  for (const [name, [change, from, to]] of Object.entries(oneLine)) {
    test(`${name} keeps every line break of a file that is ${formName}`, () => {
      const result = applyVisualChanges(render(rows), [change])
      assert.notEqual(result, render(rows))
      if (from) assert.equal(result, render(withText(rows, from, to)))
      else {
        // A move rewrites the style of the element's own line only.
        const index = rowAt(rows, '  <h1 class="title">One</h1>')
        const got = result.split('\n'), was = render(rows).split('\n')
        assert.equal(got.length, was.length)
        got.forEach((line, i) => i === index ? assert.match(line, /Uno/) : assert.equal(line, was[i]))
        assert.equal(got[index].endsWith('\r'), was[index].endsWith('\r'))
      }
    })
  }
}

test('a text edit leaves a LF file as it was before, byte for byte', () => {
  const rows = rowsOf(forms.LF)
  assert.equal(applyVisualChanges(render(rows), [html(1, [0, 1], 'p', 'Body one', 'Body 1')]),
    render(withText(rows, '  <p class="body">Body one</p>', '  <p class="body">Body 1</p>')))
})

/** Slide 2 of the 'one slide LF, the others CR LF' file: its lines are LF, the rest of the file is untouched. */
function assertOnlyTheSlideChanged(before, after, lf) {
  const was = before.split('\n'), got = after.split('\n')
  const first = was.findIndex(line => line.includes('title: Two')) - 1
  const lastOld = was.findIndex(line => line.includes('class="tail"'))
  const tail = was.length - lastOld
  assert.deepEqual(got.slice(0, first), was.slice(0, first))
  assert.deepEqual(got.slice(got.length - tail), was.slice(lastOld))
  assert.ok(!got.slice(first, got.length - tail).some(line => line.endsWith('\r')), 'a CR in a slide that ends its lines with LF')
  assert.equal(after.replace(/\r\n/g, '\n'), lf)
}

test('an edit that joins a wrapped text onto fewer lines keeps the line breaks it does not touch', () => {
  const change = html(2, [0, 41], 'p', 'first half second half', 'one line')
  const lf = applyVisualChanges(render(rowsOf(forms.LF)), [change])
  assert.match(lf, /<p class="wrapped">one line<\/p>\n/)
  for (const name of ['CR LF', 'CR LF, no final line break']) {
    const result = applyVisualChanges(render(rowsOf(forms[name])), [change])
    assert.equal(result.replace(/\r\n/g, '\n'), name === 'CR LF' ? lf : lf.replace(/\n$/, ''))
    assert.ok(!/(^|[^\r])\n/.test(result), 'a bare LF in a CR LF file')
  }
  const name = 'one slide LF, the others CR LF'
  assertOnlyTheSlideChanged(render(rowsOf(forms[name])), applyVisualChanges(render(rowsOf(forms[name])), [change]), lf)
})

test('moving a frontmatter field adds its position lines with the line breaks of the slide', () => {
  const change = front(2, 'title', 'Two', 'Two', { x: 12, y: 4 })
  const lf = applyVisualChanges(render(rowsOf(forms.LF)), [change])
  assert.match(lf, /visualPos:\n/)
  assert.equal(applyVisualChanges(render(rowsOf(forms['CR LF'])), [change]), lf.replace(/\n/g, '\r\n'))
  const name = 'one slide LF, the others CR LF'
  assertOnlyTheSlideChanged(render(rowsOf(forms[name])), applyVisualChanges(render(rowsOf(forms[name])), [change]), lf)
})

test('two edits in different slides of one CR LF file both keep its line breaks', () => {
  const rows = rowsOf(forms['CR LF'])
  const result = applyVisualChanges(render(rows), [html(1, [0, 1], 'p', 'Body one', 'Body 1'), html(2, [0, 40], 'p', 'Next', 'Edited')])
  assert.equal(result, render(withText(withText(rows, '  <p class="body">Body one</p>', '  <p class="body">Body 1</p>'),
    '  <p class="next">Next</p>', '  <p class="next">Edited</p>')))
})

test('the dev server edits a CR LF deck and its imported file and writes CR LF back', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'visual-sync-eol-'))
  try {
    const entry = join(dir, 'slides.md'), part = join(dir, 'part.md')
    const files = {
      [entry]: ['---', 'layout: default', '---', '', '<p>Entry</p>', '', '---', 'src: ./part.md', '---', ''].join('\r\n'),
      [part]: ['---', 'layout: default', '---', '', '<div class="frame-shell">', '  <h1>Imported</h1>', '  <p>Body</p>', '</div>', ''].join('\r\n'),
    }
    for (const [path, source] of Object.entries(files)) await writeFile(path, source)
    const deck = await loadDeck(entry)
    await syncDeckVisualChanges(entry, deckRevision(deck), [
      html(1, [0], 'p', 'Entry', 'Entered'),
      html(2, [0, 0], 'h1', 'Imported', 'Brought in'),
    ])
    assert.equal(await readFile(entry, 'utf8'), files[entry].replace('Entry', 'Entered'))
    assert.equal(await readFile(part, 'utf8'), files[part].replace('Imported', 'Brought in'))
  }
  finally { await rm(dir, { recursive: true, force: true }) }
})

for (const [formName, eol] of Object.entries(forms)) {
  test(`joining a wrapped text onto one line keeps each other line's break in a file that is ${formName}`, () => {
    const rows = rowsOf(eol)
    const at = rowAt(rows, '  <p class="wrapped">first half')
    const result = applyVisualChanges(render(rows), [html(2, [0, 41], 'p', 'first half second half', 'one line')])
    // The two lines become one, which ends the way the first of them did.
    assert.equal(result, render([...rows.slice(0, at), { text: '  <p class="wrapped">one line</p>', eol: rows[at].eol }, ...rows.slice(at + 2)]))
  })
}

test('lines the edit leaves alone keep their break even when lines before them are removed', () => {
  // visualRotate goes away and the title changes; the lines between keep their own breaks.
  const source = '---\nlayout: default\nvisualRotate:\n  title: 10\r\nfoo: bar\r\ntitle: Two\n---\n<p>x</p>\n'
  const result = applyVisualChanges(source, [{ slideNumber: 1, target: { kind: 'frontmatter', field: 'title' }, textBefore: 'Two', textAfter: 'Deux', delta: none, rotation: { before: 10, after: 0 } }])
  assert.equal(result, '---\nlayout: default\nfoo: bar\r\ntitle: Deux\n---\n<p>x</p>\n')
})

test('a file that ends in a bare CR after its last line is still edited', () => {
  const source = '---\nlayout: default\n---\n\n<p>Last</p>\r'
  assert.equal(applyVisualChanges(source, [html(1, [0], 'p', 'Last', 'X')]), '---\nlayout: default\n---\n\n<p>X</p>\r')
})

test('edits far apart in a very long CR LF slide keep every line break', () => {
  const body = Array.from({ length: 1500 }, (_, i) => `<p class="filler">Filler ${i}</p>`)
  const lf = ['---', 'layout: default', '---', '<h1>Top</h1>', '<div>', ...body, '</div>', '<h2>Bottom</h2>', ''].join('\n')
  const changes = [html(1, [0], 'h1', 'Top', 'Up'), html(1, [2], 'h2', 'Bottom', 'Down')]
  const expected = applyVisualChanges(lf, changes)
  assert.match(expected, /<h1>Up<\/h1>/)
  assert.equal(applyVisualChanges(lf.replace(/\n/g, '\r\n'), changes), expected.replace(/\n/g, '\r\n'))
})

for (const [formName, eol] of Object.entries(forms)) {
  const rows = rowsOf(eol)
  const at = rowAt(rows, 'title: Two')
  const position = ['visualPos:', '  title:', '    x: 12', '    y: 4']
  test(`lines added to a frontmatter take the break of the line before them in a file that is ${formName}`, () => {
    const result = applyVisualChanges(render(rows), [front(2, 'title', 'Two', 'Two', { x: 12, y: 4 })])
    assert.equal(result, render([...rows.slice(0, at + 1), ...position.map(text => ({ text, eol: rows[at].eol })), ...rows.slice(at + 1)]))
  })
  test(`lines added beyond the one a frontmatter edit replaces take its break in a file that is ${formName}`, () => {
    const result = applyVisualChanges(render(rows), [front(2, 'title', 'Two', 'Deux', { x: 12, y: 4 })])
    assert.equal(result, render([...rows.slice(0, at), ...['title: Deux', ...position].map(text => ({ text, eol: rows[at].eol })), ...rows.slice(at + 1)]))
  })
}
