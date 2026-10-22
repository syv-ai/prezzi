import { spawn } from 'node:child_process'
import { createReadStream, existsSync, statSync } from 'node:fs'
import http from 'node:http'
import net from 'node:net'
import path from 'node:path'

// The user keeps their own servers around 3011–3031; start ours above them.
const FIRST_PORT = 3040
const LOG_LINES = 200

function canConnect(port, host) {
  return new Promise((resolve) => {
    const socket = net.connect({ port, host })
    socket.once('connect', () => { socket.destroy(); resolve(true) })
    socket.once('error', () => resolve(false))
  })
}

function canListen(port) {
  return new Promise((resolve) => {
    const server = net.createServer()
    server.once('error', () => resolve(false))
    server.listen(port, () => server.close(() => resolve(true)))
  })
}

export async function findFreePort(taken = new Set(), from = FIRST_PORT) {
  for (let port = from; port < from + 500; port++) {
    if (taken.has(port))
      continue
    if (await canConnect(port, '127.0.0.1') || await canConnect(port, '::1'))
      continue
    if (await canListen(port))
      return port
  }
  throw new Error(`No free port between ${from} and ${from + 499}`)
}

export function openInBrowser(target) {
  const [command, args] = process.platform === 'darwin'
    ? ['open', [target]]
    : process.platform === 'win32'
      ? ['cmd', ['/c', 'start', '', target]]
      : ['xdg-open', [target]]
  spawn(command, args, { stdio: 'ignore', detached: true }).unref()
}

// Long-running children the CLI owns. They run in their own process group so
// Ctrl+C during an export does not take them down, and so stopping one also
// stops the processes it spawned. Quitting the CLI stops them all.
export class ServerRegistry {
  servers = new Map()

  get size() {
    return this.servers.size
  }

  get(key) {
    return this.servers.get(key)
  }

  ports() {
    return new Set([...this.servers.values()].map(server => server.port))
  }

  // Dev servers that exited on their own since the last call.
  takeExited() {
    const exited = [...this.servers.values()].filter(server => server.exited)
    for (const server of exited)
      this.servers.delete(server.key)
    return exited
  }

  async startSlidev({ key, label, cwd, slidevBin, onLog }) {
    const port = await findFreePort(this.ports())
    const child = spawn(process.execPath, [slidevBin, 'slides.md', '--port', String(port)], {
      cwd,
      detached: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: { ...process.env, FORCE_COLOR: '0' },
    })
    const server = {
      key,
      label,
      port,
      url: `http://localhost:${port}/`,
      log: [],
      exited: false,
      exitCode: null,
      stop: () => stopGroup(child),
      killNow: () => killGroup(child, 'SIGTERM'),
    }
    const record = (chunk) => {
      const lines = chunk.toString().split(/\r?\n/).filter(Boolean)
      lines.forEach(line => onLog?.(line))
      server.log.push(...lines)
      server.log.splice(0, server.log.length - LOG_LINES)
    }
    child.stdout.on('data', record)
    child.stderr.on('data', record)
    // Stops the readiness poll if Slidev dies first, so no timers outlive a failed start.
    const ready = new AbortController()
    const exit = new Promise(resolve => child.once('exit', (code, signal) => {
      server.exited = true
      server.exitCode = code ?? signal
      ready.abort()
      resolve()
    }))
    this.servers.set(key, server)

    try {
      await Promise.race([
        waitForHttp(server.url, ready.signal),
        exit.then(() => { throw new Error(`Slidev exited (${server.exitCode}) before it was ready`) }),
      ])
    }
    catch (error) {
      this.servers.delete(key)
      server.killNow()
      error.log = server.log
      throw error
    }
    return server
  }

