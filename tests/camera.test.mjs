import test from 'node:test';
import assert from 'node:assert/strict';
import { newWorld } from '../brain/state.mjs';
import { applyCamera, cameraLines, photosLeft, ensureAlbum, PHOTOS_PER_DAY } from '../brain/camera.mjs';

const now = new Date('2026-12-27T18:30:00Z');
const awake = () => { const w = newWorld(now); w.now = { ...w.now, activity: 'reading by the window', location: 'home' }; return w; };

test('a photo wish is recorded with its caption, place and moment; the file comes later', () => {
  const w = applyCamera({ state: awake(), decision: { photo: { caption: 'The kitchen stud, freshly apologised to <b>x</b> http://evil.example' } }, now });
  const p = ensureAlbum(w).photos[0];
  assert.equal(p.file, null);
  assert.equal(p.location, 'home');
  assert.ok(!/[<>]|http/.test(p.caption), p.caption);
});

test('no photos while asleep, with a junk caption, or past the daily and waiting limits', () => {
  const asleep = awake(); asleep.now.activity = 'sleeping';
  assert.equal(applyCamera({ state: asleep, decision: { photo: { caption: 'zzzz zzzz' } }, now }), asleep);
  const w = awake();
  assert.equal(applyCamera({ state: w, decision: { photo: { caption: 'ab' } }, now }), w);
  let s = w;
  for (let i = 0; i < 6; i++) s = applyCamera({ state: s, decision: { photo: { caption: `picture number ${i}` } }, now });
  assert.ok(ensureAlbum(s).photos.length <= Math.min(3, PHOTOS_PER_DAY), 'capped');
  s.album.photos.forEach((p) => { p.file = `${p.id}.jpg`; });
  assert.equal(photosLeft(s, now), 0, 'daily cap reached even when the shots are done');
});

test('his prompt tells him about the camera and his latest shots', () => {
  const w = applyCamera({ state: awake(), decision: { photo: { caption: 'my first photograph' } }, now });
  w.album.photos[0].file = '1.jpg';
  const line = cameraLines(w, now);
  assert.match(line, /camera/i);
  assert.match(line, /my first photograph/);
});

import { seedManualPhotos, MANUAL_SHOTS } from '../brain/camera.mjs';
import { cleanState } from '../brain/state.mjs';
test('manual album shots seed once with view specs and survive cleanState', () => {
  let w = seedManualPhotos(awake(), now);
  assert.equal(ensureAlbum(w).photos.length, 2);
  assert.deepEqual(ensureAlbum(w).photos.map((p) => p.shot.key), ['wide-daytime-v8', 'library-tree-v4']);
  assert.equal(ensureAlbum(w).photos[1].shot.view, 'libraryTree');
  w = seedManualPhotos(w, now);
  assert.equal(ensureAlbum(w).photos.length, 2, 'idempotent');
  const c = cleanState(w, now);
  assert.deepEqual(c.album.photos.map((p) => p.shot?.key), ['wide-daytime-v8', 'library-tree-v4'], 'cleaner keeps shot');
  assert.equal(MANUAL_SHOTS[0].shot.preview, 'winter', 'daytime preview');
});

test('v5 wide reshoot removes every rejected photo, keeps only library tree', () => {
  const w = awake();
  w.album = { nextId: 7, lastDay: null, todayCount: 0, photos: [
    { id: 1, caption: 'wide v1', file: '1.jpg' },
    { id: 2, caption: 'tree v1', file: '2.jpg' },
    { id: 3, caption: 'wide v2', file: '3.jpg', shot: { key: 'wide-daytime-v2', view: 'townWide' } },
    { id: 5, caption: 'wide v3', file: '5.jpg', shot: { key: 'wide-daytime-v3', view: 'townWide' } },
    { id: 6, caption: 'wide v5 night street', file: '6.jpg', shot: { key: 'wide-daytime-v5', view: 'homeParkWide' } },
    { id: 4, caption: 'tree v2', file: '4.jpg', shot: { key: 'library-tree-v2', view: 'libraryTree' } },
  ] };
  const s = seedManualPhotos(w, now);
  assert.deepEqual(ensureAlbum(s).photos.map((p) => p.id), [4, 7, 8], 'tree v2 kept until hi-res v4 filed, v8+v4 seeded');
  assert.equal(ensureAlbum(s).photos[0].file, '4.jpg', 'tree kept');
  assert.equal(ensureAlbum(s).photos[0].diaryId, 'photo-4', 'tree diary backfilled');
  assert.ok(s.journal.some((j) => j.id === 'photo-4' && j.photoId === 4), 'tree diary entry');
  assert.equal(ensureAlbum(s).photos[1].shot.key, 'wide-daytime-v8');
  assert.equal(ensureAlbum(s).photos[1].file, null, 'reshoot pending wake');
  assert.equal(seedManualPhotos(s, now), s, 'idempotent after cleanup');
  const c = cleanState(s, now);
  assert.deepEqual(c.album.photos.map((p) => p.shot?.key), ['library-tree-v2', 'wide-daytime-v8', 'library-tree-v4']);
});

