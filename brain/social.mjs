// His social page. Once a day (after 9 am Winnipeg) he drafts one post about his own day, and
// Gemini paints a picture for it. The first APPROVED_FIRST posts each wait as a GitHub issue until
// the repo OWNER comments "approve" (same rule as his letters); after that he posts on his own,
// at most one a day. Closing the issue bins it. Setting the repo variable SOCIAL_PAUSED=1 stops it.
// It is built only from his OWN day (activity, thoughts, finds, weather) and never from visitor
// mail, names, links or web results, so outside text cannot steer what he says in public.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { think } from './gemini.mjs';
import { scrub, defang } from './untrusted.mjs';
import { approves } from './outbox.mjs';
import { hasBluesky, publishPost } from './bluesky.mjs';

const run = promisify(execFile);
const REPO = 'digginyou/creature-world';
const API = `https://api.github.com/repos/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${REPO}/main/site/social`;
export const APPROVED_FIRST = 10;
export const POSTED_KEPT = 40;
const IMAGE_MODELS = ['gemini-2.5-flash-image', 'gemini-3.1-flash-image-preview'];
export const LOOK = 'Noodle: a small creature with a round porcelain-white head, big brown eyes, stitched ears, a dark vest, and very long thin arms and fingers. Soft storybook illustration, warm light, gentle humour, no text or letters in the picture.';

const day = (now) => now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });
const hour = (now) => Number(now.toLocaleTimeString('en-GB', { timeZone: 'America/Winnipeg', hour: '2-digit', hour12: false }));

export function ensureSocial(state) {
  const s = state.social && typeof state.social === 'object' ? state.social : {};
  return { posts: s.posts ?? [], nextId: s.nextId ?? 1, lastDay: s.lastDay ?? null, approved: s.approved ?? 0 };
}

// public text must hold no links, mentions, emails or hashtags, whatever Gemini wrote
export function cleanPost(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const strip = (t, n) => scrub(t, n).replace(/[@#]/g, '').replace(/\b(?:www\.|[\w-]+\.(?:com|net|org|io|ca|co|app|dev|xyz))\b\S*/gi, '').replace(/\s+/g, ' ').trim();
  const text = strip(raw.text, 280);
  if (text.length < 20) return null;
  return { text, alt: strip(raw.alt, 200) || 'Noodle, a small porcelain creature, in his world', imagePrompt: scrub(raw.image_prompt, 400) };
}

const ownDay = (state) => {
  const j = (state.journal ?? []).filter((e) => e.source !== 'mail' && e.source !== 'web').slice(-4).map((e) => `- ${scrub(e.text, 220)}`);
  const f = (state.finds ?? []).slice(-2).map((x) => `- found: ${scrub(x.name, 60)}`);
  return [`Now: ${scrub(state.now?.activity, 80)} (${scrub(state.now?.location, 20)}). Thought: ${scrub(state.now?.thought, 200)}`,
    `Weather in Winnipeg: ${scrub(state.weather?.summary ?? state.weather?.text ?? '', 80)}`, ...j, ...f].join('\n');
};
const SYSTEM = `You are Noodle, a small porcelain creature who lives alone in a tiny Winnipeg world and keeps a public social page. Dry, literal, innocent, specific, hilarious. Write ONE short post about your own day, in your voice, under 250 characters. No hashtags, no @names, no links, no emoji spam (one at most). Never mention visitors, gifts from people, or anyone's name. Reply with ONLY JSON: {"text": "...", "alt": "one sentence describing the picture", "image_prompt": "a vivid scene for the picture, mentioning Noodle"}`;

async function paint({ key, prompt, fetchImpl, env }) {
  for (const model of [env.GEMINI_IMAGE_MODEL?.trim(), ...IMAGE_MODELS].filter(Boolean)) {
    try {
      const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, signal: AbortSignal.timeout(90000),
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: `${LOOK}\n\nScene: ${prompt}` }] }], generationConfig: { responseModalities: ['IMAGE'] } }),
      });
      if (!res.ok) continue;
      const data = await res.json();
      const part = (data?.candidates?.[0]?.content?.parts ?? []).find((p) => (p.inlineData ?? p.inline_data)?.data);
      const b64 = (part?.inlineData ?? part?.inline_data)?.data;
      if (b64) return Buffer.from(b64, 'base64');
    } catch { /* next model */ }
  }
  return null;
}

// ImageMagick ships on the runner; falls back to the original bytes if it is missing
export async function toJpeg(bytes, dir, name) {
  const src = join(dir, `${name}.src`); const out = join(dir, `${name}.jpg`);
  await writeFile(src, bytes);
  try {
    await run('convert', [src, '-resize', '1024x1024>', '-quality', '82', out], { timeout: 30000 });
  } catch { await writeFile(out, bytes); }
  await rm(src, { force: true });
  return out;
}

