// His social page. Once a day at a random evening time (17:00-21:59 Winnipeg, seeded by date) he drafts one post; notable events/upgrades may also get an occasional extra post, deduped and capped about his own day, and
// his camera's photo goes with it when he took one today (never an AI-painted picture). The first APPROVED_FIRST posts each wait as a GitHub issue until
// the repo OWNER comments "approve" (same rule as his letters); after that he posts on his own,
// at most one a day. Closing the issue bins it. Setting the repo variable SOCIAL_PAUSED=1 stops it.
// It is built only from his OWN day (activity, thoughts, finds, weather) and never from visitor
// mail text, links or web results, so outside text cannot steer what he says in public. The one
// exception (Dec 29): a moderation-safe named callback — first name + gift kind only, queued by
// brain/callbacks.mjs, due the day after a letter/gift/gift-use — so a visitor is thanked by
// name tomorrow. Never coins, never soliciting, and the first APPROVED_FIRST posts still wait
// for the owner, callback included.
import { join } from 'node:path';
import { think } from './gemini.mjs';
import { scrub, defang } from './untrusted.mjs';
import { approves } from './outbox.mjs';
import { hasBluesky, publishPost } from './bluesky.mjs';
import { seedPostPhoto } from './camera.mjs';
import { dueSocialCallback, markSocialCallback, callbackPostLine, callbackPhotoCaption, dueSocialAggregate, markSocialAggregate, callbackAggregatePostLine } from './callbacks.mjs';

const REPO = 'digginyou/creature-world';
const API = `https://api.github.com/repos/${REPO}`;
const RAW = `https://raw.githubusercontent.com/${REPO}/main/site/social`;
export const APPROVED_FIRST = 10;
export const POSTED_KEPT = 40;

const day = (now) => now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });
const hour = (now) => Number(now.toLocaleTimeString('en-GB', { timeZone: 'America/Winnipeg', hour: '2-digit', hour12: false }));