  // Serves an archived deck's static build. Slidev builds are single-page
  // apps, so unknown paths fall back to index.html.
  async startStatic({ key, label, dir }) {
    const port = await findFreePort(this.ports())
    const httpServer = http.createServer((req, res) => {
      let urlPath
      try {
        urlPath = decodeURIComponent(new URL(req.url, 'http://x').pathname)
      }
      catch {
        // A malformed escape such as /%ZZ must not take down the CLI and its servers.
        res.writeHead(400).end('Bad request')
        return
      }
      let file = path.join(dir, path.normalize(urlPath))
      if (!file.startsWith(dir + path.sep) || !existsSync(file) || statSync(file).isDirectory())
        file = path.join(dir, 'index.html')
      res.setHeader('Content-Type', CONTENT_TYPES[path.extname(file)] ?? 'application/octet-stream')
      createReadStream(file).pipe(res)
    })
    await new Promise(resolve => httpServer.listen(port, 'localhost', resolve))
    const server = {
      key,
      label,
      port,
      url: `http://localhost:${port}/`,
      log: [`Serving ${dir}`],
      exited: false,
      stop: () => new Promise(resolve => httpServer.close(resolve)),
      killNow: () => httpServer.close(),
    }
    this.servers.set(key, server)
    return server
  }

  async stop(key) {
    const server = this.servers.get(key)
    this.servers.delete(key)
    await server?.stop()
  }

  async stopAll() {
    await Promise.all([...this.servers.keys()].map(key => this.stop(key)))
  }

  // Synchronous last resort for process exit paths.
  killAll() {
    for (const server of this.servers.values())
      server.killNow()
    this.servers.clear()
  }
}

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
}

function killGroup(child, signal) {
  try {
    process.kill(-child.pid, signal)
  }
  catch {}
}

function stopGroup(child) {
  if (child.exitCode !== null || child.signalCode !== null)
    return Promise.resolve()
  return new Promise((resolve) => {
    const force = setTimeout(() => killGroup(child, 'SIGKILL'), 5000)
    child.once('exit', () => { clearTimeout(force); resolve() })
    killGroup(child, 'SIGTERM')
  })
}

async function waitForHttp(url, signal, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline && !signal.aborted) {
    try {
      const response = await fetch(url, { signal })
      if (response.ok)
        return
    }
    catch {}
    await new Promise(resolve => setTimeout(resolve, 300))
  }
  if (signal.aborted)
    return
  throw new Error(`Nothing answered on ${url} within ${timeoutMs / 1000}s`)
}

let attached = 0

// True while a finite command owns the terminal; Ctrl+C then belongs to it.
export function isAttachedRunning() {
  return attached > 0
}

// Runs a finite command (export, build) attached to the terminal. Ctrl+C
// reaches the command; the CLI and its servers survive it.
export function runAttached(command, args, { cwd }) {
  return new Promise((resolve, reject) => {
    attached++
    const child = spawn(command, args, { cwd, stdio: 'inherit' })
    const done = () => { attached-- }
    child.once('error', (error) => { done(); reject(error) })
    child.once('exit', (code, signal) => { done(); resolve(code ?? signal) })
  })
}

// Runs a finite command with its output captured, for steps that only need
// their output shown when they fail (install, engine build).
export function runQuiet(command, args, { cwd }) {
  return new Promise((resolve, reject) => {
    attached++
    const child = spawn(command, args, { cwd, stdio: ['ignore', 'pipe', 'pipe'] })
    let output = ''
    child.stdout.on('data', chunk => { output += chunk })
    child.stderr.on('data', chunk => { output += chunk })
    const done = () => { attached-- }
    child.once('error', (error) => { done(); reject(error) })
    child.once('exit', (code, signal) => { done(); resolve({ code: code ?? signal, output }) })
  })
}

// Ctrl+C reaches an attached step too, which then ends by SIGINT. The CLI
// exits 130 for that (bin/prezzi.mjs reads exitCode), as --help says.
export class Interrupted extends Error {
  exitCode = 130
}

/** Throws unless an attached step `what` succeeded: Interrupted when it was stopped with Ctrl+C. */
export function checkExit(code, what) {
  if (code === 'SIGINT')
    throw new Interrupted(`${what} stopped`)
  if (code !== 0)
    throw new Error(`${what} failed (${code})`)
}
