const ENTRY_POINTS = [
  'https://raw.gitcode.com/functy/pcl-swift-dist/raw/main/update.json',
  'https://api.gitcode.com/api/v5/repos/functy/pcl-swift-dist/raw/update.json?ref=main',
  'https://gitee.com/functy/pcl-swift-dist/raw/main/update.json',
];
const REPO = 'LakelightLily-Studio/PCL.Swift';
const TTL_SECONDS = 300;

function versionParts(version) {
  const parts = String(version).split('.');
  if (parts.length < 2 || parts.some(part => !/^\d+$/.test(part))) return null;
  return parts.map(Number);
}

function isNewer(candidate, current) {
  const left = versionParts(candidate);
  const right = versionParts(current);
  if (!left) return false;
  if (!right) return true;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    const difference = (left[index] || 0) - (right[index] || 0);
    if (difference !== 0) return difference > 0;
  }
  return false;
}

function pickRelease(manifest) {
  const releases = Array.isArray(manifest.releases) ? manifest.releases : [];
  const usable = releases.filter(release =>
    release && !release.prerelease && !release.yanked && versionParts(release.version));
  if (!usable.length) return null;
  return usable.reduce((best, release) => (isNewer(release.version, best.version) ? release : best));
}

async function reachable(url) {
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(6000),
    });
    const ok = response.ok;
    response.body?.cancel();
    return ok;
  } catch {
    return false;
  }
}

async function normalizeAsset(asset) {
  if (!asset || typeof asset.url !== 'string') return null;
  const mirrors = Array.isArray(asset.mirrors) ? asset.mirrors.filter(url => typeof url === 'string') : [];
  const candidates = [...new Set([asset.url, ...mirrors])];
  let url = candidates[0];
  for (const candidate of candidates) {
    if (await reachable(candidate)) {
      url = candidate;
      break;
    }
  }
  return {
    url,
    mirrors: candidates,
    size: Number.isFinite(asset.size) ? asset.size : null,
    sha256: typeof asset.sha256 === 'string' ? asset.sha256 : null,
  };
}

function json(payload, status, maxAge) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${maxAge}`,
      'access-control-allow-origin': '*',
    },
  });
}

async function readManifest() {
  for (const entry of ENTRY_POINTS) {
    try {
      const response = await fetch(entry, {
        headers: { accept: 'application/json', 'user-agent': 'lakelightlily-web' },
      });
      if (!response.ok) continue;
      const manifest = await response.json();
      const release = pickRelease(manifest);
      if (release) return { release, entry };
    } catch {
      continue;
    }
  }
  return null;
}

export async function onRequestGet({ request }) {
  const cacheKey = new Request(new URL('/api/ps-release', request.url).toString());
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;

  const result = await readManifest();
  if (!result) return json({ error: 'manifest-unavailable' }, 502, 0);

  const { release, entry } = result;
  const assets = {};
  for (const key of ['arm64', 'x86_64', 'universal', 'arm64_dmg', 'x86_64_dmg']) {
    const asset = await normalizeAsset(release.assets?.[key]);
    if (asset) assets[key] = asset;
  }

  const response = json({
    version: release.version,
    tag: release.tag || `v${release.version}`,
    name: release.name || release.version,
    summary: release.summary || '',
    notesURL: release.notes_url || `https://github.com/${REPO}/releases/tag/${release.tag || `v${release.version}`}`,
    publishedAt: release.published_at || null,
    minMacOS: release.min_macos || null,
    repo: REPO,
    assets,
    source: 'domestic-manifest',
    entry,
    fetchedAt: new Date().toISOString(),
  }, 200, TTL_SECONDS);
  await caches.default.put(cacheKey, response.clone());
  return response;
}

export function onRequest() {
  return json({ error: 'method-not-allowed' }, 405, 0);
}
