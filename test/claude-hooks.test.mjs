import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { openStore } from '../plugins/chiikawa-buddy/lib/store.mjs'

const hook = fileURLToPath(new URL('../plugins/chiikawa-buddy/hooks/record-claude.mjs', import.meta.url))

function setup(t) {
  const directory = mkdtempSync(join(tmpdir(), 'chiikawa-claude-test-'))
  const transcriptPath = join(directory, 'transcript.jsonl')
  const store = openStore(directory)
  t.after(() => {
    store.close()
    rmSync(directory, { recursive: true, force: true })
  })

  function runHook(name) {
    const result = spawnSync(process.execPath, [hook], {
      env: { ...process.env, BUDDY_CARD_DATA_DIR: directory },
      input: JSON.stringify({ hook_event_name: name, session_id: 'test-session', transcript_path: transcriptPath }),
      encoding: 'utf8',
    })
    assert.equal(result.status, 0, result.stderr)
  }

  return { store, transcriptPath, runHook }
}

function assistant(id, outputTokens) {
  return JSON.stringify({
    type: 'assistant',
    message: {
      id,
      usage: { input_tokens: 10, cache_creation_input_tokens: 20, cache_read_input_tokens: 30, output_tokens: outputTokens },
    },
  }) + '\n'
}

test('Claude hooks track activity even before a transcript is written', (t) => {
  const { store, runHook } = setup(t)
  runHook('UserPromptSubmit')
  assert.equal(store.read().status, 'working')
  runHook('StopFailure')
  assert.equal(store.read().status, 'idle')
  assert.equal(store.read().tokens, 0)
})

test('Claude hooks add usage deltas once and share Codex progress', (t) => {
  const { store, transcriptPath, runHook } = setup(t)
  store.record({
    hook_event_name: 'PostModelRequest', status: 'completed', response_id: 'response-1',
    token_usage: { input_tokens: 10, cached_input_tokens: 4, output_tokens: 5 },
  })

  runHook('UserPromptSubmit')
  writeFileSync(transcriptPath, assistant('response-1', 5) + assistant('response-1', 2) + '{"type":\n')
  runHook('Stop')
  assert.equal(store.read().status, 'idle')
  assert.equal(store.read().tokens, 46)

  appendFileSync(transcriptPath, assistant('response-1', 8) + assistant('response-2', 2))
  runHook('SessionEnd')
  runHook('SessionEnd')
  assert.equal(store.read().tokens, 81)
})
