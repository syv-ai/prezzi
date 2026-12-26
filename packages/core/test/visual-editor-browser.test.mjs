import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile, copyFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createServer } from 'node:net'
import { chromium } from 'playwright-chromium'

const root = resolve(new URL('../../..', import.meta.url).pathname)
// Slidev's plain default theme, by path: the editor must work without any prezzi example theme.
const themeDefault = join(root, 'node_modules/@slidev/theme-default')
const cli = join(root, 'packages/slidev/bin/slidev.mjs')
const source = (extra = '') => `---\ntheme: ${themeDefault}\nlayout: default\n---\n<div class="frame-shell"><h1>Editor regression</h1><p class="review-box">before</p><p class="nbsp-box">10\u00a0kg</p>${extra}</div>\n`
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function freePort() {
  const server = createServer()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))
  return port
}

async function waitForServer(url, child) {
  const until = Date.now() + 60_000
  while (Date.now() < until) {
    if (child.exitCode !== null) throw new Error(`Slidev exited: ${child.exitCode}`)
    try { if ((await fetch(url)).ok) return } catch { /* startup */ }
    await sleep(300)
  }
  throw new Error('Slidev did not start')
}

test('fullscreen locks the editor and restores its previous lock state', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-fullscreen-'))
  const slides = join(dir, 'slides.md')
  const port = await freePort()
  const url = `http://localhost:${port}`
  await writeFile(slides, `${source()}\n---\n# Second slide\n`)
  const child = spawn(process.execPath, [cli, slides, `--port=${port}`, '--log=error'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let serverLog = ''
  child.stdout.on('data', chunk => serverLog += chunk)
  child.stderr.on('data', chunk => serverLog += chunk)
  let browser
  try {
    await waitForServer(url, child)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage()
    await page.addInitScript(() => localStorage.setItem('slidev-show-editor', 'true'))
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.mouse.move(640, 719)
    const lock = page.locator('.prezzi-editor-lock-toggle')
    await lock.waitFor({ state: 'attached' })
    const fullscreenButton = page.getByRole('button', { name: 'Enter fullscreen' })
    const more = page.getByRole('button', { name: 'More', exact: true })
    const sourceEditor = page.getByRole('button', { name: 'Show editor', exact: true })
    const tooltip = page.getByRole('tooltip')
    await fullscreenButton.hover()
    assert.equal(await tooltip.isVisible(), true)
    assert.equal(await tooltip.textContent(), 'Enter fullscreen')
    await page.keyboard.press('Tab')
    await more.focus()
    assert.equal(await tooltip.textContent(), 'More')
    assert.equal(await page.getByRole('button', { name: 'Open view' }).count(), 0)
    const secondary = [sourceEditor, lock, page.getByRole('status', { name: 'Saved' }),
      page.getByRole('button', { name: 'Undo' }), page.getByRole('button', { name: 'Redo' })]
    for (const control of secondary) assert.equal(await control.isVisible(), false)
    await more.click()
    assert.equal(await tooltip.isVisible(), false)
    await lock.hover()
    assert.equal(await tooltip.textContent(), 'Lock editing')
    for (const control of secondary) await control.waitFor()
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    await page.getByRole('button', { name: /drawing toolbar/i }).waitFor()
    await more.click()
    const leaveFullscreen = async () => {
      await page.evaluate(() => document.exitFullscreen())
      await page.waitForFunction(() => !document.fullscreenElement)
    }

    await fullscreenButton.click()
    await page.waitForFunction(() => !!document.fullscreenElement)
    await lock.and(page.locator('[aria-pressed="true"]')).waitFor({ state: 'attached' })
    assert.equal(await lock.getAttribute('aria-pressed'), 'true')
    const lockedText = page.locator('.review-box')
    await lockedText.dblclick()
    assert.equal(await lockedText.evaluate(el => el.isContentEditable), false)
    await page.keyboard.press('ArrowRight')
    await page.locator('.slidev-page-2').waitFor({ state: 'visible' })
    const dock = page.locator('.slidev-nav-dock')
    assert.equal(await dock.isVisible(), false)
    await page.mouse.move(640, 719)
    assert.equal(await dock.isVisible(), false)
    await leaveFullscreen()
    await page.waitForFunction(() => document.querySelector('.prezzi-editor-lock-toggle')?.getAttribute('aria-pressed') === 'false')
    assert.equal(await lock.getAttribute('aria-pressed'), 'false')

    await more.click()
    await lock.click()
    await more.click()
    assert.equal(await lock.getAttribute('aria-pressed'), 'true')
    await page.getByRole('button', { name: 'Enter fullscreen' }).click()
    await page.waitForFunction(() => !!document.fullscreenElement)
    await leaveFullscreen()
    await page.waitForFunction(() => document.querySelector('.prezzi-editor-lock-toggle')?.getAttribute('aria-pressed') === 'true')
    assert.equal(await lock.getAttribute('aria-pressed'), 'true')
  } catch (error) {
    if (serverLog) error.message += `\nSlidev log:\n${serverLog}`
    throw error
  } finally {
    await browser?.close()
    child.kill('SIGTERM')
    await rm(dir, { recursive: true, force: true })
  }
})

test('browser editor saves, recovers, and reopens whitespace-rich text', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-visual-editor-'))
  const slides = join(dir, 'slides.md')
  const port = await freePort()
  const url = `http://localhost:${port}`
  await writeFile(slides, source())
  const child = spawn(process.execPath, [cli, slides, `--port=${port}`, '--log=error'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let serverLog = ''
  child.stdout.on('data', chunk => serverLog += chunk)
  child.stderr.on('data', chunk => serverLog += chunk)
  let browser
  try {
    await waitForServer(url, child)
    browser = await chromium.launch({ headless: true })
    const videoPath = process.env.VISUAL_BROWSER_VIDEO
    const context = await browser.newContext(videoPath ? { recordVideo: { dir: dirname(videoPath) } } : {})
    const page = await context.newPage()
    const syncs = []
    page.on('response', async response => {
      if (response.url().includes('/__pi_visual_edit/sync')) syncs.push(response.status())
    })
    await page.goto(url, { waitUntil: 'networkidle' })
    await page.getByRole('button', { name: 'Add element' }).click()
    await page.getByRole('menuitem', { name: 'New slide' }).click()
    await page.waitForURL(/\/2(?:\?|$)/)
    await page.locator('.slidev-page-2 .slidev-layout.default').waitFor({ state: 'visible' })
    await page.getByRole('button', { name: 'More', exact: true }).click()
    await page.getByRole('button', { name: 'Undo' }).click()
    await page.waitForURL(url + '/1')
    assert.equal(await readFile(slides, 'utf8'), source())
    await page.getByRole('button', { name: 'Redo' }).click()
    await page.waitForURL(url + '/2')
    await page.locator('.slidev-page-2 .slidev-layout.default').waitFor({ state: 'visible' })
    await page.getByRole('button', { name: 'Add element' }).click()
    await page.getByRole('menuitem', { name: 'Text box' }).click()
    await page.waitForFunction(() => document.querySelector('.slidev-page-2 [data-visual-inserted="text"]'))
    const inserted = page.locator('.slidev-page-2 [data-visual-inserted="text"]')
    await inserted.dblclick()
    await page.waitForFunction(() => document.querySelector('.slidev-page-2 [data-visual-inserted="text"]')?.isContentEditable)
    await Promise.all([
      page.waitForResponse(response => response.url().endsWith('/__pi_visual_edit/sync') && response.ok()),
      inserted.fill('Added on the new slide'),
    ])
    assert.match(await readFile(slides, 'utf8'), /Added on the new slide/)
    await page.goto(url + '/1', { waitUntil: 'networkidle' })
    const box = page.locator('.review-box')
    const canonicalText = () => box.evaluate(node => {
      const read = current => [...current.childNodes].map(child => child instanceof HTMLElement
        && child.matches('[data-visual-space]') ? ' ' : child.textContent ?? '').join('')
      return read(node)
    })
    const select = async () => {
      await box.dblclick()
      await page.waitForFunction(() => document.querySelector('.review-box')?.isContentEditable)
    }
    const saved = async () => {
      await page.waitForTimeout(1200)
      assert.ok(syncs.at(-1) === 200, `latest save failed: ${syncs}`)
    }

    await select()
    // Hold the first actual server response while later typing proceeds.
    let delayFirst = true
    await page.route('**/__pi_visual_edit/sync', async route => {
      if (delayFirst) { delayFirst = false; await sleep(900) }
      await route.continue()
    })
    await box.fill('Rapid  draft  ')
    await sleep(850)
    for (let i = 0; i < 8; i++) { await box.fill(`Rapid  ${i}`); await sleep(45) }
    await box.fill('Rapid  final  ')
    await saved()
    await page.unroute('**/__pi_visual_edit/sync')
    assert.match(await readFile(slides, 'utf8'), /Rapid(?:<span data-visual-space>&nbsp;<\/span>){2}final/)

    await page.reload({ waitUntil: 'networkidle' })
    assert.equal(await canonicalText(), 'Rapid  final  ')
    await select()
    assert.equal(await box.evaluate(node => node.isContentEditable), true)
    await page.locator('.nbsp-box').click()
    await box.dblclick()
    await page.waitForFunction(() => document.querySelector('.review-box')?.isContentEditable)
    assert.equal(await box.evaluate(node => node.isContentEditable), true)

    // Format only the word; the unformatted boundary space must remain editable.
    await box.fill('before ')
    await saved()
    await box.evaluate(node => {
      const range = document.createRange()
      range.setStart(node.firstChild, 0)
      range.setEnd(node.firstChild, 6)
      const selection = getSelection()
      selection.removeAllRanges(); selection.addRange(range)
    })
    await page.keyboard.press('Control+b')
    await saved()
    await page.keyboard.press('ArrowRight')
    await page.keyboard.type('!')
    await saved()
    assert.equal(await canonicalText(), 'before! ')
    assert.ok(syncs.every(status => status === 200), `sync statuses: ${syncs}`)

    // Failed sync then discard must restore a writable, source-backed element.
    await page.unroute('**/__pi_visual_edit/sync')
    let failOnce = true
    await page.route('**/__pi_visual_edit/sync', async route => {
      if (failOnce) {
        failOnce = false
        await route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"injected"}' })
      } else await route.continue()
    })
    await box.fill('failed draft')
    await page.getByRole('button', { name: 'Discard' }).waitFor()
    await page.getByRole('button', { name: 'Discard' }).click()
    await page.unroute('**/__pi_visual_edit/sync')
    await select()
    await box.fill('Recovered  text')
    await saved()
    assert.equal(await canonicalText(), 'Recovered  text')

    // An authored NBSP remains a NBSP after initial render and a saved edit elsewhere.
    assert.equal(await page.locator('.nbsp-box').evaluate(node => node.textContent), '10\u00a0kg')
    await box.fill('Recovered  text!')
    await saved()
    await page.reload({ waitUntil: 'networkidle' })
    await select()
    assert.equal(await box.evaluate(node => node.isContentEditable), true)
    assert.equal(await page.locator('.nbsp-box').evaluate(node => node.textContent), '10\u00a0kg')

    const recording = videoPath ? page.video() : null
    if (recording) await page.close()
    const recordedVideo = recording ? await recording.path() : null
    await context.close()
    if (recordedVideo) await copyFile(recordedVideo, videoPath)
  } catch (error) {
    if (serverLog) error.message += `\nSlidev log:\n${serverLog}`
    throw error
  } finally {
    await browser?.close()
    child.kill('SIGTERM')
    await rm(dir, { recursive: true, force: true })
  }
})

test('overview appends a slide at the end while an earlier slide is selected', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-slide-append-'))
  const slides = join(dir, 'slides.md')
  const port = await freePort()
  const url = `http://localhost:${port}`
  const deck = `---\ntheme: ${themeDefault}\n---\n# First\n\n---\n# Last\n`
  await writeFile(slides, deck)
  const child = spawn(process.execPath, [cli, slides, `--port=${port}`, '--log=error'], {
    cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  })
  let browser
  try {
    await waitForServer(url, child)
    browser = await chromium.launch({ headless: true })
    const page = await browser.newPage()
    await page.goto(`${url}/1`, { waitUntil: 'networkidle' })
    await page.keyboard.press('o')
    const append = page.getByRole('button', { name: 'Add slide at end' })
    await append.waitFor({ state: 'visible' })
    await append.press('Enter')
    await append.waitFor({ state: 'hidden' })
    await page.waitForURL(/\/3(?:\?|$)/)
    await page.locator('.slidev-page-3 .slidev-layout.default').waitFor({ state: 'visible' })
    const persisted = await readFile(slides, 'utf8')
    assert.match(persisted, /# First[\s\S]*# Last[\s\S]*layout: default/)
  } finally {
    await browser?.close()
    child.kill('SIGTERM')
    await rm(dir, { recursive: true, force: true })
  }
})
