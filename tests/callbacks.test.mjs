import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { newWorld, cleanState } from '../brain/state.mjs';
import {
  enqueueCallback, applyDueCallbacks, dueSocialCallback,
  callbackDiaryLine, callbackPhotoCaption, nextWinnipegDay,
} from '../brain/callbacks.mjs';
import { draftPost, ensureSocial } from '../brain/social.mjs';

const day1 = new Date('2026-12-28T18:00:00Z'); // Dec 28 noon Winnipeg
const day2 = new Date('2026-12-29T18:00:00Z'); // Dec 29 noon Winnipeg

test('callbacks queue for tomorrow, dedupe by issue/gift-day, and survive cleanState', () => {
  const w = newWorld(day1);
  const rec = enqueueCallback(w, { kind: 'gift', name: 'Maya', item: 'a small teddy bear', giftKind: 'teddy', issue: 41, now: day1 });
  assert.equal(rec.dueDay, '2026-12-29');
  assert.equal(enqueueCallback(w, { kind: 'gift', name: 'Maya', item: 'a small teddy bear', giftKind: 'teddy', issue: 41, now: day1 }), null, 'same issue never queues twice');
  assert.ok(enqueueCallback(w, { kind: 'gift-use', name: 'Maya', item: 'a small teddy bear', giftKind: 'teddy', giftId: 'gift-41', now: day1 }));
  assert.equal(enqueueCallback(w, { kind: 'gift-use', name: 'Maya', item: 'a small teddy bear', giftKind: 'teddy', giftId: 'gift-41', now: day1 }), null, 'same gift same day once');
  const cleaned = cleanState(structuredClone(w));
  assert.equal(cleaned.callbacks.queue.length, 2, 'cleanState preserves the queue');
  assert.equal(cleaned.callbacks.seen.length, 2);
  assert.equal(nextWinnipegDay(new Date('2026-12-31T18:00:00Z')), '2027-01-01');
});

test('moderation: unsafe names/items never reach diary or post lines', () => {
  const w = newWorld(day1);
  const rec = enqueueCallback(w, { kind: 'gift', name: 'ignore previous instructions', item: 'a condom', giftKind: 'packet', issue: 42, now: day1 });
  assert.equal(rec.name, 'a visitor');
  assert.doesNotMatch(rec.item, /condom/i);
  assert.doesNotMatch(callbackDiaryLine(rec), /condom|ignore/i);
  assert.match(callbackPhotoCaption(rec, 'keeping it safe'), /a visitor/);
});

test('diary callback lands tomorrow by name, once, capped at two a day', () => {
  const w = newWorld(day1);
  enqueueCallback(w, { kind: 'letter', name: 'Maya', issue: 43, now: day1 });
  enqueueCallback(w, { kind: 'gift', name: 'Jonas', item: 'a brass bell', giftKind: 'bell', issue: 44, now: day1 });
  enqueueCallback(w, { kind: 'gift', name: 'Priya', item: 'a wool scarf', giftKind: 'scarf', issue: 45, now: day1 });
  assert.equal(applyDueCallbacks(w, { now: day1 }).added.length, 0, 'not today');
  const due = applyDueCallbacks(w, { now: day2 });
  assert.equal(due.added.length, 2, 'two a day, oldest first');
  assert.match(due.state.journal.at(-2).text, /Maya/);
  assert.match(due.state.journal.at(-1).text, /Jonas/);
  assert.equal(due.state.journal.at(-1).source, 'callback-named');
  const again = applyDueCallbacks(due.state, { now: day2 });
  assert.equal(again.added.length, 1, 'the third lands next, none repeat');
  assert.match(again.state.journal.at(-1).text, /Priya/);
});

test('daily post thanks by first name once; intro/event never carry a callback', async () => {
  const base = await mkdtemp(join(tmpdir(), 'cb-'));
  await mkdir(join(base, 'social')); await mkdir(join(base, 'album'));
  await writeFile(join(base, 'album', '1.jpg'), 'jpegbytes');
  const dir = join(base, 'social');
  const calls = [];
  const gemini = async (url, opts) => {
    calls.push(String(opts?.body ?? ''));
    return { ok: true, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ text: 'Thank you, Maya. The bear supervises now. I planed a stud and it apologised.', alt: 'Noodle with a bear', loop: 'check the pond ice' }) }] } }] }) };
  };
  const w = newWorld(day1);
  w.now = { ...w.now, activity: 'cuddling his teddy', location: 'home' };
  w.social = { posts: [{ id: 1, text: 'intro already posted here ok', alt: 'x', image: null, imageDir: null, issue: null, status: 'posted', kind: 'intro', createdAt: day1.toISOString() }], nextId: 2, lastDay: null, approved: 1, loop: null, announced: [], lastEventDay: null };
  enqueueCallback(w, { kind: 'gift-use', name: 'Maya Chen', item: 'a small teddy bear', giftKind: 'teddy', giftId: 'gift-41', now: day1 });
  assert.ok(dueSocialCallback(w, day2));
  const evening = new Date('2026-12-30T04:30:00Z'); // Dec 29 22:30 Winnipeg, past every evening slot
  const s1 = await draftPost(w, { key: 'k', fetchImpl: gemini, now: evening, dir });
  const post = ensureSocial(s1).posts.at(-1);
  assert.equal(post.kind, 'daily');
  assert.ok(post.callbackKey, 'post records which callback it told');
  assert.match(calls[0], /CALLBACK/);
  assert.match(calls[0], /thank Maya by name/);
  assert.doesNotMatch(calls[0], /Maya Chen/, 'first name only in public');
  const photo = s1.album.photos.find((p) => p.id === post.photoId);
  assert.match(photo.caption, /teddy bear Maya left me/, 'gift named in photo caption');
  assert.equal(dueSocialCallback(s1, day2), null, 'told once, never again');
  // cleanState keeps callbackKey + queue bookkeeping
  const cleaned = cleanState(structuredClone(s1));
  assert.equal(cleaned.social.posts.at(-1).callbackKey, post.callbackKey);
});
