const byId = (name) => document.getElementById(name)
const number = new Intl.NumberFormat('ko-KR')
const labels = { idle: '쉬는 중', working: '작업 중', done: '작업 완료' }
const bookshopName = '후루혼야'
const bookshopAliases = ['카니', '고서점']
const ownedTab = byId('owned-tab')
const lockedTab = byId('locked-tab')
const characterTabs = byId('character-tabs')
const characterPanel = byId('character-panel')
const search = byId('search')
const drawButton = byId('draw')
const testRevealButton = byId('test-reveal')
const reward = byId('reward')
const rewardActions = byId('reward-actions')
const equipButton = byId('equip')
const connection = byId('connection')
let cards = []
let byCardId = new Map()
let mainCharacters = new Set()
let state
let activeTab = 'owned'
let activeCharacter = ''
let drawn
let acting = false
let revealTimer
let revision = 0
let renderedCollection = ''
let disconnected = false

async function api(path, body) {
  const options = body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }
  const response = await fetch(`/api/${path}`, options)
  const data = await response.json()
  if (!response.ok) throw new Error(data.error)
  return data
}

function notice(message = '') {
  connection.textContent = message
  connection.hidden = !message
}

function characterOf(card) {
  const name = card.who.split(' ').at(-1)
  return bookshopAliases.includes(name) ? bookshopName : name
}

function characterTabOf(card) {
  const character = characterOf(card)
  return mainCharacters.has(character) ? character : '기타'
}

function buildCharacterTabs() {
  mainCharacters = new Set(cards.filter(card => card.theme === '기본').map(characterOf))
  mainCharacters.add(bookshopName)
  const characters = ['', ...mainCharacters, '기타']
  characterTabs.replaceChildren(...characters.map((character, index) => {
    const tab = document.createElement('button')
    tab.type = 'button'
    tab.id = `character-tab-${index}`
    tab.value = character
    tab.textContent = character || '전체'
    tab.setAttribute('role', 'tab')
    tab.setAttribute('aria-controls', characterPanel.id)
    tab.setAttribute('aria-selected', String(index === 0))
    tab.tabIndex = index === 0 ? 0 : -1
    if (index === 0) characterPanel.setAttribute('aria-labelledby', tab.id)
    tab.addEventListener('click', () => selectCharacter(tab))
    return tab
  }))
}

function selectCharacter(tab) {
  const previous = characterTabs.querySelector('[aria-selected="true"]')
  previous.setAttribute('aria-selected', 'false')
  previous.tabIndex = -1
  tab.setAttribute('aria-selected', 'true')
  tab.tabIndex = 0
  activeCharacter = tab.value
  characterPanel.setAttribute('aria-labelledby', tab.id)
  tab.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  renderGrid()
}

function renderGrid() {
  if (!state) return
  const query = search.value.trim().normalize('NFC').toLocaleLowerCase('ko-KR')
  const key = JSON.stringify([activeTab, activeCharacter, query, state.owned, state.picked])
  if (key === renderedCollection) return
  renderedCollection = key
  const owned = new Set(state.owned)
  const visible = cards.filter(card => {
    const inTab = owned.has(card.id) === (activeTab === 'owned')
    const character = characterOf(card)
    const matchesCharacter = !activeCharacter || characterTabOf(card) === activeCharacter
    const aliases = character === bookshopName ? bookshopAliases.join(' ') : ''
    const keywords = `${card.name} ${card.theme} ${card.who} ${character} ${aliases}`
    return inTab && matchesCharacter && keywords.toLocaleLowerCase('ko-KR').includes(query)
  })
  byId('empty').hidden = Boolean(visible.length)
  byId('cards').replaceChildren(...visible.map(card => {
    const isOwned = owned.has(card.id)
    const hideImage = !isOwned && card.rank >= 3
    const hideName = !isOwned && card.rank >= 4
    let image
    if (hideImage) {
      image = document.createElement('span')
      image.className = 'card-unknown-image'
      image.textContent = '?'
      image.setAttribute('aria-label', '미보유 카드')
    } else {
      image = new Image()
      image.src = `/assets/small/${card.asset}`
      image.alt = ''
      image.loading = 'lazy'
    }
    const name = document.createElement('span')
    name.className = 'card-name'
    name.textContent = hideName ? '????' : card.name
    const rarity = document.createElement('span')
    rarity.className = 'rarity'
    rarity.textContent = card.everyday ? '★ 일상' : '★'.repeat(card.rank)
    if (state.picked === card.id) {
      const selected = document.createElement('span')
      selected.className = 'muted'
      selected.textContent = '현재 버디'
      name.append(document.createElement('br'), selected)
    }
    const element = document.createElement(activeTab === 'owned' ? 'button' : 'article')
    element.className = 'card'
    if (activeTab === 'owned') {
      element.type = 'button'
      element.setAttribute('aria-pressed', String(state.picked === card.id))
      element.addEventListener('click', () => pick(card.id))
    } else {
      element.classList.add('locked')
      element.setAttribute('aria-disabled', 'true')
    }
    element.append(image, rarity, name)
    return element
  }))
}

