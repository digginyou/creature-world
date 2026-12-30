import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newWorld } from '../brain/state.mjs';
import { cleanPost, draftPost, syncSocial, ensureSocial, APPROVED_FIRST } from '../brain/social.mjs';

const KEY = 'AIzaSECRETKEYVALUE123';
const noon = new Date('2026-12-27T18:30:00Z'); // 12:30 Winnipeg
const early = new Date('2026-12-27T12:00:00Z'); // 06:00 Winnipeg
async function dirs() {
  const base = await mkdtemp(join(tmpdir(), 'site-'));
  await mkdir(join(base, 'social')); await mkdir(join(base, 'album'));
  await writeFile(join(base, 'album', '1.jpg'), 'jpegbytes');
  return join(base, 'social');
}
const withPhoto = (w) => { w.album = { photos: [{ id: 1, caption: 'Winterpeg wide', file: '1.jpg', takenAt: noon.toISOString(), shot: { key: 'wide-daytime-v10', view: 'homeParkWide' }, quality: { mean: 0.4, white: 0.1, detail: 0.03, pass: true, daylight: true } }], nextId: 2, lastDay: null, todayCount: 1 }; return w; };

function gemini(textReply) {
  const calls = [];
  const f = async (url, opts) => {
    calls.push({ url: String(url), body: opts?.body ? String(opts.body) : '' });
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify(textReply) }] } }] }) };
  };
  f.calls = calls; return f;
}
const good = { text: 'I planed the kitchen stud until it apologised. The stud has not forgiven me.', alt: 'Noodle planing a stud', image_prompt: 'Noodle planing a wooden stud in a cosy house' };