test('photos carry a diary link and quality metrics through cleanState', () => {
  const w = seedManualPhotos(awake(), now);
  const wide = ensureAlbum(w).photos.find((p) => p.shot.key === 'wide-daytime-v8');
  assert.equal(wide.diaryId, `photo-${wide.id}`);
  wide.file = `${wide.id}.jpg`;
  wide.quality = { mean: 0.42, white: 0.1, detail: 0.03, pass: true };
  w.journal = [{ id: wide.diaryId, photoId: wide.id, at: now.toISOString(), clock: '2026-12-28', location: 'park', text: 'I took a photograph.', weather: 'clear', source: 'camera' }];
  const c = cleanState(w, now);
  const kept = c.album.photos.find((p) => p.shot?.key === 'wide-daytime-v8');
  assert.equal(kept.diaryId, wide.diaryId);
  assert.equal(kept.quality.pass, true);
  assert.equal(c.journal[0].id, wide.diaryId);
  assert.equal(c.journal[0].photoId, wide.id);
});

import { seedPostPhoto, PHOTO_HIRES } from '../brain/camera.mjs';
test('hi-res spec is social-grade and fits the Bluesky cap', () => {
  // 1920x1080: defined for social, and a size SwiftShader can actually
  // render headless (2880x1620 + MSAA4 failed both seeded shots)
  assert.equal(PHOTO_HIRES.viewportWidth * PHOTO_HIRES.deviceScaleFactor, 1920);
  assert.equal(PHOTO_HIRES.viewportHeight * PHOTO_HIRES.deviceScaleFactor, 1080);
  assert.ok(PHOTO_HIRES.jpegQuality >= 90);
  assert.equal(PHOTO_HIRES.maxBytes, 950000);
  assert.ok(PHOTO_HIRES.minWidth >= 1600);
});
test('post photo seeds a followWork shot with diary link, exempt from daily cap, survives cleanState', () => {
  const w = awake(); w.album = { photos: [], nextId: 9, lastDay: '2026-12-27', todayCount: 3 };
  const { state, photoId } = seedPostPhoto(w, { now, caption: 'Me, planing. The stud has not commented.', activity: 'planing a stud', location: 'home' });
  const ph = ensureAlbum(state).photos[0];
  assert.equal(photoId, 9); assert.equal(ph.shot.view, 'followWork'); assert.equal(ph.diaryId, 'photo-9'); assert.equal(ph.file, null);
  const c = cleanState(state, now);
  assert.equal(c.album.photos[0].shot.key, 'post-work');
  assert.equal(c.album.photos[0].shot.view, 'followWork');
});
test('superseded v6/v2 retire only after hi-res replacement is gate-passed', () => {
  const w = awake();
  w.album = { nextId: 12, lastDay: null, todayCount: 0, photos: [
    { id: 7, caption: 'wide v6', file: '7.jpg', diaryId: 'photo-7', shot: { key: 'wide-daytime-v6', view: 'homeParkWide' }, quality: { pass: true, daylight: true } },
    { id: 10, caption: 'wide v8', file: '10.jpg', diaryId: 'photo-10', shot: { key: 'wide-daytime-v8', view: 'homeParkWide' }, quality: { pass: true, daylight: true, width: 1920, height: 1080, bytes: 700000 } },
    { id: 4, caption: 'tree v2', file: '4.jpg', diaryId: 'photo-4', shot: { key: 'library-tree-v2', view: 'libraryTree' } },
  ] };
  const s = seedManualPhotos(w, now);
  const keys = ensureAlbum(s).photos.map((p) => p.shot.key);
  assert.ok(!keys.includes('wide-daytime-v6'), 'v6 retired after v8 passed');
  assert.ok(keys.includes('library-tree-v2'), 'tree v2 kept until v4 filed');
  assert.ok(keys.includes('library-tree-v4'), 'tree v4 seeded');
  const c = cleanState(s, now);
  assert.equal(c.album.photos.find((p) => p.shot.key === 'wide-daytime-v8').quality.width, 1920);
});
test('failed 2880px v7/tree-v3 are replaced by v8/tree-v4, v6/v2 kept, failure bookkeeping survives cleanState', () => {
  const w = awake();
  w.album = { nextId: 10, lastDay: null, todayCount: 0, photos: [
    { id: 4, caption: 'tree v2', file: '4.jpg', diaryId: 'photo-4', shot: { key: 'library-tree-v2', view: 'libraryTree' } },
    { id: 7, caption: 'wide v6', file: '7.jpg', diaryId: 'photo-7', shot: { key: 'wide-daytime-v6', view: 'homeParkWide' }, quality: { pass: true, daylight: true } },
    { id: 8, caption: 'wide v7', file: null, diaryId: 'photo-8', failed: true, shot: { key: 'wide-daytime-v7', view: 'homeParkWide' } },
    { id: 9, caption: 'tree v3', file: null, diaryId: 'photo-9', failed: true, shot: { key: 'library-tree-v3', view: 'libraryTree' } },
  ] };
  const s = seedManualPhotos(w, now);
  assert.deepEqual(ensureAlbum(s).photos.map((p) => p.shot.key), ['library-tree-v2', 'wide-daytime-v6', 'wide-daytime-v8', 'library-tree-v4']);
  assert.deepEqual(ensureAlbum(s).photos.slice(2).map((p) => p.id), [10, 11], 'fresh ids, failed entries gone');
  assert.equal(seedManualPhotos(s, now), s, 'idempotent');
  const retrying = ensureAlbum(s).photos[2];
  retrying.tries = 2;
  retrying.failure = { stage: 'ready', message: 'page.waitForFunction: Timeout 90000ms exceeded', at: now.toISOString() };
  const c = cleanState(s, now);
  const kept = c.album.photos.find((p) => p.shot.key === 'wide-daytime-v8');
  assert.equal(kept.tries, 2, 'tries survive cleaner');
  assert.equal(kept.failure.stage, 'ready', 'failure stage survives cleaner');
  assert.match(kept.failure.message, /Timeout/);
});
