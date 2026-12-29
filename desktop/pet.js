const server = new URLSearchParams(location.search).get('server')
const image = document.getElementById('pet')
const statusDot = document.getElementById('status-dot')
let downPoint
let moved = false
let picked
let speechLines = []
let working = false
let previousLine
let speechTimer

async function refresh() {
  try {
    const [cardsResponse, stateResponse] = await Promise.all([
      fetch(`${server}api/cards`),
      fetch(`${server}api/state`),
    ])
    const [cards, state] = await Promise.all([cardsResponse.json(), stateResponse.json()])
    const card = cards.find((item) => item.id === state.picked)
    if (card && picked !== card.id) {
      picked = card.id
      window.buddy.hideBubble()
      image.src = `${server}assets/small/${card.asset}`
      image.title = `${card.name} · 클릭하여 도감 열기`
    }
    speechLines = state.speechLines ?? []
    const nextWorking = state.status === 'working'
    if (working !== nextWorking) {
      working = nextWorking
      image.classList.toggle('working', working)
      statusDot.classList.toggle('working', working)
      statusDot.setAttribute('aria-label', working ? '작업 중' : '대기 중')
      if (working) {
        sayLine()
        scheduleSpeech()
      } else {
        clearTimeout(speechTimer)
        window.buddy.hideBubble()
      }
    }
  } catch {}
}

function sayLine() {
  if (!speechLines.length) return
  const choices = speechLines.filter((line) => line !== previousLine)
  previousLine = choices[Math.floor(Math.random() * choices.length)] ?? speechLines[0]
  window.buddy.showBubble(previousLine)
}

function scheduleSpeech() {
  clearTimeout(speechTimer)
  if (!working) return
  speechTimer = setTimeout(() => {
    if (!working) return
    sayLine()
    scheduleSpeech()
  }, 3000 + Math.random() * 3000)
}

window.buddy.onSayLine(sayLine)

document.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return
  event.target.setPointerCapture?.(event.pointerId)
  downPoint = { x: event.screenX, y: event.screenY }
  moved = false
  window.buddy.dragStart(downPoint)
})
document.addEventListener('pointermove', (event) => {
  if (!downPoint) return
  if (Math.abs(event.screenX - downPoint.x) + Math.abs(event.screenY - downPoint.y) >= 4) moved = true
  if (moved) window.buddy.dragMove({ x: event.screenX, y: event.screenY })
})
document.addEventListener('pointerup', () => {
  if (!downPoint) return
  window.buddy.dragEnd()
  if (!moved) window.buddy.openCollection()
  downPoint = null
})
refresh()
setInterval(refresh, 2000)
