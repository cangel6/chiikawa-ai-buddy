import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { cards, openStore } from '../lib/store.mjs'
import { dialogueFor } from '../lib/dialogue.mjs'

const port = Number(process.env.BUDDY_CARD_PORT ?? 4177)
const host = '127.0.0.1'
const store = openStore()
const files = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/credits.csv', ['../assets/credits.csv', 'text/csv; charset=utf-8']],
])
const images = new Map()
const cardDialogue = new Map()
for (const card of cards) {
  const { asset, id } = card
  images.set(`/assets/${asset}`, [`../assets/${asset}`, 'image/png'])
  images.set(`/assets/small/${asset}`, [`../assets/small/${asset}`, 'image/png'])
  cardDialogue.set(id, dialogueFor(card))
}

function readState() {
  const state = store.read()
  return { ...state, speechLines: cardDialogue.get(state.picked) ?? [] }
}

function json(response, code, data) {
  response.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
  response.end(JSON.stringify(data))
}

async function readJson(request) {
  let size = 0
  const chunks = []
  for await (const chunk of request) {
    size += chunk.length
    if (size > 4096) return null
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    return null
  }
}

const server = createServer(async (request, response) => {
  response.setHeader('X-Content-Type-Options', 'nosniff')
  response.setHeader('Cache-Control', 'no-store')
  response.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'; object-src 'none'")
  const authority = `${host}:${server.address().port}`
  if (request.headers.host !== authority) return json(response, 403, { error: '주소를 확인해 주세요.' })
  const path = request.url
  try {
    if (request.method === 'GET') {
      if (path === '/api/cards') return json(response, 200, cards)
      if (path === '/api/state') return json(response, 200, readState())
      const image = images.get(path)
      const file = image ?? files.get(path)
      if (image) response.setHeader('Cache-Control', 'private, max-age=86400')
      if (!file) return json(response, 404, { error: '페이지를 찾을 수 없습니다.' })
      const contents = await readFile(new URL(file[0], import.meta.url))
      response.writeHead(200, { 'Content-Type': file[1] })
      return response.end(contents)
    }
    if (request.method === 'POST' && ['/api/draw', '/api/pick'].includes(path)) {
      if (request.headers['content-type'] !== 'application/json'
        || request.headers.origin !== `http://${authority}`) {
        return json(response, 403, { error: '버디 카드 패널에서 다시 시도해 주세요.' })
      }
      const body = await readJson(request)
      if (!body || typeof body !== 'object') return json(response, 400, { error: '요청을 확인해 주세요.' })
      if (path === '/api/draw') {
        const drawn = store.draw()
        if (!drawn) return json(response, 409, { error: '사용할 수 있는 뽑기 기회가 없습니다.' })
        return json(response, 200, { drawn, state: readState() })
      }
      if (typeof body.id !== 'string' || !store.pick(body.id)) {
        return json(response, 400, { error: '보유한 카드만 선택할 수 있습니다.' })
      }
      return json(response, 200, { state: readState() })
    }
    return json(response, 404, { error: '페이지를 찾을 수 없습니다.' })
  } catch (error) {
    console.error(error.message)
    return json(response, 500, { error: '버디 카드 기록을 불러오지 못했습니다.' })
  }
})

server.on('error', (error) => {
  console.error(`버디 카드: ${error.message}`)
  store.close()
  process.exitCode = 1
})
server.listen(port, host, () => console.log(`버디 카드: http://${host}:${server.address().port}/`))
