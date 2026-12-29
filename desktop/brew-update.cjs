const { execFile } = require('node:child_process')
const { realpath } = require('node:fs/promises')
const { homedir } = require('node:os')
const { basename, dirname } = require('node:path')
const { setTimeout: sleep } = require('node:timers/promises')
const { promisify } = require('node:util')
const { releasePage, repository } = require('./release-info.cjs')

const cask = `${repository}/chiikawa-buddy`
const runFile = promisify(execFile)
const brewPaths = ['/opt/homebrew/bin/brew', '/usr/local/bin/brew']
const brewEnv = {
  ...process.env, HOMEBREW_NO_AUTO_UPDATE: '1', HOMEBREW_NO_ANALYTICS: '1',
  HOMEBREW_NO_COLOR: '1', NONINTERACTIVE: '1',
  PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || '/usr/bin:/bin:/usr/sbin:/sbin'}`,
}

function runBrew(executable, args, timeout) {
  return runFile(executable, args, { env: brewEnv, timeout })
}

function appBundle(executable) {
  return dirname(dirname(dirname(executable)))
}

async function installedWithBrew(bundle, run = runBrew, candidates = brewPaths) {
  if (basename(bundle) !== 'chiikawa-buddy.app') return null
  const path = await realpath(bundle).catch(() => null)
  if (!path) return null
  for (const executable of candidates) {
    try {
      const names = await run(executable, ['list', '--cask', '--full-name'], 8000)
      if (!names.stdout.split('\n').some((name) => name.trim() === cask)) continue
      const artifacts = await run(executable, ['list', '--cask', 'chiikawa-buddy'], 8000)
      const target = artifacts.stdout.split('\n').find((line) => line.includes('/chiikawa-buddy.app ('))
      if (!target) continue
      const artifactPath = target.trim().replace(/ \([^\n]*\)$/, '').replace(/^~\//, `${homedir()}/`)
      if (await realpath(artifactPath) === path) return executable
    } catch {
      // Homebrew is optional. Other installations use the release page.
    }
  }
  return null
}

async function waitForExit(pid) {
  const deadline = Date.now() + 20000
  while (Date.now() < deadline) {
    try {
      process.kill(pid, 0)
    } catch (error) {
      if (error.code === 'ESRCH') return true
      throw error
    }
    await sleep(250)
  }
  return false
}

async function upgrade(pid, bundle, brew) {
  if (!brewPaths.includes(brew) || !(await waitForExit(pid))) return
  const plist = `${bundle}/Contents/Info.plist`
  const versionArgs = ['-extract', 'CFBundleShortVersionString', 'raw', plist]
  let changed = false
  try {
    const before = await runFile('/usr/bin/plutil', versionArgs)
    await runBrew(brew, ['update'], 120000)
    await runBrew(brew, ['upgrade', '--cask', cask], 300000)
    const after = await runFile('/usr/bin/plutil', versionArgs)
    changed = after.stdout.trim() !== before.stdout.trim()
  } finally {
    try {
      await runFile('/usr/bin/open', [bundle])
    } finally {
      if (!changed) await runFile('/usr/bin/open', [releasePage])
    }
  }
}

if (require.main === module) {
  const pid = Number(process.argv[2])
  if (Number.isSafeInteger(pid) && pid > 0) upgrade(pid, process.argv[3], process.argv[4]).catch(() => {})
}

module.exports = { appBundle, installedWithBrew }
