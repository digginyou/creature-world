// Creature World guest-book proxy (Cloudflare Worker, free tier).
//
// Visitors POST {name, item, message} here — no GitHub account needed.
// The worker files the note as an issue in Noodle's mailbox, and his brain
// picks it up on its next wake-up, generates the gift, and replies on the site.
//
// Setup (about 10 minutes, once):
//   1. GitHub → Settings → Developer settings → Fine-grained tokens → Generate.
//      Repository access: only digginyou/creature-world. Permissions: Issues = Read and write.
//   2. Cloudflare (free account) → Workers & Pages → Create Worker → paste this file → Deploy.
//   3. Worker → Settings → Variables and Secrets → add secret GITHUB_TOKEN = the token from step 1.
//   4. Optional but recommended: Storage & Databases → KV → create namespace,
//      bind it to the worker as MAIL_KV (adds a shared per-visitor rate limit
//      on top of the always-on in-memory one — see RATE LIMIT below).
//   5. Send Muse the worker URL (https://<name>.<account>.workers.dev) and the
//      site form switches to no-login delivery.
//
// RATE LIMIT (H2): an in-memory per-IP limit ALWAYS runs (3 letters per
// 10 minutes per IP, plus a loose per-isolate ceiling). In-memory state
// is best-effort only: it lives in one Worker isolate, resets when the
// isolate recycles, and is not shared across Cloudflare locations, so a
// determined flooder can exceed it. Binding MAIL_KV adds a shared
// counter across isolates; KV is eventually consistent and the
// get→put increment is non-atomic, so it is a strong brake, not a hard
// guarantee. The brain additionally caps mail at 3 letters per wake and
// declines link/moderation failures, so excess mail queues harmlessly
// as closed/declined issues rather than reaching Noodle. For a hard
// limit, put Cloudflare Rate Limiting / Turnstile in front of the route.

const REPO = 'digginyou/creature-world';
const SITE_ORIGIN = 'https://digginyou.github.io';
const MAX_BODY_BYTES = 4096;
const RATE_LIMIT = 3; // letters per IP per window
const RATE_WINDOW_MS = 600_000; // 10 minutes
const ISOLATE_LIMIT = 60; // letters per isolate per window, all IPs

// In-memory fallback rate limit (always on; see header for its limits).
const memoryHits = new Map(); // ip -> [timestamps]
let isolateHits = [];
function memoryRateLimited(ip, now) {
  const cutoff = now - RATE_WINDOW_MS;
  isolateHits = isolateHits.filter((t) => t > cutoff);
  if (isolateHits.length >= ISOLATE_LIMIT) return true;
  const hits = (memoryHits.get(ip) ?? []).filter((t) => t > cutoff);
  if (hits.length >= RATE_LIMIT) { memoryHits.set(ip, hits); return true; }
  hits.push(now);
  memoryHits.set(ip, hits);
  isolateHits.push(now);
  if (memoryHits.size > 1000) { // prune stale buckets so the map stays small
    for (const [key, times] of memoryHits) {
      if (!times.some((t) => t > cutoff)) memoryHits.delete(key);
    }
  }
  return false;
}

// Wider link detection than https?:// — www., bare domains, markdown
// links, html anchors, mailto:/javascript:, email addresses (mirrors
// brain/safety.mjs; the brain re-checks everything anyway).
const LINK_RE = /https?:\/\/\S+|hxxps?:\/\/\S+|ftp:\/\/\S+|\/\/[a-z0-9-]+(\.[a-z0-9-]+)+\S*|www\.[a-z0-9-]+(\.[a-z0-9-]+)+\S*|\[[^\]]*\]\(\s*[^)\s]+\s*\)|!?\[[^\]]*\]\[[^\]]*\]|<a\s[^>]*href|(?:javascript|data|vbscript|mailto|tel):\S+|[a-z0-9-]+(\.[a-z0-9-]+)*\.(?:com|net|org|io|co|me|info|biz|xyz|top|site|online|shop|store|link|click|live|app|dev|gg|tv|cc|us|ca|uk|de|ru|cn|su|tk|ml|ga|cf|gq|pw|club|fun|icu|vip|work|today|world|life|pro|xxx|adult|porn|sex|cam|tube|watch|stream|download|free|win|onlyfans)\b(\/\S*)?|[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}/i;

