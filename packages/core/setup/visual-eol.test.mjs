import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { inspectDeckStructure, loadDeck, syncDeckStructureChange, syncDeckVisualChanges } from './visual-deck.ts'

// Line endings through the functions the dev server calls. Each edit runs on the deck written with
// LF and with the form under test; the form's file must hold the LF result with its own line
// breaks, byte for byte, and undoing the edit must give back the original bytes.

const lines = [
  '---', 'layout: default', 'title: One', '---', '',
  '<h1>One</h1>', '<p class="body">Body one</p>', '<Label text="Inside" />', '',
  '---', 'layout: default', '---', '', '<p>Two</p>',
]
const forms = {
  'LF': lines.join('\n') + '\n',
  'CR LF': lines.join('\r\n') + '\r\n',
  'CR LF, no final line break': lines.join('\r\n'),
}

const none = { x: 0, y: 0 }
const visual = (target, textBefore, textAfter) => entry => sync(entry, [{ slideNumber: 1, target, textBefore, textAfter, delta: none }])
  .then(() => visual(target, textAfter, textBefore))
const sync = async (entry, changes) => syncDeckVisualChanges(entry, (await loadDeck(entry)).revision, changes)
const structure = async (entry, change) => syncDeckStructureChange(entry, (await loadDeck(entry)).revision, change)
const receipt = async (entry, path) => (await inspectDeckStructure(entry, 1, path)).receipt
// Inserts take a fixed identity so that the LF and the CR LF deck get the same markup.
const identity = '12345678-1234-4234-8234-123456789abc'
/** Undoes an insert the way the editor does. Both inserts below add the slide's fourth element. */
const removal = async (entry) => {
  const found = await receipt(entry, [3])
  return structure(entry, { action: 'remove', slideNumber: 1, identity, path: found.path, tag: found.tag, hash: found.hash })
}

/** Each edit runs on a deck and returns its undo. */
const edits = {
  'a text edit': visual({ kind: 'html', path: [1], tag: 'p' }, 'Body one', 'Body 1'),
  'a frontmatter edit': visual({ kind: 'frontmatter', field: 'title' }, 'One', 'Uno'),
  'a prop edit': visual({ kind: 'prop', path: [2], tag: 'label', prop: 'text' }, 'Inside', 'Outside'),
  'adding a text box': async (entry) => {
    await structure(entry, { action: 'author', slideNumber: 1, identity, element: 'text', text: 'New', x: 50, y: 50, width: 30, height: 12 })
    return removal
  },
  'a copy': async (entry) => {
    await structure(entry, { action: 'insert', slideNumber: 1, identity, source: await receipt(entry, [1]), parentPath: [], index: 3 })
    return removal
  },
  'a delete': async (entry) => {
    const found = await receipt(entry, [1])
    const { deletionToken } = await structure(entry, { action: 'delete', slideNumber: 1, path: found.path, tag: found.tag, hash: found.hash })
    return entry => structure(entry, { action: 'restore', slideNumber: 1, token: deletionToken })
  },
}

async function inDeck(source, run) {
  const dir = await mkdtemp(join(tmpdir(), 'visual-eol-'))
  try {
    const entry = join(dir, 'slides.md')
    await writeFile(entry, source)
    return await run(entry)
  }
  finally { await rm(dir, { recursive: true, force: true }) }
}

/** The file after `edit`, and after its undo. */
const editAndUndo = (source, edit) => inDeck(source, async (entry) => {
  const undo = await edit(entry)
  const edited = await readFile(entry, 'utf8')
  await undo(entry)
  return { edited, undone: await readFile(entry, 'utf8') }
})

for (const [name, edit] of Object.entries(edits)) {
  for (const [form, source] of Object.entries(forms)) {
    test(`${name} keeps the line breaks of a file that is ${form}, and its undo the original bytes`, async () => {
      const lf = await editAndUndo(source.replace(/\r\n/g, '\n'), edit)
      const { edited, undone } = await editAndUndo(source, edit)
      assert.notEqual(lf.edited, source.replace(/\r\n/g, '\n'))
      assert.equal(edited, form === 'LF' ? lf.edited : lf.edited.replace(/\n/g, '\r\n'))
      assert.equal(undone, source)
    })
  }
}

test('the revision is of the bytes on disk, so a change to line breaks alone is refused', async () => {
  await inDeck(forms['CR LF'], async (entry) => {
    const { revision } = await loadDeck(entry)
    await writeFile(entry, forms.LF)
    await assert.rejects(syncDeckVisualChanges(entry, revision, [{ slideNumber: 1, target: { kind: 'html', path: [1], tag: 'p' }, textBefore: 'Body one', textAfter: 'Body 1', delta: none }]), { status: 409 })
    assert.equal(await readFile(entry, 'utf8'), forms.LF)
  })
})

test('an edit writes a file with both line breaks with the one it has more of', async () => {
  const mixed = lines.map((line, i) => line + (i === 2 ? '\n' : '\r\n')).join('')
  await inDeck(mixed, async (entry) => {
    await edits['a text edit'](entry)
    assert.equal(await readFile(entry, 'utf8'), forms['CR LF'].replace('Body one', 'Body 1'))
  })
})
