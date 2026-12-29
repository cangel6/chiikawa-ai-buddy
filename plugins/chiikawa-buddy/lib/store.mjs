import { existsSync, mkdirSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { catalog } from './catalog.mjs'
import { advance, idOf, isEveryday, rank, starterOf } from './draw.mjs'

const nameOf = (directory) => directory.replace(/^\d+[\s._-]*/, '')
const sets = catalog.map(([directory, asset, , role]) => {
  const [themeDirectory, characterDirectory] = directory.split('/')
  const theme = nameOf(themeDirectory)
  const who = nameOf(characterDirectory)
  return { theme, who, asset, role, scenes: ['idle'] }
})

export const cards = sets.map((card) => {
  const label = card.role ?? (/^(기본|시그니처)/.test(card.theme) ? '' : card.theme)
  return {
    id: idOf(card),
    name: label ? `${label} ${card.who}` : card.who,
    theme: card.theme,
    who: card.who,
    asset: card.asset,
    rank: rank(card.theme, card.who) + 1,
    everyday: isEveryday(card.theme, card.who),
  }
})

const starter = idOf(starterOf(sets))

function defaultDataDirectory() {
  const home = homedir()
  const appData = process.platform === 'win32'
    ? process.env.LOCALAPPDATA || join(home, 'AppData', 'Local')
    : process.platform === 'darwin'
      ? join(home, 'Library', 'Application Support')
      : process.env.XDG_DATA_HOME || join(home, '.local', 'share')
  const directory = join(appData, 'chiikawa-buddy')
  const database = join(directory, 'progress.sqlite')
  const legacyDirectory = join(home, '.codex', 'buddy-card')
  const legacyDatabase = join(legacyDirectory, 'progress.sqlite')

  if (!existsSync(database) && existsSync(legacyDatabase)) {
    mkdirSync(directory, { recursive: true, mode: 0o700 })
    let source
    try {
      source = new DatabaseSync(legacyDatabase)
      source.exec('PRAGMA busy_timeout = 5000')
      const destination = database.replaceAll("'", "''")
      source.exec(`VACUUM INTO '${destination}'`)
    } catch (error) {
      console.error(`chiikawa-buddy: 기존 진행 기록 이전을 미뤘습니다: ${error.message}`)
      return legacyDirectory
    } finally {
      source?.close()
    }
  }
  return directory
}

export function levelOf(tokens) {
  const quick = tokens < 400_000
  const step = quick ? 100_000 : 10_000_000
  const into = quick ? tokens : tokens - 400_000
  return {
    level: Math.floor(into / step) + (quick ? 1 : 5),
    progress: (into % step) / step,
    remaining: step - (into % step),
  }
}

const events = new Map([
  ['UserPromptSubmit', 'working'],
  ['Stop', 'idle'],
  ['StopFailure', 'idle'],
  ['Interrupt', 'idle'],
  ['SessionEnd', 'idle'],
])

function tokenCredit(usage) {
  const count = (value) => Number.isSafeInteger(value) && value >= 0 ? value : 0
  return Math.max(0, count(usage?.input_tokens) - count(usage?.cached_input_tokens))
    + count(usage?.output_tokens)
}

export function openStore(directory = process.env.BUDDY_CARD_DATA_DIR || defaultDataDirectory()) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(directory, 'progress.sqlite'))
  db.exec(`
    PRAGMA busy_timeout = 2500;
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS progress (
      singleton INTEGER PRIMARY KEY CHECK (singleton = 1),
      tokens INTEGER NOT NULL DEFAULT 0,
      spent INTEGER NOT NULL DEFAULT 0,
      picked TEXT NOT NULL,
      owned TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity (
      session TEXT PRIMARY KEY,
      status TEXT NOT NULL,
      recorded INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS credited_responses (id TEXT PRIMARY KEY);
    CREATE TABLE IF NOT EXISTS claude_usage (
      id TEXT PRIMARY KEY,
      tokens INTEGER NOT NULL
    );
  `)
  db.prepare('INSERT OR IGNORE INTO progress (singleton, picked, owned) VALUES (1, ?, ?)')
    .run(starter, JSON.stringify([starter]))

  function read() {
    const now = Date.now()
    const row = db.prepare('SELECT tokens, spent, picked, owned FROM progress WHERE singleton = 1').get()
    const owned = JSON.parse(row.owned)
    const { level, progress, remaining } = levelOf(row.tokens)
    const active = db.prepare(`
      SELECT 1 AS active FROM activity
      WHERE status = 'working' AND recorded > ?
      ORDER BY recorded DESC LIMIT 1
    `).get(now - 30 * 60_000)
    return {
      tokens: row.tokens,
      level,
      progress,
      remaining,
      owned,
      picked: row.picked,
      draws: owned.length === cards.length ? 0 : Math.max(0, level - row.spent),
      status: active ? 'working' : 'idle',
    }
  }

  function draw() {
    db.exec('BEGIN IMMEDIATE')
    try {
      const state = read()
      let drawn = null
      if (state.draws > 0) {
        const next = advance(sets, 1, { level: 0, owned: state.owned })
        if (next.latest) {
          drawn = next.latest
          db.prepare('UPDATE progress SET owned = ?, spent = spent + 1 WHERE singleton = 1')
            .run(JSON.stringify(next.owned))
        }
      }
      db.exec('COMMIT')
      return drawn
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  function pick(id) {
    const change = db.prepare(`
      UPDATE progress SET picked = ? WHERE singleton = 1
      AND EXISTS (SELECT 1 FROM json_each(progress.owned) WHERE value = ?)
    `).run(id, id)
    return change.changes === 1
  }

  function record(event) {
    if (event.hook_event_name === 'PostModelRequest') {
      if (event.status === 'completed' && event.token_usage) {
        const tokens = tokenCredit(event.token_usage)
        if (!tokens) return
        const id = event.response_id || (event.request_id && JSON.stringify([event.request_id, event.attempt_number]))
        db.exec('BEGIN IMMEDIATE')
        try {
          const isNew = !id || db.prepare('INSERT OR IGNORE INTO credited_responses (id) VALUES (?)').run(id).changes
          if (isNew) db.prepare('UPDATE progress SET tokens = tokens + ? WHERE singleton = 1').run(tokens)
          db.exec('COMMIT')
        } catch (error) {
          db.exec('ROLLBACK')
          throw error
        }
      }
      return
    }
    const status = events.get(event.hook_event_name)
    if (!status || typeof event.session_id !== 'string' || !event.session_id) return
    const now = Date.now()
    db.prepare('DELETE FROM activity WHERE recorded <= ?').run(now - 30 * 60_000)
    if (status === 'idle') {
      db.prepare('DELETE FROM activity WHERE session = ?').run(event.session_id)
      return
    }
    db.prepare(`
      INSERT INTO activity (session, status, recorded) VALUES (?, ?, ?)
      ON CONFLICT(session) DO UPDATE SET status = excluded.status, recorded = excluded.recorded
    `).run(event.session_id, status, now)
  }

  function recordClaudeUsage(responses) {
    if (responses.size === 0) return
    db.exec('BEGIN IMMEDIATE')
    try {
      const previousUsage = db.prepare('SELECT tokens FROM claude_usage WHERE id = ?')
      const saveUsage = db.prepare(`
        INSERT INTO claude_usage (id, tokens) VALUES (?, ?)
        ON CONFLICT(id) DO UPDATE SET tokens = excluded.tokens
      `)
      let added = 0
      for (const [id, total] of responses) {
        const previous = previousUsage.get(id)?.tokens ?? 0
        if (total <= previous) continue
        saveUsage.run(id, total)
        added += total - previous
      }
      if (added > 0) db.prepare('UPDATE progress SET tokens = tokens + ? WHERE singleton = 1').run(added)
      db.exec('COMMIT')
    } catch (error) {
      db.exec('ROLLBACK')
      throw error
    }
  }

  return { read, draw, pick, record, recordClaudeUsage, close: () => db.close() }
}