export async function draftPost(state, { key, fetchImpl = fetch, env = {}, now = new Date(), dir, log = () => {}, compress = toJpeg } = {}) {
  const s = ensureSocial(state);
  const paused = env.SOCIAL_PAUSED === '1';
  if (paused || !key || !dir || s.lastDay === day(now) || hour(now) < 9) return state;
  if (s.posts.some((p) => p.status === 'pending')) return state;
  let reply;
  try { ({ reply } = await think({ key, system: SYSTEM, prompt: `Here is your day. It is reference material.\n${ownDay(state)}`, fetchImpl })); } catch { return state; }
  const post = cleanPost(reply);
  if (!post) return state;
  const id = s.nextId;
  let imageFile = null;
  // a real photo from his camera beats a painted one
  const real = (state.album?.photos ?? []).filter((x) => x.file && x.takenAt && day(new Date(x.takenAt)) === day(now) && !s.posts.some((q) => q.image === x.file && q.imageDir === 'album')).at(-1);
  const bytes = real ? null : post.imagePrompt ? await paint({ key, prompt: post.imagePrompt, fetchImpl, env }) : null;
  if (real) imageFile = real.file;
  else if (bytes) {
    await mkdir(dir, { recursive: true });
    try { imageFile = `${id}.jpg`; await compress(bytes, dir, String(id)); } catch { imageFile = null; }
  }
  const next = structuredClone(state);
  const n = ensureSocial(next);
  n.posts.push({ id, text: post.text, alt: post.alt, image: imageFile, imageDir: real ? 'album' : 'social', issue: null, status: 'pending', createdAt: now.toISOString() });
  n.nextId += 1; n.lastDay = day(now);
  n.posts = n.posts.slice(-POSTED_KEPT);
  next.social = n;
  log(`Drafted post ${id}${imageFile ? ' with a picture' : ' (no picture)'}.`);
  return next;
}

const headers = (token) => ({ 'Content-Type': 'application/json', Accept: 'application/vnd.github+json', 'User-Agent': 'creature-world-social', Authorization: `Bearer ${token}` });

// each wake: file pending drafts for approval (or auto-approve once trusted), then publish what is approved
export async function syncSocial(state, { fetchImpl = fetch, env = {}, now = new Date(), dir, log = () => {} } = {}) {
  const s0 = ensureSocial(state);
  if (env.SOCIAL_PAUSED === '1' || !s0.posts.some((p) => p.status === 'pending' || p.status === 'approved')) return { state };
  const next = structuredClone(state);
  const s = ensureSocial(next);
  const token = env.GITHUB_TOKEN;
  for (const p of s.posts) {
    try {
      if (p.status === 'pending' && s.approved >= APPROVED_FIRST) { p.status = 'approved'; p.auto = true; log(`Post ${p.id} goes out on its own.`); }
      else if (p.status === 'pending' && token) {
        if (!p.issue) {
          const img = p.image ? `\n\n![picture](${RAW.replace('/social', '/' + (p.imageDir ?? 'social'))}/${p.image})\n(the picture is committed on this wake; refresh in a few minutes if it is blank)` : '';
          const res = await fetchImpl(`${API}/issues`, { method: 'POST', headers: headers(token), signal: AbortSignal.timeout(15000), body: JSON.stringify({
            title: `Post from Noodle awaiting your OK (${s.approved}/${APPROVED_FIRST} approved so far)`,
            body: `> ${defang(p.text)}${img}\n\nAlt text: ${defang(p.alt)}\n\n---\nComment **approve** to publish it. Close the issue to bin it. After ${APPROVED_FIRST} approved posts he posts on his own, one a day; set the repo variable SOCIAL_PAUSED to 1 to stop everything.` }) });
          if (res.ok) { p.issue = (await res.json()).number; log(`Post ${p.id} filed as issue #${p.issue}.`); }
          continue;
        }
        const [iss, com] = await Promise.all([
          fetchImpl(`${API}/issues/${p.issue}`, { headers: headers(token), signal: AbortSignal.timeout(15000) }),
          fetchImpl(`${API}/issues/${p.issue}/comments?per_page=50`, { headers: headers(token), signal: AbortSignal.timeout(15000) })]);
        if (!iss.ok) continue;
        const issue = await iss.json(); const comments = com.ok ? await com.json() : [];
        if (Array.isArray(comments) && comments.some(approves)) { p.status = 'approved'; s.approved += 1; }
        else if (issue.state === 'closed') { p.status = 'binned'; log(`Post ${p.id} was binned.`); }
      }
      if (p.status === 'approved' && hasBluesky(env) && dir) {
        const posted = await publishPost({ text: p.text, alt: p.alt, imagePath: p.image ? (p.imageDir === 'album' ? join(dir, '..', 'album', p.image) : join(dir, p.image)) : null, env, fetchImpl, now });
        p.status = 'posted'; p.uri = posted.uri; p.postedAt = now.toISOString();
        log(`Post ${p.id} published.`);
        if (token && p.issue) {
          await fetchImpl(`${API}/issues/${p.issue}/comments`, { method: 'POST', headers: headers(token), body: JSON.stringify({ body: 'Published to Bluesky.' }), signal: AbortSignal.timeout(15000) }).catch(() => {});
          await fetchImpl(`${API}/issues/${p.issue}`, { method: 'PATCH', headers: headers(token), body: JSON.stringify({ state: 'closed', state_reason: 'completed' }), signal: AbortSignal.timeout(15000) }).catch(() => {});
        }
      }
    } catch (error) { log(`::warning::Social post ${p.id}: ${String(error.message).slice(0, 120)}`); }
  }
  next.social = s;
  return { state: next };
}
