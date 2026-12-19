import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { test } from 'node:test'
import { chromium } from 'playwright-chromium'

const root = resolve(new URL('../../..', import.meta.url).pathname)
const theme = join(root, 'node_modules/@slidev/theme-default')
const cli = join(root, 'packages/slidev/bin/slidev.mjs')
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))
const hash = source => createHash('sha256').update(Buffer.from(source)).digest('hex')
const deck = (text, extra = '') => `---\r\ntheme: ${theme}\r\nlayout: default\r\n---\r\n<h1>Installation proof</h1>\r\n<p class="proof">${text}</p>\r\n${extra}\r\n`
const reporter = `export function createRenderSourceReporter() {
  const reports = window.renderReports = []
  return {
    pending(renderGeneration) { reports.push({ kind: 'pending', renderGeneration }) },
    installed(value) { reports.push({ kind: 'installed', ...value, text: document.querySelector('.proof')?.textContent }) },
    failed(renderGeneration) { reports.push({ kind: 'failed', renderGeneration }) },
    dispose() { reports.push({ kind: 'disposed' }) }
  }
}`

async function freePort() {
  const server = createServer()
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const { port } = server.address()
  await new Promise(resolve => server.close(resolve))
  return port
}

async function fixture(bridge, run, { defaultWakeLock = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'prezzi-render-source-'))
  const slides = join(dir, 'slides.md')
  const asset = join(dir, 'reporter.mjs')
  const port = await freePort()
  const url = `http://localhost:${port}`
  await writeFile(asset, reporter)
  const initial = deck('Æble 🌍 e\u0301')
  await writeFile(slides, initial)
  await mkdir(join(dir, 'components'))
  const env = {
    PATH: process.env.PATH,
    HOME: join(dir, 'home'),
    XDG_CONFIG_HOME: join(dir, 'config'),
    ...(process.env.TMPDIR ? { TMPDIR: process.env.TMPDIR } : {}),
    NO_COLOR: '1',
  }
  await mkdir(env.HOME)
  if (bridge) env.HOLI_RENDER_BRIDGE_SCRIPT = asset
  const child = spawn(process.execPath, [cli, slides, `--port=${port}`, '--log=error'], {
    cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'], detached: true,
  })
  let log = ''
  child.stdout.on('data', chunk => log += chunk)
  child.stderr.on('data', chunk => log += chunk)
  let browser
  try {
    const until = Date.now() + 60_000
    while (true) {
      if (child.exitCode !== null) throw new Error(`Slidev exited ${child.exitCode}`)
      try { if ((await fetch(url)).ok) break } catch {}
      if (Date.now() > until) throw new Error('Slidev startup timed out')
      await sleep(200)
    }
    browser = await chromium.launch({ headless: true, env })
    const context = await browser.newContext()
    if (!defaultWakeLock)
      await context.addInitScript(() => localStorage.setItem('slidev-wake-lock', 'false'))
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', error => { errors.push(error.message); log += `\nBrowser error: ${error.message}` })
    page.on('console', message => { if (message.type() !== 'debug') log += `\nBrowser ${message.type()}: ${message.text()}` })
    await run({ page, context, slides, dir, url, initial, errors })
  } catch (error) {
    console.error(`Slidev/browser log:\n${log}`)
    throw error
  } finally {
    await browser?.close()
    if (child.exitCode === null) {
      const exited = once(child, 'exit')
      try { process.kill(-child.pid, 'SIGTERM') } catch {}
      await exited
    }
    await rm(dir, { recursive: true, force: true })
  }
}

async function installed(page, source) {
  try {
    await page.waitForFunction(fingerprint => window.renderReports?.some(report =>
      report.kind === 'installed' && report.fingerprint === fingerprint), hash(source), { timeout: 30_000 })
  } catch (error) {
    console.error('Browser state:', await page.evaluate(() => ({ reports: window.renderReports, text: document.body.innerText })))
    throw error
  }
  return page.evaluate(fingerprint => window.renderReports.find(report =>
    report.kind === 'installed' && report.fingerprint === fingerprint), hash(source))
}

async function noInstallation(page, source) {
  await page.waitForTimeout(800)
  assert.equal(await page.evaluate(fingerprint => window.renderReports.some(report =>
    report.kind === 'installed' && report.fingerprint === fingerprint), hash(source)), false)
}

async function pendingAfter(page, generation) {
  await page.waitForFunction(previous => window.renderReports?.some(report =>
    report.kind === 'pending' && report.renderGeneration > previous), generation)
}

async function latestGeneration(page) {
  return page.evaluate(() => Math.max(...window.renderReports.map(report => report.renderGeneration ?? 0)))
}

