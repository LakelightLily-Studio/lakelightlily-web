const ORG_README = 'https://raw.githubusercontent.com/LakelightLily-Studio/.github/main/profile/README.md';
const TTL_SECONDS = 3600;

function parseMembers(text) {
  const section = text.split(/^## 核心成员[^\n]*$/m)[1];
  if (!section) return [];
  const body = section.split(/^## /m)[0];
  const pattern = /^- \[@([A-Za-z0-9-]+)\]\(https:\/\/github\.com\/[A-Za-z0-9-]+\) · (.+)$/gm;
  const list = [];
  let match;
  while ((match = pattern.exec(body))) list.push({ login: match[1], role: match[2].trim() });
  return list;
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

export async function onRequestGet({ request }) {
  const cacheKey = new Request(new URL('/api/members', request.url).toString());
  const cached = await caches.default.match(cacheKey);
  if (cached) return cached;

  let upstream;
  try {
    upstream = await fetch(ORG_README, { headers: { 'user-agent': 'lakelightlily-web' } });
  } catch {
    return json({ error: 'upstream-unreachable' }, 502, 0);
  }
  if (!upstream.ok) return json({ error: 'upstream-status', status: upstream.status }, 502, 0);

  const members = parseMembers(await upstream.text());
  const response = json(
    { members, source: 'github-org-profile', fetchedAt: new Date().toISOString() },
    200,
    TTL_SECONDS,
  );
  await caches.default.put(cacheKey, response.clone());
  return response;
}

export function onRequest() {
  return json({ error: 'method-not-allowed' }, 405, 0);
}
