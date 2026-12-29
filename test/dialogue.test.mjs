import assert from 'node:assert/strict'
import { test } from 'node:test'
import { dialogueFor } from '../plugins/chiikawa-buddy/lib/dialogue.mjs'
import { cards } from '../plugins/chiikawa-buddy/lib/store.mjs'

const linesFor = (asset) => dialogueFor(cards.find((card) => card.asset === asset))

test('costume variants use the same character dialogue', () => {
  assert.deepEqual(linesFor('004.png'), [
    '귀여워해!', '칭찬해!', '나 좀 봐! 귀엽지?', '더 귀여워해!', '한 번 더 칭찬해!',
  ])
  assert.ok(linesFor('005.png').some((line) => line.includes('캬~!')))
  assert.ok(linesFor('006.png').some((line) => line.endsWith('생각하는 거다.')))
  assert.deepEqual(linesFor('009.png'), linesFor('004.png'))
  const costume = cards.find((card) => card.who === '사탕 모몽가')
  assert.ok(costume)
  assert.deepEqual(dialogueFor(costume), linesFor('004.png'))
})

test('group cards use dialogue from their pictured characters', () => {
  assert.deepEqual(linesFor('069.png'), [...linesFor('001.png'), ...linesFor('002.png')])
  assert.deepEqual(linesFor('072.png'), [...linesFor('005.png'), ...linesFor('007.png')])
  assert.deepEqual(linesFor('073.png'), [...linesFor('001.png'), ...linesFor('002.png'), ...linesFor('003.png')])
})

test('cards without approved dialogue have no generic lines', () => {
  assert.deepEqual(linesFor('060.png'), []) // 파자마파티즈
  assert.deepEqual(linesFor('166.png'), []) // 아노코
  assert.deepEqual(linesFor('187.png'), []) // 고블린
  assert.deepEqual(dialogueFor(), [])
})