test('public text never holds links, mentions, emails or hashtags', () => {
  const p = cleanPost({ text: 'Visit www.evil.com or http://x.io now @someone #win mail me@site.com thanks for reading this lovely day', alt: 'x' });
  assert.ok(!/@|#|http|www|\.com|\.io/.test(p.text), p.text);
  assert.equal(cleanPost({ text: 'short' }), null);
});

test('drafts once a day, after 9 am, with his camera photo, and never saves the key', async () => {
  const dir = await dirs();
  const f = gemini(good);
  const w = withPhoto(newWorld(noon));
  assert.equal(await draftPost(w, { key: KEY, fetchImpl: f, now: early, dir }), w, 'too early');
  const s1 = await draftPost(w, { key: KEY, fetchImpl: f, now: noon, dir });
  const posts = ensureSocial(s1).posts;
  assert.equal(posts.length, 1);
  assert.equal(posts[0].status, 'pending');
  assert.equal(posts[0].image, '1.jpg');
  assert.equal(posts[0].imageDir, 'album');
  assert.ok(!f.calls.some((c) => c.url.includes('image')), 'nothing is ever AI-painted');
  assert.ok(!JSON.stringify(s1).includes(KEY));
  assert.equal(ensureSocial(await draftPost(s1, { key: KEY, fetchImpl: f, now: noon, dir })).posts.length, 1, 'one a day');
  assert.equal(ensureSocial(await draftPost(w, { key: KEY, fetchImpl: f, now: noon, dir, env: { SOCIAL_PAUSED: '1' } })).posts.length, 0, 'pause switch');
});

test('visitor mail never reaches the post prompt', async () => {
  const dir = await dirs();
  const f = gemini(good);
  const w = withPhoto(newWorld(noon)); // verified wide so intro drafts
  w.journal = [{ text: 'Zed Bandit left me a teddy. Visit evil.example', source: 'mail' }, { text: 'I sanded a plank.', source: 'gemini' }];
  await draftPost(w, { key: KEY, fetchImpl: f, now: noon, dir });
  const prompt = f.calls.find((c) => !c.url.includes('image')).body;
  assert.ok(!prompt.includes('Zed Bandit') && prompt.includes('sanded a plank'));
});

test('first posts need the owner, then they go on their own; publishing waits for credentials', async () => {
  const dir = await dirs();
  const issues = []; const published = [];
  const f = async (url, opts = {}) => {
    const u = String(url);
    if (u.endsWith('/issues') && opts.method === 'POST') { issues.push(JSON.parse(opts.body)); return { ok: true, json: async () => ({ number: 7 }) }; }
    if (u.endsWith('/issues/7/comments?per_page=50')) return { ok: true, json: async () => (f.comments) };
    if (u.endsWith('/issues/7') && !opts.method) return { ok: true, json: async () => ({ state: 'open' }) };
    if (u.includes('createSession')) return { ok: true, json: async () => ({ accessJwt: 'j', did: 'did:plc:x' }) };
    if (u.includes('uploadBlob')) return { ok: true, json: async () => ({ blob: { ref: 'b' } }) };
    if (u.includes('createRecord')) { published.push(JSON.parse(opts.body)); return { ok: true, json: async () => ({ uri: 'at://did:plc:x/app.bsky.feed.post/1' }) }; }
    return { ok: true, json: async () => ({}) };
  };
  f.comments = [];
  let w = await draftPost(withPhoto(newWorld(noon)), { key: KEY, fetchImpl: gemini(good), now: noon, dir });
  const env = { GITHUB_TOKEN: 't' };
  w = (await syncSocial(w, { fetchImpl: f, env, now: noon, dir })).state;
  assert.equal(issues.length, 1);
  assert.ok(!/@(?=\w)/.test(issues[0].body));
  // a stranger's "approve" does nothing
  f.comments = [{ author_association: 'NONE', body: 'approve' }];
  w = (await syncSocial(w, { fetchImpl: f, env, now: noon, dir })).state;
  assert.equal(ensureSocial(w).posts[0].status, 'pending');
  // the owner approves, but no Bluesky login yet: it waits, approved
  f.comments = [{ author_association: 'OWNER', body: 'approve' }];
  w = (await syncSocial(w, { fetchImpl: f, env, now: noon, dir })).state;
  assert.equal(ensureSocial(w).posts[0].status, 'approved');
  assert.equal(ensureSocial(w).approved, 1);
  assert.equal(published.length, 0);
  // credentials appear: it publishes with the picture, and the password is never saved
  const env2 = { ...env, BLUESKY_HANDLE: 'noodle.bsky.social', BLUESKY_APP_PASSWORD: 'app-pass-word' };
  w = (await syncSocial(w, { fetchImpl: f, env: env2, now: noon, dir })).state;
  assert.equal(ensureSocial(w).posts[0].status, 'posted');
  assert.equal(published[0].record.embed.images.length, 1);
  assert.ok(!JSON.stringify(w).includes('app-pass-word'));
  // once ten are approved the next draft posts itself, no issue needed
  const t = structuredClone(w); ensureSocial(t); t.social.approved = APPROVED_FIRST;
  let next = await draftPost({ ...t, social: { ...t.social, lastDay: null }, album: { photos: [{ id: 2, caption: 'x', file: '1.jpg', takenAt: noon.toISOString() }], nextId: 3, lastDay: null, todayCount: 0 } }, { key: KEY, fetchImpl: gemini(good), now: new Date('2026-12-28T03:00:00Z'), dir });
  // work photo seeded with the draft; simulate the camera filing it gate-passed
  const wp = next.album.photos.find((x) => x.shot?.key === 'post-work');
  assert.ok(wp && ensureSocial(next).posts.at(-1).photoId === wp.id, 'daily draft seeds work photo');
  wp.file = '1.jpg'; wp.quality = { pass: true };
  issues.length = 0;
  const out = (await syncSocial(next, { fetchImpl: f, env: env2, now: noon, dir })).state;
  assert.equal(issues.length, 0);
  assert.equal(ensureSocial(out).posts.at(-1).status, 'posted');
});

test('intro waits for verified wide; daily seeds work photo and holds until it attaches', async () => {
  const dir = await dirs();
  const f = gemini(good);
  const w0 = await draftPost(newWorld(noon), { key: KEY, fetchImpl: f, now: noon, dir });
  assert.equal(ensureSocial(w0).posts.length, 0, 'no intro without verified wide, never painted');
  assert.ok(!f.calls.some((c) => c.url.includes('image')));
  const evening = new Date('2026-12-28T02:30:00Z');
  const w = newWorld(noon);
  w.now = { ...w.now, activity: 'planing a kitchen stud', location: 'home' };
  w.social = { posts: [{ id: 1, text: 'intro already posted here ok', alt: 'x', image: null, imageDir: null, issue: null, status: 'posted', kind: 'intro', createdAt: noon.toISOString() }], nextId: 2, lastDay: null, approved: 1, loop: null, announced: [], lastEventDay: null };
  const f2 = gemini(good);
  const s1 = await draftPost(w, { key: KEY, fetchImpl: f2, now: evening, dir });
  const post = ensureSocial(s1).posts.at(-1);
  assert.equal(post.kind, 'daily'); assert.equal(post.image, null); assert.ok(post.photoId);
  assert.match(f2.calls[0].body, /DEADPAN/);
  const photo = s1.album.photos.find((x) => x.id === post.photoId);
  assert.equal(photo.shot.view, 'followWork'); assert.equal(photo.diaryId, `photo-${photo.id}`);
  assert.match(photo.caption, /planing a kitchen stud/);
  // held: sync files no approval issue while photo pending
  let issuePosts = 0;
  const gh = async (url, opts = {}) => { if (String(url).endsWith('/issues') && opts.method === 'POST') issuePosts += 1; return { ok: true, json: async () => ({ number: 9 }) }; };
  const held = (await syncSocial(s1, { fetchImpl: gh, env: { GITHUB_TOKEN: 't' }, now: evening, dir })).state;
  assert.equal(issuePosts, 0, 'no approval issue until work photo attaches');
  assert.equal(ensureSocial(held).posts.at(-1).status, 'pending');
  // camera files it gate-passed: attaches, issue filed with the picture
  photo.file = '1.jpg'; photo.quality = { pass: true, width: 1920, height: 1080, bytes: 700000 };
  const out = (await syncSocial(s1, { fetchImpl: gh, env: { GITHUB_TOKEN: 't' }, now: evening, dir })).state;
  assert.equal(ensureSocial(out).posts.at(-1).image, '1.jpg');
  assert.equal(issuePosts, 1);
  // failed photo releases post as text-only, no substitute
  const s2 = structuredClone(s1); const p2 = s2.album.photos.find((x) => x.id === post.photoId);
  p2.file = null; p2.failed = true; ensureSocial(s2).posts.at(-1).image = null;
  const out2 = (await syncSocial(s2, { fetchImpl: gh, env: { GITHUB_TOKEN: 't' }, now: evening, dir })).state;
  assert.equal(ensureSocial(out2).posts.at(-1).photoId, null);
});

import { goalLine } from '../brain/social.mjs';
test('first post is intro+goals superseding pending draft; daily is progress+funny line', async () => {
  const dir = await dirs();
  const f = gemini(good);
  const w = withPhoto(newWorld(noon));
  w.yearGoal = { id: 'garden-feeds-cafe', year: 2026, progress: 1, baseline: { books: 0, earned: 0, sketches: 0, finished: 0 }, milestonesSeen: [] };
  w.social = { posts: [{ id: 1, text: 'old pending draft about chiseling today ok', alt: 'x', image: null, imageDir: null, issue: 23, status: 'pending', createdAt: noon.toISOString() }], nextId: 2, lastDay: '2026-12-27', approved: 0, loop: null };
  const s1 = await draftPost(w, { key: KEY, fetchImpl: f, now: noon, dir });
  const posts = ensureSocial(s1).posts;
  assert.equal(posts[0].status, 'binned', 'pending non-intro superseded');
  assert.equal(posts.at(-1).kind, 'intro');
  assert.match(f.calls[0].body, /FIRST POST/);
  assert.match(f.calls[0].body, /Grow a garden that feeds the café/);
  assert.match(goalLine(w), /progress 1 of 12/);
  // daily after intro approved
  const w2 = structuredClone(s1); w2.social.approved = 1; w2.social.lastDay = null;
  w2.social.posts.at(-1).status = 'posted';
  const f2 = gemini(good);
  const s2 = await draftPost(w2, { key: KEY, fetchImpl: f2, now: new Date('2026-12-28T03:00:00Z'), dir });
  assert.equal(ensureSocial(s2).posts.at(-1).kind, 'daily');
  assert.match(f2.calls[0].body, /progress report \+ one funny thought/);
});

import { eveningSlotMinutes, notableEvents } from '../brain/social.mjs';
test('daily slot is random evening Winnipeg; event posts deduped/capped', async () => {
  for (const d of ['2026-12-28','2026-12-29','2027-01-15']) { const m = eveningSlotMinutes(d); assert.ok(m >= 17*60 && m < 22*60, d); }
  assert.notEqual(eveningSlotMinutes('2026-12-28'), eveningSlotMinutes('2026-12-29'));
  const dir = await dirs(); const evening = new Date('2026-12-28T02:30:00Z'); // 21:30 Winnipeg Dec 27
  const w = newWorld(noon); w.social = { posts: [{ id:1, text:'intro post already posted here ok', alt:'x', image:null, imageDir:null, issue:null, status:'posted', kind:'intro', createdAt:noon.toISOString() }], nextId:2, lastDay:null, approved:1, loop:null, announced:[], lastEventDay:null };
  assert.equal(ensureSocial(await draftPost(w, { key: KEY, fetchImpl: gemini(good), now: noon, dir })).posts.length, 1, 'no daily at noon');
  const s1 = await draftPost(w, { key: KEY, fetchImpl: gemini(good), now: evening, dir });
  assert.equal(ensureSocial(s1).posts.at(-1).kind, 'daily');
  // event: fresh milestone, daily already done, no pending
  const w2 = structuredClone(s1); w2.social.posts.at(-1).status='posted';
  w2.milestones = [{ at: new Date(evening.getTime()+1000).toISOString(), clock:'x', text:'Finished building: Pantry Shelves' }];
  assert.ok(notableEvents(w2).length >= 1);
  const f = gemini({ text:'The pantry shelves stand. Jars now have a wooden home and opinions.', alt:'shelves', loop:'' });
  const s2 = await draftPost(w2, { key: KEY, fetchImpl: f, now: new Date(evening.getTime()+1800000), dir });
  const ev = ensureSocial(s2).posts.at(-1); assert.equal(ev.kind, 'event'); assert.ok(ev.eventKey);
  assert.match(f.calls[0].body, /EVENT POST/);
  const w3 = structuredClone(s2); w3.social.posts.at(-1).status='posted'; w3.social.lastEventDay=null;
  const s3 = await draftPost(w3, { key: KEY, fetchImpl: gemini(good), now: new Date(evening.getTime()+3600000), dir });
  assert.equal(ensureSocial(s3).posts.length, ensureSocial(s2).posts.length, 'announced event never repeats');
});

test('stale intro draft with deleted image is binned; intro waits for verified wide', async () => {
  const dir = await dirs();
  const w = newWorld(noon);
  w.album = { photos: [{ id: 4, caption: 'tree', file: '4.jpg', shot: { key: 'library-tree-v2' }, quality: { pass: true } }], nextId: 7, lastDay: null, todayCount: 0 };
  w.social = { posts: [
    { id: 1, text: 'old chiseling draft text here ok', alt: 'x', image: null, status: 'binned', issue: 23, createdAt: noon.toISOString() },
    { id: 2, text: 'intro with deleted wide image ok', alt: 'candle holder', image: '3.jpg', imageDir: 'album', status: 'pending', kind: 'intro', issue: 24, createdAt: noon.toISOString() },
  ], nextId: 3, lastDay: '2026-12-28', approved: 0, loop: null, announced: [], lastEventDay: null };
  const s = await draftPost(w, { key: KEY, fetchImpl: gemini(good), now: noon, dir });
  assert.equal(ensureSocial(s).posts.find((p) => p.id === 2).status, 'binned');
  assert.equal(ensureSocial(s).posts.length, 2, 'no new intro until verified wide exists');
});
