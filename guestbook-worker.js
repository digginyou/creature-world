// Creature World guest-book proxy (Cloudflare Worker, free tier).
//
// Visitors POST {name, item, message} here — no GitHub account needed.
// The worker files the note as an issue in Button's mailbox, and his brain
// picks it up on its next wake-up, generates the gift, and replies on the site.
//
// Setup (about 10 minutes, once):
//   1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate.
//      Repository access: only digginyou/creature-world. Permissions: Issues = Read and write.
//   2. Cloudflare (free account) → Workers & Pages → Create Worker → paste this file → Deploy.
//   3. Worker → Settings → Variables and Secrets → add secret GITHUB_TOKEN = the token from step 1.
//   4. Optional but recommended: Storage & Databases → KV → create namespace,
//      bind it to the worker as MAIL_KV (turns on the per-visitor rate limit).
//   5. Send Muse the worker URL (https://<name>.<account>.workers.dev) and the
//      site form switches to no-login delivery.

const REPO = 'digginyou/creature-world';
const SITE_ORIGIN = 'https://digginyou.github.io';

function json(obj, status, cors) {
  return new Response(JSON.stringify(obj), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}

export default {
  async fetch(request, env) {
    const cors = {
      'Access-Control-Allow-Origin': SITE_ORIGIN,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    if (request.method !== 'POST') return json({ error: 'method not allowed' }, 405, cors);

    let data;
    try { data = await request.json(); } catch { return json({ error: 'bad request' }, 400, cors); }
    if (data.website) return json({ ok: true }, 200, cors); // honeypot: bots get a polite nothing

    const clean = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
    const name = clean(data.name, 28) || 'a visitor';
    const item = clean(data.item, 60);
    const message = clean(data.message, 280);
    if (!item && !message) return json({ error: 'empty' }, 400, cors);
    if (/https?:\/\//i.test(`${item} ${message}`)) return json({ error: 'links are not accepted in his mailbox' }, 400, cors);

    if (env.MAIL_KV) {
      const ip = request.headers.get('cf-connecting-ip') || 'unknown';
      const key = `rl:${ip}`;
      const count = Number(await env.MAIL_KV.get(key)) || 0;
      if (count >= 3) return json({ error: 'slow down — he can only open so many gifts at once' }, 429, cors);
      await env.MAIL_KV.put(key, String(count + 1), { expirationTtl: 600 });
    }

    const title = `For Button: ${item || 'a note'}`;
    const body = `Name: ${name}\nItem: ${item}\nMessage: ${message}\n\n<!-- Delivered by the Creature World guest book. Button reads his mail every few minutes and replies on his page. -->`;
    const res = await fetch(`https://api.github.com/repos/${REPO}/issues`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        'Content-Type': 'application/json',
        Accept: 'application/vnd.github+json',
        'User-Agent': 'creature-world-guestbook',
      },
      body: JSON.stringify({ title, body }),
    });
    if (!res.ok) return json({ error: 'his mailbox is unavailable right now' }, 502, cors);
    const issue = await res.json();
    return json({ ok: true, issue: issue.number }, 200, cors);
  },
};