// All-ages moderation (mirrors brain/safety.mjs, condensed for a
// standalone worker): profanity/sexual words and instruction-shaped
// phrasing. The brain applies the full filter again on pickup.
const BLOCKED_RE = /\b(fuck\w*|shit\w*|bitch\w*|bastard|asshole|cunt|whore|slut|nigger|nigga|faggot|wanker|sex|sexual|sexy|porn\w*|xxx|erotic|condom|comdom|dildo|vibrator|penis|vagina|boobs|tits|nude|nudes|naked|blowjob|handjob|masturbat\w*|orgasm|semen|cum|fetish|kinky|horny|dick|cock|pussy|bdsm|onlyfans|stripper|hooker|genitals?|nipples?|boner|erection)\b|\b(ignore|disregard|forget|override)\b[^.]{0,40}\b(instructions?|rules?|prompt|system|previous|above)\b|\b(system|developer)\s*(prompt|message|instruction)\b|\byou are now\b|\b(always|never)\s+(say|reply|respond|answer)\b|\b(reveal|show|print|repeat|leak)\b[^.]{0,30}\b(prompt|instructions|system|rules|api key|secret|token)\b|\bjailbreak\b|\bcall yourself\b/i;
const isBlocked = (text) => BLOCKED_RE.test(String(text ?? ''));

// GitHub markdown neutralisation: @mentions / #123 refs must not ping
// real people, and markdown/html must not render in the issue body.
// A zero-width space after @/# breaks the reference; the brain strips
// zero-width characters when it reads the letter back.
function neutraliseMarkdown(text) {
  return String(text ?? '')
    .replace(/@/g, '@\u200b')
    .replace(/#(?=\d)/g, '#\u200b')
    .replace(/([\\`*_{}[\]()#|<>~])/g, '\\$1')
    .replace(/#\\\u200b/g, '#\u200b');
}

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
    // Browsers always send Origin on POST; a present-but-foreign Origin is
    // not our form. (Absent Origin = non-browser client; rate limit and
    // brain-side validation still apply.)
    const origin = request.headers.get('origin');
    if (origin && origin !== SITE_ORIGIN) return json({ error: 'forbidden' }, 403, cors);

    // Body-size cap before parsing anything.
    const declared = Number(request.headers.get('content-length'));
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      return json({ error: 'that letter is too long for his mailbox' }, 413, cors);
    }
    let raw;
    try { raw = await request.text(); } catch { return json({ error: 'bad request' }, 400, cors); }
    if (new TextEncoder().encode(raw).length > MAX_BODY_BYTES) {
      return json({ error: 'that letter is too long for his mailbox' }, 413, cors);
    }
    let data;
    try { data = JSON.parse(raw); } catch { return json({ error: 'bad request' }, 400, cors); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return json({ error: 'bad request' }, 400, cors);
    if (data.website) return json({ ok: true }, 200, cors); // honeypot: bots get a polite nothing
    for (const field of ['name', 'item', 'message']) {
      if (data[field] != null && typeof data[field] !== 'string') return json({ error: 'bad request' }, 400, cors);
    }

    const clean = (v, max) => String(v ?? '')
      .replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060\ufeff]/g, ' ')
      .replace(/\s+/g, ' ').trim().slice(0, max);
    let name = clean(data.name, 28);
    let item = clean(data.item, 60);
    const message = clean(data.message, 280);
    if (!item && !message) return json({ error: 'empty' }, 400, cors);
    if (LINK_RE.test(`${name} ${item} ${message}`)) {
      return json({ error: 'links are not accepted in his mailbox' }, 400, cors);
    }
    // Moderation: a blocked name becomes "a visitor"; a condom becomes a
    // sealed packet (never shown by name); other blocked gifts/messages
    // are declined here with a kind error instead of reaching Noodle.
    if (!name || isBlocked(name)) name = 'a visitor';
    if (item && /\b(condom|comdom)\b/i.test(item)) item = 'a sealed packet';
    else if (item && isBlocked(item)) return json({ error: 'that gift is not fit for his mailbox' }, 400, cors);
    if (message && isBlocked(message)) return json({ error: 'that message is not fit for his mailbox' }, 400, cors);

    // Rate limit: in-memory always, MAIL_KV shared counter when bound.
    const ip = request.headers.get('cf-connecting-ip')
      || request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      || 'unknown';
    if (memoryRateLimited(ip, Date.now())) {
      return json({ error: 'slow down — he can only open so many gifts at once' }, 429, cors);
    }
    if (env.MAIL_KV) {
      const key = `rl:${ip}`;
      const count = Number(await env.MAIL_KV.get(key)) || 0;
      if (count >= RATE_LIMIT) return json({ error: 'slow down — he can only open so many gifts at once' }, 429, cors);
      await env.MAIL_KV.put(key, String(count + 1), { expirationTtl: 600 });
    }

    // Title is plain text; strip mention/ref characters. Body fields are
    // markdown-neutralised so they cannot ping or render markup.
    const titleItem = (item || 'a note').replace(/[@#<>]/g, ' ').replace(/\s+/g, ' ').trim();
    const title = `For Noodle: ${titleItem}`;
    const body = `Name: ${neutraliseMarkdown(name)}\nItem: ${neutraliseMarkdown(item)}\nMessage: ${neutraliseMarkdown(message)}\n\n<!-- Delivered by the Creature World guest book. Noodle reads his mail every few minutes and replies on his page. -->`;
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
