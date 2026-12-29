import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { hookSettingsPath, setHookConnection } from '../desktop/hook-connection.cjs'

const hookDirectory = fileURLToPath(new URL('../plugins/chiikawa-buddy/hooks/', import.meta.url))
const readJson = async (file) => JSON.parse(await readFile(file, 'utf8'))

async function fixture(t) {
  const home = await mkdtemp(join(tmpdir(), 'chiikawa-hook-settings-'))
  t.after(() => rm(home, { recursive: true, force: true }))
  return home
}

test('Codex registration, reconnection and removal preserve other settings', async (t) => {
  const home = await fixture(t)
  const file = join(home, 'hooks.json')
  const other = { type: 'command', command: 'report-status' }
  const existing = { description: 'Existing setup', hooks: { Stop: [{ matcher: 'work', hooks: [other] }] } }
  await writeFile(file, JSON.stringify(existing))

  const options = { file, hookDirectory, tool: 'codex', enabled: true, platform: 'darwin' }
  await setHookConnection({ ...options, executable: '/Applications/Buddy & More.app/Contents/MacOS/buddy' })
  const original = await readFile(file, 'utf8')
  await setHookConnection({ ...options, executable: '/Applications/Buddy & More.app/Contents/MacOS/buddy' })
  assert.equal(await readFile(file, 'utf8'), original)

  await setHookConnection({ ...options, executable: "/Applications/Buddy's app.app/Contents/MacOS/buddy" })
  const updated = await readJson(file)
  assert.deepEqual(updated.hooks.Stop[0], existing.hooks.Stop[0])
  assert.equal(updated.hooks.Stop.length, 2)
  assert.match(updated.hooks.PostModelRequest[0].hooks[0].command, /ELECTRON_RUN_AS_NODE=1/)
  assert.ok(updated.hooks.Stop[1].hooks[0].command.includes("Buddy'\"'\"'s app"))

  await setHookConnection({ ...options, enabled: false })
  assert.deepEqual(await readJson(file), existing)
})

test('Claude settings use the configured directory and keep user hook controls', async (t) => {
  const home = await fixture(t)
  const file = hookSettingsPath('claude', { CLAUDE_CONFIG_DIR: home })
  const existing = { disableAllHooks: true, hooks: { Stop: [{ hooks: [{ type: 'command', command: 'custom-hook' }] }] } }
  await writeFile(file, JSON.stringify(existing))

  const options = { file, hookDirectory, tool: 'claude', enabled: true, executable: 'C:\\Program Files\\버디\\buddy.exe', platform: 'win32' }
  await assert.rejects(setHookConnection(options), /모든 훅이 꺼져/)
  assert.deepEqual(await readJson(file), existing)

  await writeFile(file, JSON.stringify({ ...existing, disableAllHooks: false }))
  await setHookConnection(options)
  const updated = await readJson(file)
  assert.equal(updated.disableAllHooks, false)
  assert.deepEqual(updated.hooks.Stop[0], existing.hooks.Stop[0])
  const command = updated.hooks.Stop[1].hooks[0]
  assert.equal(command.shell, 'powershell')
  assert.ok(command.command.includes(Buffer.from(options.executable).toString('base64')))
  assert.ok(!Object.hasOwn(updated.hooks, 'PostModelRequest'))
})

test('invalid settings and dangling links are left intact', async (t) => {
  const home = await fixture(t)
  const file = join(home, 'settings.json')
  const options = { file, hookDirectory, tool: 'claude', enabled: true, executable: '/Applications/Buddy.app/Contents/MacOS/buddy' }
  await writeFile(file, '{invalid config')
  await assert.rejects(setHookConnection(options), SyntaxError)
  assert.equal(await readFile(file, 'utf8'), '{invalid config')
  if (process.platform === 'win32') return
  const linkedFile = join(home, 'linked-settings.json')
  await symlink(join(home, 'missing.json'), linkedFile)
  await assert.rejects(setHookConnection({ ...options, file: linkedFile }), /가리키는 경로/)
})