function render(next) {
  state = next
  const card = byCardId.get(state.picked)
  const image = byId('buddy-image')
  const source = `/assets/${card.asset}`
  if (image.getAttribute('src') !== source) image.src = source
  byId('buddy-name').textContent = card.name
  byId('buddy-theme').textContent = card.theme
  const rarity = byId('rarity')
  rarity.textContent = card.everyday ? '★ 일상' : '★'.repeat(card.rank)
  rarity.setAttribute('aria-label', card.everyday ? '1성 일상' : `${card.rank}성`)
  byId('activity').textContent = labels[state.status]
  byId('activity').dataset.state = state.status
  byId('illustration').dataset.state = state.status
  byId('level').textContent = number.format(state.level)
  byId('tokens').textContent = `${number.format(state.tokens)} 토큰`
  byId('progress').value = state.progress
  byId('remaining').textContent = `다음 레벨까지 ${number.format(state.remaining)} 토큰`
  byId('collection-count').textContent = `${state.owned.length} / ${cards.length}`
  drawButton.textContent = state.draws > 0 ? `카드 뽑기 (${state.draws}회)` : '뽑기 기회 없음'
  drawButton.disabled = acting || !state.draws
  testRevealButton.disabled = acting || cards.length === 0
  renderGrid()
}

function openReward(card, preview = false) {
  drawn = card
  clearTimeout(revealTimer)
  reward.classList.remove('opening', 'revealed')
  reward.classList.toggle('preview', preview)
  byId('reward-image').src = `/assets/${drawn.asset}`
  byId('reward-image').alt = drawn.name
  byId('reward-title').textContent = drawn.name
  byId('reward-rarity').textContent = drawn.everyday ? '★ 일상' : '★'.repeat(drawn.rank)
  byId('reward-kicker').textContent = preview ? '연출 미리보기' : '상자를 열고 있어요…'
  byId('reward-title').hidden = true
  byId('reward-rarity').hidden = true
  rewardActions.hidden = true
  equipButton.hidden = preview
  reward.showModal()
  void reward.offsetWidth
  reward.classList.add('opening')
  revealTimer = setTimeout(() => {
    if (!reward.open) return
    reward.classList.remove('opening')
    reward.classList.add('revealed')
    byId('reward-kicker').textContent = preview ? '연출 미리보기' : '새로 모은 카드'
    byId('reward-title').hidden = false
    byId('reward-rarity').hidden = false
    rewardActions.hidden = false
  }, 1800)
}

function switchTab(tab) {
  activeTab = tab
  ownedTab.setAttribute('aria-pressed', String(tab === 'owned'))
  lockedTab.setAttribute('aria-pressed', String(tab === 'locked'))
  renderGrid()
}

async function mutate(event, body, showReward = false) {
  if (acting) return
  acting = true
  revision++
  drawButton.disabled = true
  testRevealButton.disabled = true
  equipButton.disabled = true
  notice()
  byId('reward-error').hidden = true
  try {
    const result = await api(event, body)
    render(result.state)
    if (showReward) {
      openReward(byCardId.get(result.drawn))
    } else if (reward.open) {
      reward.close()
      search.value = ''
      switchTab('owned')
      if (activeCharacter) {
        const tab = [...characterTabs.children].find(button => button.value === characterTabOf(drawn))
        selectCharacter(tab)
      }
    }
  } catch (error) {
    if (reward.open) {
      const feedback = byId('reward-error')
      feedback.textContent = error.message
      feedback.hidden = false
    } else {
      notice(error.message)
    }
  } finally {
    acting = false
    equipButton.disabled = false
    if (state) drawButton.disabled = !state.draws
    testRevealButton.disabled = !state || cards.length === 0
  }
}

const pick = (id) => mutate('pick', { id })
ownedTab.addEventListener('click', () => switchTab('owned'))
lockedTab.addEventListener('click', () => switchTab('locked'))
characterTabs.addEventListener('keydown', (event) => {
  const tabs = [...characterTabs.children]
  const index = tabs.indexOf(event.target)
  if (index === -1) return
  const indices = {
    ArrowLeft: (index - 1 + tabs.length) % tabs.length,
    ArrowRight: (index + 1) % tabs.length,
    Home: 0,
    End: tabs.length - 1,
  }
  const next = tabs[indices[event.key]]
  if (!next) return
  event.preventDefault()
  selectCharacter(next)
  next.focus({ preventScroll: true })
})
search.addEventListener('input', renderGrid)
drawButton.addEventListener('click', () => mutate('draw', {}, true))
testRevealButton.addEventListener('click', () => {
  if (acting || !cards.length || reward.open) return
  openReward(cards[Math.floor(Math.random() * cards.length)], true)
})
equipButton.addEventListener('click', () => pick(drawn.id))
byId('close-reward').addEventListener('click', () => reward.close())
reward.addEventListener('close', () => {
  clearTimeout(revealTimer)
  reward.classList.remove('opening', 'revealed')
})

async function refresh() {
  const startedAt = revision
  try {
    if (cards.length === 0) {
      cards = await api('cards')
      byCardId = new Map(cards.map(card => [card.id, card]))
      buildCharacterTabs()
    }
    if (!acting) {
      const next = await api('state')
      if (!acting && revision === startedAt) {
        render(next)
        if (disconnected) notice()
        disconnected = false
      }
    }
  } catch {
    disconnected = true
    notice('버디 카드와 연결이 끊겼습니다. 다시 연결하는 중입니다.')
  } finally {
    setTimeout(refresh, 2000)
  }
}
refresh()
