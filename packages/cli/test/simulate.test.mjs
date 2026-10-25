import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { connectHost, createRelay } from '@syv/join'
import { simulate } from '../lib/simulate.mjs'

test('simulated phones join a room and answer the screen they are shown', async () => {
  const relay = createRelay({ hostTokens: ['t'], publicUrl: 'http://x' })
  const server = createServer()
  server.on('upgrade', (req, socket, head) => relay.handleUpgrade(req, socket, head))
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
  const url = `http://127.0.0.1:${server.address().port}`
  const answers = []
  let code
  const host = connectHost({ url, token: 't', locale: 'da', onEvent: (e) => {
    if (e.type === 'opened') code = e.code
    if (e.type === 'answer') answers.push(e)
  } })
  while (!code) await new Promise(r => setTimeout(r, 20))
  host.send({ type: 'screen', screen: { id: 'p.0', kind: 'choice', content: { text: 'Hvad?', images: [] }, options: ['A', 'B', 'C'] } })
  const stop = new AbortController()
  const running = simulate({ server: url, code, phones: 10, signal: stop.signal })
  const deadline = Date.now() + 6000
  while (answers.length < 10 && Date.now() < deadline) await new Promise(r => setTimeout(r, 50))
  stop.abort()
  await running
  host.close(); relay.close(); server.close()
  assert.equal(answers.length, 10)
  assert.equal(new Set(answers.map(a => a.pid)).size, 10)
  assert.ok(answers.every(a => [0, 1, 2].includes(a.value)))
})
