import { createReadStream, readFileSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { openStore } from '../lib/store.mjs'

function tokenCount(value) {
  return Number.isSafeInteger(value) && value >= 0 ? value : 0
}

async function readUsage(transcriptPath) {
  const responses = new Map()
  if (typeof transcriptPath !== 'string' || !transcriptPath) return responses
  const input = createReadStream(transcriptPath, { encoding: 'utf8' })
  const lines = createInterface({ input, crlfDelay: Infinity })
  try {
    for await (const line of lines) {
      let entry
      try {
        entry = JSON.parse(line)
      } catch {
        // The last line may still be in progress when Claude Code runs the hook.
        continue
      }
      const message = entry?.message
      if (entry?.type !== 'assistant' || typeof message?.id !== 'string' || !message.id || !message.usage) continue
      const usage = message.usage
      const total = tokenCount(usage.input_tokens) + tokenCount(usage.cache_creation_input_tokens)
        + tokenCount(usage.output_tokens)
      if (total > (responses.get(message.id) ?? 0)) responses.set(message.id, total)
    }
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  } finally {
    lines.close()
    input.destroy()
  }
  return responses
}

const event = JSON.parse(readFileSync(0, 'utf8'))
if (typeof event.session_id === 'string' && event.session_id) {
  const store = openStore()
  try {
    store.record({ hook_event_name: event.hook_event_name, session_id: `claude:${event.session_id}` })
    store.recordClaudeUsage(await readUsage(event.transcript_path))
  } finally {
    store.close()
  }
}
