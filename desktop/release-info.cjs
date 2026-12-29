const repository = 'cangel6/chiikawa-ai-buddy'
const releasePage = `https://github.com/${repository}/releases`
const versionPattern = /^v?((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/

function versionOf(tag) {
  return typeof tag === 'string' ? tag.match(versionPattern)?.[1] : undefined
}

function isNewer(next, current) {
  next = versionOf(next)
  current = versionOf(current)
  if (!next || !current) return false
  const candidate = next.split('.').map(BigInt)
  const installed = current.split('.').map(BigInt)
  for (let index = 0; index < candidate.length; index++) {
    if (candidate[index] !== installed[index]) return candidate[index] > installed[index]
  }
  return false
}

async function fetchLatestRelease({ request = fetch, token } = {}) {
  const headers = { Accept: 'application/vnd.github+json' }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await request(`https://api.github.com/repos/${repository}/releases/latest`, {
    headers, signal: AbortSignal.timeout(10000),
  })
  if (response.status === 404) return null
  if (!response.ok) throw new Error(`GitHub 릴리즈를 확인할 수 없습니다 (${response.status}).`)
  const release = await response.json()
  const tag = release?.tag_name
  const version = versionOf(tag)
  if (!version || release.draft || release.prerelease) return null
  return {
    tag, version, url: `${releasePage}/tag/${tag}`,
    notes: typeof release.body === 'string' ? release.body.trim().slice(0, 2000) : '',
    assets: Array.isArray(release.assets) ? release.assets : [],
  }
}

module.exports = { fetchLatestRelease, isNewer, releasePage, repository, versionOf }