test('production producer proves exact entry installation, not an HMR response or held output', { timeout: 120_000 }, async () => {
  await fixture(true, async ({ page, slides, url, initial, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    const first = await installed(page, initial)
    assert.equal(first.text, 'Æble 🌍 e\u0301')
    assert.deepEqual(errors, [])

    const commentOnly = initial + '<!-- comments-only entry edit -->\r\n'
    await writeFile(slides, commentOnly)
    const commentProof = await installed(page, commentOnly)
    assert.equal(commentProof.text, first.text)
    assert.ok(commentProof.renderGeneration > first.renderGeneration)

    let release
    const held = new Promise(resolve => { release = resolve })
    let intercepted
    const arrived = new Promise(resolve => { intercepted = resolve })
    let delay = true
    await page.route(/__slidev_1\.md\?.*\bt=/, async route => {
      const response = await route.fetch()
      if (delay) {
        delay = false
        intercepted()
        await held
      }
      await route.fulfill({ response })
    })
    const delayed = deck('Delayed old compilation')
    const newer = deck('Newest committed compilation')
    const before = await latestGeneration(page)
    try {
      await writeFile(slides, delayed)
      await Promise.race([arrived, sleep(15_000).then(() => { throw new Error('HMR module was not intercepted') })])
      await pendingAfter(page, before)
      await noInstallation(page, delayed)
      assert.equal(await page.locator('.proof').first().textContent(), first.text)
      const previous = await latestGeneration(page)
      await writeFile(slides, newer)
      await pendingAfter(page, previous)
      await noInstallation(page, newer)
    } finally { release() }
    await installed(page, newer)
    await page.unroute(/__slidev_1\.md\?.*\bt=/)
    await noInstallation(page, delayed)

    const box = page.locator('.proof').first()
    await box.dblclick()
    await page.waitForFunction(() => document.querySelector('.proof')?.isContentEditable)
    const heldSource = newer + '<!-- held while typing -->\r\n'
    const previous = await latestGeneration(page)
    await writeFile(slides, heldSource)
    await pendingAfter(page, previous)
    await noInstallation(page, heldSource)
    await page.locator('h1').first().click()
    await installed(page, heldSource)

    const reports = await page.evaluate(() => window.renderReports)
    const newestProof = reports.find(report => report.kind === 'installed' && report.fingerprint === hash(newer))
    assert.equal(newestProof.text, 'Newest committed compilation')
    assert.ok(reports.filter(report => report.kind === 'pending').every((report, index, list) =>
      index === 0 || report.renderGeneration > list[index - 1].renderGeneration))
    assert.deepEqual(errors, [])

    const beforeSkip = await latestGeneration(page)
    const save = await page.request.post(`${url}/__slidev/slides/1.json`, {
      data: { content: '<h1>Installation proof</h1>\n<p class="proof">Explicitly skipped HMR</p>', skipHmr: true },
    })
    assert.equal(save.status(), 200)
    const skippedSource = await readFile(slides, 'utf8')
    await pendingAfter(page, beforeSkip)
    // One save can reach the watcher as two change events; the second must be skipped too.
    await writeFile(slides, skippedSource)
    await noInstallation(page, skippedSource)
    assert.equal(await page.locator('.proof').first().textContent(), 'Newest committed compilation')
    await page.reload({ waitUntil: 'domcontentloaded' })
    const skippedProof = await installed(page, skippedSource)
    assert.equal(skippedProof.text, 'Explicitly skipped HMR')
    assert.deepEqual(errors, [])
  })
})

test('an installed HMR snapshot is proved when its delayed source event arrives', { timeout: 90_000 }, async () => {
  await fixture(true, async ({ page, slides, url, initial, errors }) => {
    await page.addInitScript(() => {
      const NativeEventSource = window.EventSource
      const delayed = []
      window.holdSourceEvents = false
      window.releaseSourceEvents = () => {
        window.holdSourceEvents = false
        for (const deliver of delayed.splice(0)) deliver()
      }
      window.EventSource = class extends NativeEventSource {
        set onmessage(handler) {
          super.onmessage = event => {
            if (window.holdSourceEvents) delayed.push(() => handler.call(this, event))
            else handler.call(this, event)
          }
        }
      }
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    const first = await installed(page, initial)
    let navigations = 0
    page.on('framenavigated', frame => { if (frame === page.mainFrame()) navigations++ })
    const updated = deck('HMR installed before its source event')
    await page.evaluate(() => { window.holdSourceEvents = true })
    try {
      await writeFile(slides, updated)
      await page.waitForFunction(() => document.querySelector('.proof')?.textContent === 'HMR installed before its source event')
      await noInstallation(page, updated)
      assert.equal(await latestGeneration(page), first.renderGeneration)
    } finally {
      await page.evaluate(() => window.releaseSourceEvents())
    }
    await pendingAfter(page, first.renderGeneration)
    const proof = await installed(page, updated)
    assert.equal(proof.text, 'HMR installed before its source event')
    assert.ok(proof.renderGeneration > first.renderGeneration)
    assert.equal(navigations, 0)
    assert.deepEqual(errors, [])
  })
})

test('pending imports, compilation errors and runtime errors cannot prove installation', { timeout: 120_000 }, async () => {
  await fixture(true, async ({ page, slides, dir, url, initial }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await installed(page, initial)
    await writeFile(join(dir, 'components', 'Slow.vue'), '<template><p class="slow">Async subtree committed</p></template>')
    let release
    const blocked = new Promise(resolve => { release = resolve })
    let arrived
    const requested = new Promise(resolve => { arrived = resolve })
    await page.route('**/components/Slow.vue*', async route => {
      const response = await route.fetch()
      arrived()
      await blocked
      await route.fulfill({ response })
    })
    const asyncSource = deck('Waiting for subtree', `<script setup>\nimport { defineAsyncComponent } from 'vue'\nconst Slow = defineAsyncComponent(() => import('./components/Slow.vue'))\n</script>\n<Slow />`)
      + '\r\n---\r\nlayout: default\r\n---\r\n<p class="inactive">Inactive slide already settled</p>\r\n'
    try {
      await writeFile(slides, asyncSource)
      await Promise.race([requested, sleep(15_000).then(() => { throw new Error('Async subtree was not requested') })])
      await noInstallation(page, asyncSource)
    } finally { release() }
    await installed(page, asyncSource)
    assert.equal(await page.locator('.slow').first().textContent(), 'Async subtree committed')
    await page.unroute('**/components/Slow.vue*')

    const compilationError = deck('Cannot compile', '<script setup>const broken = (</script>')
    const previous = await latestGeneration(page)
    await writeFile(slides, compilationError)
    await pendingAfter(page, previous)
    await page.waitForFunction(() => window.renderReports.some(report => report.kind === 'failed'))
    await noInstallation(page, compilationError)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await noInstallation(page, compilationError)

    const recovered = deck('Recovered after compilation failure')
    await writeFile(slides, recovered)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await installed(page, recovered)
    await writeFile(join(dir, 'components', 'Boom.vue'), '<script setup>throw new Error("Runtime subtree regression")</script><template><p>Never installed</p></template>')
    const runtimeError = deck('Broken subtree', '<script setup>import Boom from "./components/Boom.vue"</script>\n<Boom />')
    await writeFile(slides, runtimeError)
    await page.waitForFunction(() => window.renderReports.some(report => report.kind === 'failed'))
    await noInstallation(page, runtimeError)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await noInstallation(page, runtimeError)

    const importFailure = deck('Slide module import rejected')
    await page.route(/__slidev_1\.md(?:\?|$)/, route => route.abort('failed'))
    await writeFile(slides, importFailure)
    await page.reload({ waitUntil: 'domcontentloaded' })
    await noInstallation(page, importFailure)
    assert.equal(await page.locator('.proof').count(), 0)
  })
})

test('default wake lock denied by iframe policy does not poison installation or mask runtime failures', { timeout: 90_000 }, async () => {
  await fixture(true, async ({ page, slides, url, initial, errors }) => {
    await page.route(`${url}/policy-host`, route => route.fulfill({
      contentType: 'text/html',
      headers: { 'Permissions-Policy': 'screen-wake-lock=()' },
      body: `<iframe sandbox="allow-scripts allow-same-origin" src="${url}" style="width:100vw;height:100vh"></iframe>`,
    }))
    await page.goto(`${url}/policy-host`, { waitUntil: 'domcontentloaded' })
    const frame = page.frames().find(frame => frame.parentFrame())
    await frame.locator('.proof').first().waitFor()
    const denial = await frame.evaluate(async () => {
      try {
        await navigator.wakeLock.request('screen')
        return null
      } catch (error) {
        return error.name
      }
    })
    assert.equal(denial, 'NotAllowedError')
    const first = await installed(frame, initial)
    assert.equal(first.text, 'Æble 🌍 e\u0301')
    assert.deepEqual(errors, [])

    const updated = deck('Policy-denied iframe hot update')
    await writeFile(slides, updated)
    const proof = await installed(frame, updated)
    assert.equal(proof.text, 'Policy-denied iframe hot update')
    assert.deepEqual(errors, [])

    await frame.evaluate(() => { setTimeout(() => { Promise.reject(new Error('Unhandled iframe runtime regression')) }, 0) })
    await frame.waitForFunction(generation => window.renderReports.some(report =>
      report.kind === 'failed' && report.renderGeneration === generation), proof.renderGeneration)
    assert.ok(errors.some(message => message.includes('Unhandled iframe runtime regression')))
  }, { defaultWakeLock: true })
})

test('standalone Prezzi runs and hot updates without a Holi asset', { timeout: 90_000 }, async () => {
  await fixture(false, async ({ page, slides, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.locator('.proof').first().waitFor()
    const updated = deck('Standalone hot update')
    await writeFile(slides, updated)
    await page.waitForFunction(() => document.querySelector('.proof')?.textContent === 'Standalone hot update')
    assert.equal(await page.evaluate(() => window.renderReports), undefined)
    assert.deepEqual(errors, [])
  })
})
