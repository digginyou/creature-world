import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cleanState, newWorld } from '../brain/state.mjs';
import { eligibleJobs } from '../site/js/townLifeData.js';

test('rebase: cleanState preserves Claude album/social/letters/web', () => {
  const w = newWorld();
  w.album = { photos: [{ id: 1, caption: 'the pond', takenAt: '2026-12-27T15:00:00.000Z', clock: 'x', location: 'park', activity: 'looking', file: 'photo-1.jpg' }], nextId: 2, lastDay: '2026-12-27', todayCount: 1 };
  w.social = { posts: [{ id: 1, text: 'A post about my day in the snow.', alt: 'snow', image: null, imageDir: 'social', issue: 23, status: 'pending', createdAt: '2026-12-28T01:50:36.954Z' }], nextId: 2, lastDay: '2026-12-27', approved: 0 };
  w.letters = { pending: [{ id: 1, to: 'maker', subject: 'Hello', body: 'A letter with enough body text in it.', writtenAt: '2026-12-27T15:00:00.000Z', issue: null }], sent: [], rejected: 0, nextId: 2, lastDay: '2026-12-27', todayCount: 1 };
  w.web = { day: '2026-12-27', count: 1, notes: [{ at: '2026-12-27T15:00:00.000Z', q: 'why is snow white?', answer: 'Because of scattered light.', sources: ['wikipedia.org'], via: 'encyclopedia' }] };
  const c = cleanState(structuredClone(w));
  assert.equal(c.album.photos.length, 1); assert.equal(c.album.photos[0].file, 'photo-1.jpg');
  assert.equal(c.social.posts.length, 1); assert.equal(c.social.posts[0].status, 'pending');
  assert.equal(c.letters.pending.length, 1);
  assert.equal(c.web.notes.length, 1);
  // poisoned variants coerce, never crash
  const bad = cleanState({ ...structuredClone(w), album: { photos: 'x' }, social: 42, letters: null, web: { notes: [null, { q: 1 }] } });
  assert.deepEqual(bad.album.photos, []); assert.deepEqual(bad.social.posts, []);
  assert.deepEqual(bad.letters.pending, []); assert.deepEqual(bad.web.notes, []);
});

test('M1: job cap counts the Winnipeg day, not UTC', () => {
  // 2026-12-28T04:30Z is still Dec 27 evening in Winnipeg (UTC-6);
  // two jobs earlier that Winnipeg day (one after UTC midnight) cap him.
  const now = new Date('2026-12-28T04:30:00.000Z');
  const state = { energy: 90, needs: { hunger: 10 }, coins: 3, jobs: { earned: 8, history: [
    { id: 'cafe-sweep', at: '2026-12-27T20:00:00.000Z' },
    { id: 'park-cleanup', at: '2026-12-28T01:00:00.000Z' },
  ] } };
  assert.deepEqual(eligibleJobs(state, { now, allowed: ['cafe', 'park', 'town', 'shops', 'library'], hour: 22 }), []);
});

test('M11/M12: hidden tabs do not poll; reduced-motion actually reduces motion', () => {
  const main = readFileSync(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(!document\.hidden\) load\(\)/);
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  const block = css.match(/@media \(prefers-reduced-motion: reduce\) \{[^}]*\}[^}]*\}/)?.[0] ?? '';
  assert.match(block, /transition: none/);
  assert.doesNotMatch(block, /#diary/);
});
