import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import test from 'node:test'
import brewUpdate from '../desktop/brew-update.cjs'
import releaseInfo from '../desktop/release-info.cjs'
import homebrewCask from '../scripts/sync-homebrew-cask.cjs'

const { appBundle, installedWithBrew } = brewUpdate
const { fetchLatestRelease, isNewer, releasePage, repository } = releaseInfo
const { renderCask, syncCask } = homebrewCask
const sha256 = 'a'.repeat(64)
const asset = { name: 'chiikawa-buddy-0.1.10-arm64-mac.zip', state: 'uploaded', digest: `sha256:${sha256}` }
const release = { tag_name: 'v0.1.10', html_url: 'https://example.org/', body: ' Release notes ', assets: [asset] }

test('finds a newer stable release and builds its official download page', async () => {
  const latest = await fetchLatestRelease({ request: async (url) => {
    assert.equal(url, `https://api.github.com/repos/${repository}/releases/latest`)
    return Response.json(release)
  } })
  assert.equal(latest.version, '0.1.10')
  assert.equal(latest.url, `${releasePage}/tag/v0.1.10`)
  assert.equal(latest.notes, 'Release notes')
  assert.equal(isNewer(latest.version, '0.1.9'), true)
  assert.equal(isNewer(latest.version, '0.1.10'), false)
  assert.equal(isNewer(latest.version, '1.0.0'), false)
})

test('skips missing, draft, prerelease and invalid releases and reports API errors', async () => {
  for (const skipped of [{ ...release, prerelease: true }, { ...release, draft: true }, { tag_name: 'v0.1.10-rc.1' }]) {
    assert.equal(await fetchLatestRelease({ request: async () => Response.json(skipped) }), null)
  }
  assert.equal(await fetchLatestRelease({ request: async () => new Response(null, { status: 404 }) }), null)
  await assert.rejects(fetchLatestRelease({ request: async () => new Response(null, { status: 403 }) }), /403/)
})

test('runs Homebrew updates only for the app bundle registered to our cask', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'buddy-updates-'))
  t.after(() => rm(root, { recursive: true, force: true }))
  const installed = join(root, 'Home Applications', 'chiikawa-buddy.app')
  const manual = join(root, 'Downloads', 'chiikawa-buddy.app')
  await mkdir(installed, { recursive: true })
  await mkdir(manual, { recursive: true })
  const brew = '/opt/homebrew/bin/brew'
  const calls = []
  const result = async (executable, args) => {
    assert.equal(executable, brew)
    calls.push(args)
    return { stdout: args.includes('--full-name') ? `${repository}/chiikawa-buddy\n` : `${installed} (1 file, 8MB)\n` }
  }

  const bundle = appBundle(join(installed, 'Contents', 'MacOS', 'chiikawa-buddy'))
  assert.equal(await installedWithBrew(bundle, result, [brew]), brew)
  assert.deepEqual(calls, [['list', '--cask', '--full-name'], ['list', '--cask', 'chiikawa-buddy']])
  assert.equal(await installedWithBrew(manual, result, [brew]), null)
  assert.equal(await installedWithBrew(bundle, async () => ({ stdout: 'chiikawa-buddy\n' }), [brew]), null)
})

test('uses the published arm64 ZIP and its SHA-256 when rendering a cask', () => {
  const tag = 'v0.1.10'
  const cask = renderCask({ tag, assets: [asset] })
  assert.match(cask, /version "0\.1\.10"/)
  assert.ok(cask.includes(`sha256 "${sha256}"`))
  assert.ok(cask.includes(`https://github.com/${repository}/releases/download/v#{version}/chiikawa-buddy-#{version}-arm64-mac.zip`))
  assert.match(cask, /depends_on arch: :arm64/)
  assert.throws(() => renderCask({ tag, assets: [{ ...asset, state: 'starter' }] }), /SHA-256/)
  assert.throws(() => renderCask({ tag, assets: [{ ...asset, digest: null }] }), /SHA-256/)
  assert.throws(() => renderCask(null), /vX\.Y\.Z/)
})

test('creates, updates and skips unchanged casks through GitHub Contents', async () => {
  const expected = Buffer.from(renderCask({ tag: release.tag_name, assets: [asset] })).toString('base64')
  for (const current of [null, { sha: 'existing-blob', content: 'b2xk' }, { sha: 'existing-blob', content: `${expected}\n` }]) {
    let write
    const updated = await syncCask({ token: 'test-token', request: async (url, { method, body, headers }) => {
      assert.equal(headers.Authorization, 'Bearer test-token')
      if (url.endsWith('/releases/latest')) return Response.json(release)
      if (method === 'PUT') {
        assert.ok(url.endsWith('/contents/Casks/chiikawa-buddy.rb'))
        write = JSON.parse(body)
        return new Response(null, { status: current ? 200 : 201 })
      }
      assert.ok(url.endsWith('/contents/Casks/chiikawa-buddy.rb?ref=main'))
      return current ? Response.json({ ...current, encoding: 'base64' }) : new Response(null, { status: 404 })
    } })
    assert.equal(updated, current?.content !== `${expected}\n`)
    if (updated) {
      assert.equal(write.branch, 'main')
      assert.equal(write.content, expected)
      assert.equal(write.sha, current?.sha)
    } else {
      assert.equal(write, undefined)
    }
  }
})
