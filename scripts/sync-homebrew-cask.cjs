const { fetchLatestRelease, repository, versionOf } = require('../desktop/release-info.cjs')

function renderCask(release) {
  const version = versionOf(release?.tag)
  if (!version || release.tag !== `v${version}`) {
    throw new Error('A public release with a vX.Y.Z tag is required.')
  }
  const archive = `chiikawa-buddy-${version}-arm64-mac.zip`
  const asset = release.assets.find(({ name, state }) => name === archive && state === 'uploaded')
  const sha256 = asset?.digest?.match(/^sha256:([a-f0-9]{64})$/)?.[1]
  if (!sha256) throw new Error(`The release must include ${archive} with a GitHub SHA-256 digest.`)

  return `cask "chiikawa-buddy" do
  version "${version}"
  sha256 "${sha256}"

  url "https://github.com/${repository}/releases/download/v#{version}/chiikawa-buddy-#{version}-arm64-mac.zip"
  name "chiikawa-buddy"
  desc "Desktop companion for Codex and Claude Code"
  homepage "https://github.com/${repository}"

  depends_on arch: :arm64

  app "chiikawa-buddy.app"

  uninstall quit: "com.buddycard.desktop"
end
`
}

async function syncCask({ request = fetch, token } = {}) {
  if (!token) throw new Error('GH_TOKEN is required to update the Homebrew cask.')
  const release = await fetchLatestRelease({ request, token })
  const content = Buffer.from(renderCask(release)).toString('base64')
  const url = `https://api.github.com/repos/${repository}/contents/Casks/chiikawa-buddy.rb`
  const headers = { Accept: 'application/vnd.github+json', Authorization: `Bearer ${token}` }
  const response = await request(`${url}?ref=main`, { headers, signal: AbortSignal.timeout(10000) })
  let current
  if (response.ok) {
    current = await response.json()
    if (current.encoding !== 'base64' || !current.sha) throw new Error('Unexpected cask file response.')
    if (current.content.replace(/\s/g, '') === content) return false
  } else if (response.status !== 404) {
    throw new Error(`Could not read the Homebrew cask (${response.status}).`)
  }

  const update = await request(url, {
    method: 'PUT',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `chore: update Homebrew cask to ${release.tag}`,
      branch: 'main', content, sha: current?.sha,
    }),
    signal: AbortSignal.timeout(10000),
  })
  if (!update.ok) throw new Error(`Could not update the Homebrew cask (${update.status}).`)
  return true
}

if (require.main === module) {
  syncCask({ token: process.env.GH_TOKEN }).then((updated) => {
    console.log(updated ? 'Updated the Homebrew cask.' : 'The Homebrew cask is up to date.')
  }).catch((error) => {
    console.error(error.message)
    process.exitCode = 1
  })
}

module.exports = { renderCask, syncCask }
