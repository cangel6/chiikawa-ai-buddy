const { randomUUID } = require('node:crypto')
const { lstat, mkdir, readFile, realpath, rename, rm, stat, writeFile } = require('node:fs/promises')
const { homedir } = require('node:os')
const { dirname, join, resolve } = require('node:path')

const connectionLabel = 'chiikawa-buddy 앱 연결'
const tools = {
  codex: { manifest: 'codex-hooks.json', recorder: 'record.mjs' },
  claude: { manifest: 'hooks.json', recorder: 'record-claude.mjs' },
}

function hookSettingsPath(tool, env = process.env, home = homedir()) {
  if (tool === 'codex') return resolve(env.CODEX_HOME || join(home, '.codex'), 'hooks.json')
  if (tool === 'claude') return resolve(env.CLAUDE_CONFIG_DIR || join(home, '.claude'), 'settings.json')
  throw new Error('지원하지 않는 AI 도구입니다.')
}

function shellArgument(value) {
  return `'${value.replaceAll("'", "'\"'\"'")}'`
}

function windowsPathArgument(value) {
  // Only the path is encoded, so it cannot be expanded by either shell.
  const encoded = Buffer.from(value, 'utf8').toString('base64')
  return `([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${encoded}')))`
}

function hookCommand(tool, platform, executable, recorder) {
  if (platform !== 'win32') {
    return { command: `/usr/bin/env ELECTRON_RUN_AS_NODE=1 ${shellArgument(executable)} --disable-warning=ExperimentalWarning ${shellArgument(recorder)}` }
  }
  const script = `[Environment]::SetEnvironmentVariable('ELECTRON_RUN_AS_NODE','1'); & ${windowsPathArgument(executable)} --disable-warning=ExperimentalWarning ${windowsPathArgument(recorder)}`
  return tool === 'claude'
    ? { command: script, shell: 'powershell' }
    : { command: `powershell.exe -NoProfile -NonInteractive -Command "${script}"` }
}

async function readSettings(file) {
  let contents
  try {
    contents = await readFile(file, 'utf8')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  return contents
}

function settingsObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function removeBuddyHooks(hooks) {
  if (!settingsObject(hooks)) throw new Error('기존 훅 설정 형식을 확인해 주세요.')
  for (const [event, groups] of Object.entries(hooks)) {
    if (!Array.isArray(groups)) throw new Error('기존 훅 설정 형식을 확인해 주세요.')
    const retained = groups.flatMap((group) => {
      if (!Array.isArray(group?.hooks)) throw new Error('기존 훅 설정 형식을 확인해 주세요.')
      const commands = group.hooks.filter((handler) => handler?.statusMessage !== connectionLabel)
      if (commands.length === group.hooks.length) return [group]
      return commands.length ? [{ ...group, hooks: commands }] : []
    })
    if (retained.length) hooks[event] = retained
    else if (groups.length) delete hooks[event]
  }
}

async function writeSettings(file, settings, original) {
  await mkdir(dirname(file), { recursive: true, mode: 0o700 })
  const tempFile = `${file}.chiikawa-${randomUUID()}.tmp`
  try {
    const mode = original === undefined ? 0o600 : (await stat(file)).mode & 0o777
    await writeFile(tempFile, `${JSON.stringify(settings, null, 2)}\n`, { flag: 'wx', mode })
    if (await readSettings(file) !== original) throw new Error('설정이 다른 곳에서 변경되었습니다. 다시 시도해 주세요.')
    await rename(tempFile, file)
  } finally {
    await rm(tempFile, { force: true })
  }
}

async function setHookConnection({ tool, file, hookDirectory, executable, enabled, platform = process.platform }) {
  const definition = tools[tool]
  if (!definition) throw new Error('지원하지 않는 AI 도구입니다.')
  file = await realpath(file).catch(async (error) => {
    if (error.code !== 'ENOENT') throw error
    const entry = await lstat(file).catch((statError) => {
      if (statError.code !== 'ENOENT') throw statError
    })
    if (entry) throw new Error('설정 파일이 가리키는 경로를 찾을 수 없습니다.')
    return file
  })
  const original = await readSettings(file)
  const settings = original === undefined ? {} : JSON.parse(original.replace(/^\uFEFF/, ''))
  if (!settingsObject(settings)) throw new Error('기존 설정 형식을 확인해 주세요.')
  if (enabled && tool === 'claude' && settings.disableAllHooks === true) {
    throw new Error('Claude Code에서 모든 훅이 꺼져 있습니다. Claude Code 설정에서 훅을 켠 뒤 연결해 주세요.')
  }
  const before = JSON.stringify(settings)
  if (settings.hooks !== undefined) removeBuddyHooks(settings.hooks)

  if (enabled) {
    const recorder = join(hookDirectory, definition.recorder)
    const command = hookCommand(tool, platform, executable, recorder)
    const { hooks } = JSON.parse(await readFile(join(hookDirectory, definition.manifest), 'utf8'))
    settings.hooks ??= {}
    for (const [event, groups] of Object.entries(hooks)) {
      settings.hooks[event] ??= []
      for (const { hooks: handlers, ...group } of groups) {
        settings.hooks[event].push({ ...group, hooks: handlers.map(({ timeout }) => ({
          type: 'command', ...command, timeout, statusMessage: connectionLabel,
        })) })
      }
    }
  }

  if (JSON.stringify(settings) !== before) await writeSettings(file, settings, original)
}

module.exports = { hookSettingsPath, setHookConnection }