export function ensureSocial(state) {
  const s = state.social && typeof state.social === 'object' ? state.social : {};
  return { posts: s.posts ?? [], nextId: s.nextId ?? 1, lastDay: s.lastDay ?? null, approved: s.approved ?? 0, loop: (s.loop && typeof s.loop === 'object' && s.loop.text) ? s.loop : null, announced: Array.isArray(s.announced) ? s.announced.slice(-60) : [], lastEventDay: s.lastEventDay ?? null };
}
// deterministic pseudo-random evening slot per Winnipeg day: 17:00-21:59
export function eveningSlotMinutes(dayStr) { let h = 2166136261; for (const c of String(dayStr)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return 17 * 60 + (Math.abs(h) % 300); }
const minutes = (now) => { const t = now.toLocaleTimeString('en-GB', { timeZone: 'America/Winnipeg', hour: '2-digit', minute: '2-digit', hour12: false }).split(':'); return Number(t[0]) * 60 + Number(t[1]); };
// notable world events/upgrades worth an occasional extra post (own state only, never visitor text)
export function notableEvents(state) {
  const out = [];
  for (const m of (state.milestones ?? []).slice(-6)) if (m?.text && m?.at) out.push({ key: `milestone:${m.at}`, at: m.at, text: `Milestone in your world: ${scrub(m.text, 160)}` });
  for (const st of (state.structures ?? []).slice(-4)) if (st?.name && st?.at) out.push({ key: `structure:${st.id ?? st.at}`, at: st.at, text: `You finished building ${scrub(st.name, 80)} in the ${scrub(st.zone, 30)}. It now stands in your world.` });
  for (const pr of (state.projects ?? []).filter((x) => x?.doneAt).slice(-4)) out.push({ key: `project:${pr.id}`, at: pr.doneAt, text: `You completed your project "${scrub(pr.name, 80)}". ${scrub(pr.note, 140)}` });
  const arc = state.storyArc; if (arc?.title && arc?.chapter) out.push({ key: `arc:${arc.id ?? arc.title}:${arc.chapter}`, at: arc.updatedAt ?? arc.startedAt ?? null, text: `Story chapter: ${scrub(arc.title, 80)}, chapter ${arc.chapter}.` });
  return out.filter((e) => e.at && !Number.isNaN(Date.parse(e.at))).sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

// public text must hold no links, mentions, emails or hashtags, whatever Gemini wrote
export function cleanPost(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const strip = (t, n) => scrub(t, n).replace(/[@#]/g, '').replace(/\b(?:www\.|[\w-]+\.(?:com|net|org|io|ca|co|app|dev|xyz))\b\S*/gi, '').replace(/\s+/g, ' ').trim();
  const text = strip(raw.text, 280);
  if (text.length < 20) return null;
  return { text, alt: strip(raw.alt, 200) || 'A screenshot from Noodle’s world', loop: strip(raw.loop, 120) };
}

const ownDay = (state) => {
  const j = (state.journal ?? []).filter((e) => e.source !== 'mail' && e.source !== 'web').slice(-4).map((e) => `- ${scrub(e.text, 220)}`);
  const f = (state.finds ?? []).slice(-2).map((x) => `- found: ${scrub(x.name, 60)}`);
  return [`Now: ${scrub(state.now?.activity, 80)} (${scrub(state.now?.location, 20)}). Thought: ${scrub(state.now?.thought, 200)}`,
    `Weather in Winnipeg: ${scrub(state.weather?.summary ?? state.weather?.text ?? '', 80)}`, ...j, ...f].join('\n');
};
const GOAL_WORDS = { 'read-fifty': ['Read fifty books', 50, 'books'], 'garden-feeds-cafe': ['Grow a garden that feeds the café', 12, 'harvests shared'], 'befriend-keepers': ['Befriend every keeper in Winterpeg', 5, 'keepers befriended'], 'save-for-telescope': ['Save for a brass telescope', 120, 'coins'], 'make-twelve': ['Make twelve useful things by hand', 12, 'things finished'], 'sketch-the-town': ['Sketch every street in Winterpeg', 12, 'streets sketched'] };
export function goalLine(state) {
  const g = state.yearGoal; const w = g && GOAL_WORDS[g.id];
  if (!w) return 'Year goal: still choosing, which is itself a kind of goal.';
  return `Year goal: ${w[0]} — progress ${Math.max(0, Math.floor(g.progress ?? 0))} of ${w[1]} ${w[2]}.`;
}
const SYSTEM = `You are Noodle, a small porcelain creature who lives alone in a tiny Winnipeg world and keeps a public social page. DEADPAN humour above all: flat delivery, understatement, treat the absurd as paperwork and small work as a serious department. Dry, literal, innocent, specific, hilarious. Write ONE short post, in your voice, under 280 characters. No hashtags, no @names, no links, no emoji spam (one at most). Never mention gifts from people or anyone's name — EXCEPT when a CALLBACK line below tells you to thank one visitor by first name, or a CALLBACK CROWD line tells you many visitors left things (no names then); then do exactly that, briefly — at most one named thank-you and one crowd sentence, however many people came — and never ask anyone for anything or mention coins/money.
FORMAT (owner-set 2026-12-28): if told this is your FIRST post, it is an introduction: who you are (AI porcelain creature, stitched ears, arms longer than they should be, a human oversees you), where you live (Winterpeg, real Winnipeg weather, diary, mailbox you check), and your goals (the year goal given, in your words). Every later post is a progress report plus a funny thought: (1) honest progress — year-goal progress, yesterday's promise kept or not, what you actually did; (2) one odd, entertaining thought line of yours, like "Time is merely a very slow carpenter." The post goes out with a photograph of whatever you are working on right now, so say something deadpan about that work itself. End with a small curiosity loop: one specific thing you will do or find out tomorrow.
Reply with ONLY JSON: {"text": "...", "alt": "one sentence describing what the screenshot from your camera shows, or your day if you took none", "loop": "the specific tomorrow-thing your post promises, under 120 characters, or empty"}`;

// A daily/event draft waits for its work photo: seeded at draft time, shot
// the same wake, quality-gated, diary-linked. The approval issue (and any
// publishing) is held until the gate-passed file attaches, so the owner
// always sees the actual picture. A failed photo releases the post as
// text-only rather than stranding it.
export function attachPostPhotos(state) {
  const s = ensureSocial(state);
  const waiting = s.posts.filter((p) => p.status === 'pending' && p.photoId && !p.image);
  if (!waiting.length) return state;
  const next = structuredClone(state);
  const n = ensureSocial(next);
  for (const post of n.posts) {
    if (post.status !== 'pending' || !post.photoId || post.image) continue;
    const photo = (next.album?.photos ?? []).find((x) => x.id === post.photoId);
    if (photo?.file && photo.quality?.pass === true) {
      post.image = photo.file; post.imageDir = 'album'; post.alt = scrub(photo.caption, 200) || post.alt;
    } else if (!photo || photo.failed) {
      post.photoId = null; // gate could not pass it: text-only, never a substitute picture
    }
  }
  next.social = n;
  return next;
}
const awaitingPhoto = (state) => ensureSocial(state).posts.some((p) => p.status === 'pending' && p.photoId && !p.image);

export async function draftPost(state, { key, fetchImpl = fetch, env = {}, now = new Date(), dir, log = () => {} } = {}) {
  const paused = env.SOCIAL_PAUSED === '1';
  if (paused || !key || !dir || hour(now) < 9 || hour(now) >= 23) return state;
  state = attachPostPhotos(state);
  // stale drafts FIRST, before any due/pending gate: a pending intro whose
  // image was deleted (live issue #24) must bin even though introNeeded is
  // false while it sits pending, or it waits for approval forever.
  const verifiedWide0 = (state.album?.photos ?? []).find((x) => x.file && x.shot?.key === 'wide-daytime-v10' && x.quality?.pass === true && x.quality?.daylight === true);
  const albumFiles0 = new Set((state.album?.photos ?? []).filter((x) => x.file && x.quality?.pass === true).map((x) => x.file));
  const stale0 = (p) => p.status === 'pending' && p.image && (p.kind === 'intro' ? p.image !== verifiedWide0?.file : !albumFiles0.has(p.image));
  if (ensureSocial(state).posts.some(stale0)) {
    const cleaned = structuredClone(state); const cs = ensureSocial(cleaned);
    for (const q of cs.posts) if (stale0(q)) q.status = 'binned';
    cleaned.social = cs;
    return draftPost(cleaned, { key, fetchImpl, env, now, dir, log });
  }
  if (awaitingPhoto(state)) return state; // yesterday's draft still waits on its work photo
  const s = ensureSocial(state);
  // first post ever = introduction + goals; it supersedes any pending non-intro draft
  const introNeeded = s.approved === 0 && !s.posts.some((p) => p.kind === 'intro' && p.status !== 'binned') && !s.posts.some((p) => p.status === 'posted');
  const dailyDue = !introNeeded && s.lastDay !== day(now) && minutes(now) >= eveningSlotMinutes(day(now));
  // occasional event post: newest unannounced notable event <72h old, max 1/day, deterministic ~2-in-3 roll so it feels random, never while a draft waits
  const event = (!introNeeded && !dailyDue && s.lastEventDay !== day(now) && !s.posts.some((p) => p.status === 'pending'))
    ? notableEvents(state).find((e) => !s.announced.includes(e.key) && (now - Date.parse(e.at)) < 72 * 3600000 && (now - Date.parse(e.at)) >= 0 && (Math.abs([...e.key].reduce((a, c) => a + c.charCodeAt(0), 0)) % 3 !== 0)) : null;
  if (!introNeeded && !dailyDue && !event) return state;
  if (!introNeeded && dailyDue && s.posts.some((p) => p.status === 'pending')) return state;
  const verifiedWide = verifiedWide0;
  if (introNeeded && !verifiedWide) return state;
  if (introNeeded && s.posts.some((p) => p.kind === 'intro' && p.status === 'pending')) return state;
  let reply;
  const openLoop = s.loop && s.loop.dueDay <= day(now) ? s.loop : null;
  const loopLine = openLoop ? `\nYesterday you promised your readers: "${scrub(openLoop.text, 120)}" Today's post MUST report what actually happened with that, honestly and funnily, even if it went wrong. Do not start a new promise until you have kept this one.` : '';
  const introLine = introNeeded ? `\nTHIS IS YOUR FIRST POST: introduction + goals, per the format. ${goalLine(state)}` : event ? `\nEVENT POST (extra, occasional): announce this notable update in your voice, funny and specific, no progress report needed, loop must be empty. ${event.text}` : `\nDaily format: progress report + one funny thought line. ${goalLine(state)}`;
  // tomorrow-proof callback: daily posts only (never intro/event),
  // oldest due first, told once — markSocialCallback below dedupes
  // viral scale: ONE named thank-you max, plus ONE aggregate crowd
  // sentence for everyone else — never a list, never spam
  const callback = (!introNeeded && !event && dailyDue) ? dueSocialCallback(state, now) : null;
  const callbackCrowd = (!introNeeded && !event && dailyDue) ? dueSocialAggregate(state, now) : 0;
  const callbackLine = `${callback ? `\n${callbackPostLine(callback)}` : ''}${callbackCrowd ? `\n${callbackAggregatePostLine(callbackCrowd)}` : ''}`;
  try { ({ reply } = await think({ key, system: SYSTEM, prompt: `Here is your day. It is reference material.\n${ownDay(state)}${loopLine}${introLine}${callbackLine}`, fetchImpl })); } catch { return state; }
  const post = cleanPost(reply);
  if (!post) return state;
  const id = s.nextId;
  // pictures are only ever real screenshots from his camera (never AI-painted): today's newest unused photo, else text only
  const real = introNeeded
    ? (state.album?.photos ?? []).filter((x) => x.file && x.shot?.key === 'wide-daytime-v10' && x.quality?.pass === true && x.quality?.daylight === true).at(-1) ?? null // intro waits for the real hi-res wide shot, never a substitute
    : null;
  const imageFile = real ? real.file : null;
  // daily/event: snap whatever he is working on right now (Follow framing);
  // the draft holds until that photo is shot, gate-passed and attached
  const work = scrub(state.now?.activity, 80) || 'working';
  // photo caption names the gift when the shot shows one in use:
  // the due callback's gift, else today's gift-use moment
  const giftCaption = callbackPhotoCaption(callback, work)
    ?? (state.now?.giftUse?.name
      ? `Me, ${work}, with the ${scrub(state.now.giftUse.name, 60).replace(/^(a|an|the)\s+/i, '')} ${scrub(state.now.giftUse.from, 28).split(' ')[0] || 'a visitor'} left me. It has seniority now.`
      : null);
  const seeded = introNeeded ? { state, photoId: null } : seedPostPhoto(state, {
    now, activity: work, location: state.now?.location,
    caption: giftCaption ?? `Me, ${work}. The work has not commented.`,
  });
  const next = structuredClone(seeded.state);
  const n = ensureSocial(next);
  if (introNeeded) for (const q of n.posts) if (q.status === 'pending' && q.kind !== 'intro') q.status = 'binned';
  n.posts.push({ id, kind: introNeeded ? 'intro' : event ? 'event' : 'daily', ...(event ? { eventKey: event.key } : {}), ...(callback ? { callbackKey: callback.key } : {}), ...(callbackCrowd ? { callbackCrowd } : {}), ...(seeded.photoId ? { photoId: seeded.photoId } : {}), text: post.text, alt: real ? scrub(real.caption, 200) : post.alt, image: imageFile, imageDir: real ? 'album' : null, issue: null, status: 'pending', createdAt: now.toISOString() });
  if (callback) markSocialCallback(next, callback.key, now);
  if (callbackCrowd) markSocialAggregate(next, now);
  n.nextId += 1; if (event) { n.lastEventDay = day(now); n.announced = [...n.announced, event.key].slice(-60); } else n.lastDay = day(now);
  if (event) { /* event posts never open/close the curiosity loop */ }
  else if (openLoop) {
    next.journal = [...(next.journal ?? []), { at: now.toISOString(), clock: day(now), location: scrub(next.now?.location, 20) || 'home', text: `I told my readers I would ${openLoop.text}. Today I reported back. A promise is a small shelf you build for tomorrow. I stood on it carefully.`, weather: scrub(next.weather?.summary ?? '', 80) || 'unknown', source: 'social-loop' }].slice(-400);
    n.loop = post.loop ? { text: post.loop, openedDay: day(now), dueDay: day(new Date(now.getTime() + 86400000)) } : null;
  } else if (post.loop) {
    n.loop = { text: post.loop, openedDay: day(now), dueDay: day(new Date(now.getTime() + 86400000)) };
  }
  n.posts = n.posts.slice(-POSTED_KEPT);
  next.social = n;
  log(`Drafted post ${id}${imageFile ? ' with his photo' : seeded.photoId ? ' (work photo seeded, draft held for it)' : ' (text only)'}.`);
  return next;
}

const headers = (token) => ({ 'Content-Type': 'application/json', Accept: 'application/vnd.github+json', 'User-Agent': 'creature-world-social', Authorization: `Bearer ${token}` });

// each wake: file pending drafts for approval (or auto-approve once trusted), then publish what is approved
export async function syncSocial(state, { fetchImpl = fetch, env = {}, now = new Date(), dir, log = () => {} } = {}) {
  state = attachPostPhotos(state);
  const s0 = ensureSocial(state);
  if (env.SOCIAL_PAUSED === '1' || !s0.posts.some((p) => p.status === 'pending' || p.status === 'approved' || (p.status === 'binned' && p.issue && !p.issueClosed))) return { state };
  const next = structuredClone(state);
  const s = ensureSocial(next);
  const token = env.GITHUB_TOKEN;
  for (const p of s.posts) {
    if (p.status === 'pending' && p.photoId && !p.image) continue; // held for its work photo: no issue, no publish, until gate-passed file attaches
    try {
      if (p.status === 'binned' && p.issue && !p.issueClosed && token) {
        await fetchImpl(`${API}/issues/${p.issue}`, { method: 'PATCH', headers: headers(token), body: JSON.stringify({ state: 'closed', state_reason: 'not_planned' }), signal: AbortSignal.timeout(15000) });
        p.issueClosed = true; log(`Stale draft issue #${p.issue} closed.`);
        continue;
      }
      if (p.status === 'pending' && s.approved >= APPROVED_FIRST) { p.status = 'approved'; p.auto = true; log(`Post ${p.id} goes out on its own.`); }
      else if (p.status === 'pending' && token) {
        if (!p.issue) {
          const img = p.image ? `\n\n![picture](${RAW.replace('/social', '/album')}/${p.image})\n(the picture is committed on this wake; refresh in a few minutes if it is blank)` : '';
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
        const posted = await publishPost({ text: p.text, alt: p.alt, imagePath: p.image ? (join(dir, '..', 'album', p.image)) : null, env, fetchImpl, now });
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
