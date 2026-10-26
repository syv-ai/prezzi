import WebSocket from 'ws'

const WORDS = ['nysgerrig', 'tryghed', 'tid', 'data', 'regler', 'chatgpt', 'effektivitet', 'skepsis', 'muligheder', 'borgere', 'copilot', 'fremtid']
const QUESTIONS = [
  'Hvordan sikrer vi at data ikke forlader kommunen?', 'Hvad koster det?', 'Hvem har ansvaret, når den tager fejl?',
  'Kan vi bruge det på møder?', 'Hvordan kommer vi i gang?', 'Må vi bruge ChatGPT til borgersager?',
]
const pick = list => list[Math.floor(Math.random() * list.length)]
const delay = () => 500 + Math.random() * 4500

/**
 * Fake phones for rehearsing an audience slide: `phones` real connections to the
 * join server's room `code`, each answering every new screen at random after a
 * moment, the way a room of people would. Runs until `signal` aborts.
 *
 * @param {{ server: string, code: string, phones?: number, signal?: AbortSignal, log?: (line: string) => void }} options
 */
export async function simulate({ server, code, phones = 30, signal, log = () => {} }) {
  const base = server.replace(/\/+$/, '').replace(/^http/, 'ws')
  let connected = 0, answers = 0
  const report = () => log(`${connected} phones connected, ${answers} answers sent`)
  const timer = setInterval(report, 2000)

  const phone = () => new Promise((resolve) => {
    const ws = new WebSocket(`${base}/p/${code.toUpperCase()}`)
    const timers = new Set()
    const later = (fn, ms = delay()) => { const t = setTimeout(() => { timers.delete(t); fn() }, ms); timers.add(t) }
    const send = (screenId, value) => {
      if (ws.readyState !== ws.OPEN) return
      ws.send(JSON.stringify({ type: 'answer', screenId, value }))
      answers++
    }
    let offset = 0
    let joined = false
    const asks = Math.random() < 0.2
    // By id and kind: a quiz is shown as `wait` first, then as `quiz` under the same id.
    const answered = new Set()
    const considered = new Set()

    const onScreen = (screen) => {
      if (!screen || answered.has(`${screen.id}:${screen.kind}`)) return
      answered.add(`${screen.id}:${screen.kind}`)
      const options = screen.options ?? []
      switch (screen.kind) {
        case 'choice':
          return later(() => send(screen.id, screen.multi
            ? options.map((_, i) => i).filter(() => Math.random() < 0.5).concat(0).filter((v, i, a) => a.indexOf(v) === i).sort()
            : Math.floor(Math.random() * options.length)))
        case 'text': {
          // Different words: the host counts a word once per person.
          const count = 1 + Math.floor(Math.random() * Math.min(3, screen.maxEntries ?? 1))
          const words = [...WORDS].sort(() => Math.random() - 0.5).slice(0, count)
          words.forEach((word, i) => later(() => send(screen.id, word), delay() + i * 1500))
          return
        }
        case 'list':
          if (asks) later(() => send(screen.id, { add: pick(QUESTIONS) }))
          return
        case 'quiz': {
          const left = (screen.deadline ?? 0) - (Date.now() + offset)
          if (left > 300) later(() => send(screen.id, Math.floor(Math.random() * options.length)), Math.random() * Math.min(left - 200, 8000))
        }
      }
    }
    const onState = (screenId, state) => {
      // Each phone decides once per question whether it agrees.
      for (const item of state?.items ?? []) {
        if (considered.has(`${screenId}:${item.id}`)) continue
        considered.add(`${screenId}:${item.id}`)
        if (Math.random() > 0.35) continue
        later(() => send(screenId, { vote: item.id, on: true }))
      }
    }

    ws.on('open', () => ws.send(JSON.stringify({ type: 'hello' })))
    ws.on('message', (data) => {
      let message
      try { message = JSON.parse(data.toString()) } catch { return }
      if (message.type === 'welcome') { joined = true; connected++; resolve(); offset = message.now - Date.now(); onScreen(message.screen); if (message.state) onState(message.screen?.id, message.state) }
      if (message.type === 'screen') { offset = message.now - Date.now(); onScreen(message.screen) }
      if (message.type === 'state') onState(message.screenId, message.state)
      if (message.type === 'room-closed') ws.close()
    })
    ws.on('close', (closeCode) => {
      for (const t of timers) clearTimeout(t)
      if (joined) connected--
      joined = false
      if (closeCode === 4404) log(`Room ${code.toUpperCase()} not found`)
      resolve()
    })
    ws.on('error', () => resolve())
    signal?.addEventListener('abort', () => ws.close(), { once: true })
  })

  await Promise.all(Array.from({ length: phones }, phone))
  report()
  await new Promise(resolve => signal?.aborted ? resolve() : signal?.addEventListener('abort', resolve, { once: true }))
  clearInterval(timer)
}
