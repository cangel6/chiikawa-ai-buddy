export const tiers = [
  { name: '★', weight: 60, color: '#8b93a7' },
  { name: '★★', weight: 25, color: '#4a90d9' },
  { name: '★★★', weight: 12, color: '#a070dc' },
  { name: '★★★★', weight: 3, color: '#d08c10' },
]

// Theme names survive reordering. Unlisted additions start as common.
const additions = new Map                       ([
  ['시그니처 친구들', 0],
  ['시그니처 쿠리만쥬', 0],
  ['자동차', 1],
  ['춤', 1],
  ['시그니처 파자마', 2],
  ['작은 친구', 2],
  ['인어의 섬', 2],
  ['세이렌의 노래', 3],
  ['느긋한 오후', 0],
  ['기분 좋은 날', 0],
  ['가벼운 발걸음', 0],
  ['반짝반짝', 1],
  ['하트 선물', 1],
  ['나들이', 1],
  ['신나는 춤', 1],
  ['단짝의 하루', 2],
  ['세 친구', 2],
  ['특별한 만남', 3],
  ['봄소풍', 1],
  ['응원단', 0],
  ['훌라 파티', 1],
  ['섬의 잔치', 2],
  ['달콤한 꿈', 1],
  ['아침 청소', 0],
  ['무지개 우비', 1],
  ['작은 가을', 2],
  ['가을 소풍', 2],
  ['폭신한 침낭', 1],
  ['반짝이는 리본', 3],
  ['별빛 마법', 3],
  ['별 찾기', 2],
  ['중화요리점', 2],
  ['동네 빵집', 0],
  ['수족관', 1],
  ['여름 축제', 1],
  ['범퍼카', 1],
  ['놀이공원', 1],
  ['노래자랑', 1],
  ['간식 시간', 0],
  ['책 읽는 밤', 0],
  ['겨울 카페', 1],
  ['시그니처 일상', 0],
  ['시그니처 공부', 1],
  ['시그니처 여행', 2],
  ['시그니처 디저트', 2],
  ['시그니처 동화', 3],
  ['시그니처 아노코', 2],
  ['아노코의 선물', 3],
  ['숲속 친구들', 3],
  ['타누키다몽', 3],
  ['트리', 3],
  ['문어', 2],
  ['오징어', 2],
  ['감옥', 1],
  ['시그니처 숲속', 2],
  ['검은 땡땡이 리본', 2],
  ['DALLOYAU 마카롱', 3],
  ['EDIYA', 2],
  ['오리온', 2],
  ['데어리퀸', 3],
  ['코카콜라', 1],
  ['돌이 된', 0],
  ['아리나민', 2],
])

// Keep the original theme and character as the collection key.
const everyday = new Set([
  ["음악페스티벌","치이카와"],
  ["음악페스티벌","하치와레"],
  ["음악페스티벌","쿠리만쥬"],
  ["음악페스티벌","랏코"],
  ["음악페스티벌","시사"],
  ["시그니처 쿠리만쥬","한 잔 쿠리만쥬"],
  ["시그니처 쿠리만쥬","간식 쿠리만쥬"],
  ["춤","우사기"],
  ["나들이","곤충 채집 랏코"],
  ["나들이","포셰트 치이카와"],
  ["신나는 춤","카메라 단짝"],
  ["단짝의 하루","인형 놀이 단짝"],
  ["단짝의 하루","작은 친구 치이카와"],
  ["세 친구","배달 삼총사"],
  ["응원단","치이카와"],
  ["응원단","하치와레"],
  ["응원단","우사기"],
  ["달콤한 꿈","모몽가"],
  ["달콤한 꿈","카니"],
  ["아침 청소","치이카와"],
  ["아침 청소","하치와레"],
  ["아침 청소","우사기"],
  ["무지개 우비","모몽가"],
  ["별빛 마법","치이카와"],
  ["별빛 마법","모몽가"],
  ["별 찾기","치이카와"],
  ["별 찾기","하치와레"],
  ["노래자랑","치이카와"],
  ["노래자랑","하치와레"],
  ["노래자랑","우사기"],
  ["간식 시간","밥그릇 하치와레"],
  ["간식 시간","떡 하치와레"],
  ["간식 시간","모몽가"],
  ["간식 시간","카니"],
  ["간식 시간","랏코"],
  ["책 읽는 밤","모몽가"],
  ["책 읽는 밤","카니"],
  ["책 읽는 밤","시사"],
  ["시그니처 일상","동전지갑 치이카와"],
  ["시그니처 일상","사진작가 하치와레"],
  ["시그니처 일상","쇼핑 치이카와"],
  ["시그니처 일상","낮잠 치이카와"],
  ["시그니처 일상","우체통 우사기"],
  ["시그니처 공부","열공 시사"],
  ["시그니처 여행","구름 모몽가"],
  ["시그니처 여행","선물 모몽가"],
  ["시그니처 여행","꽃다발 모몽가"],
  ["아노코의 선물","아노코"],
  ["숲속 친구들","단짝"],
].map(pair => JSON.stringify(pair)))
export const isEveryday = (theme       , who       ) => everyday.has(JSON.stringify([theme,who]))

export function rank(theme        , who = '') {
  if (isEveryday(theme, who)) return 0
  if (theme === '인어의 섬' && who === '시마지로') return 3
  const added = additions.get(theme)
  if (added !== undefined) return added
  if (['공룡', '새해'].includes(theme)) return 3
  if (['할로윈', '크리스마스', '이상한나라의앨리스'].includes(theme)) return 2
  if (['서커스', '에도거리', '가게놀이', '해변'].includes(theme)) return 1
  return 0
}

// 카니 was called 고서점 before. Saved collections, and sessions still on an older version, know the card by that name.
export const idOf = (s        ) => JSON.stringify([s.theme, s.who === '카니' ? '고서점' : s.who])

// Everyone starts with one card, 치이카와: the first of the basic ones. The others are drawn like any card.
export const starterOf = (list                   ) => list.find(s => s.theme === '기본' && s.scenes.includes('idle'))

export function advance(list                   , level        , saved             , rng = Math.random)             {
  const available = list.filter(s => s.scenes.includes('idle'))
  const owned = new Set(saved?.owned)
  const starter = starterOf(list)
  // On first run, grandfather the previous folder-based unlocks.
  for (const s of available) {
    if (s === starter || (!saved && !additions.has(s.theme) && s.group < level)) owned.add(idOf(s))
  }
  let latest = saved?.latest
  let paid = saved?.level ?? level
  const pools = tiers.map((_, i) => available.filter(s => !owned.has(idOf(s)) && rank(s.theme, s.who) === i))
  while (paid < level) {
    const active = tiers.flatMap((t, i) => {
      const pool = pools[i]
      return pool?.length ? [{ pool, weight: t.weight }] : []
    })
    if (!active.length) break
    let ticket = rng() * active.reduce((sum, t) => sum + t.weight, 0)
    const tier = active.find(t => (ticket -= t.weight) < 0)
    if (!tier) break
    const card = tier.pool[Math.floor(rng() * tier.pool.length)]
    if (!card) break
    latest = idOf(card)
    owned.add(latest)
    tier.pool.splice(0, tier.pool.length, ...tier.pool.filter(s => idOf(s) !== latest))
    paid++
  }
  return { level: paid, owned: [...owned], ...(latest ? { latest } : {}) }
}
