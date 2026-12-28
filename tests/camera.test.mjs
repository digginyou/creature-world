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
  assert.deepEqual(ensureAlbum(w).photos.map((p) => p.shot.key), ['wide-daytime-v4', 'library-tree-v2']);
  assert.equal(ensureAlbum(w).photos[1].shot.view, 'libraryTree');
  w = seedManualPhotos(w, now);
  assert.equal(ensureAlbum(w).photos.length, 2, 'idempotent');
  const c = cleanState(w, now);
  assert.deepEqual(c.album.photos.map((p) => p.shot?.key), ['wide-daytime-v4', 'library-tree-v2'], 'cleaner keeps shot');
  assert.equal(MANUAL_SHOTS[0].shot.preview, 'winter', 'daytime preview');
});

test('v4 wide reshoot removes rejected v1 pair + v2/v3 wide, keeps library tree', () => {
  const w = awake();
  w.album = { nextId: 6, lastDay: null, todayCount: 0, photos: [
    { id: 1, caption: 'wide v1', file: '1.jpg' },
    { id: 2, caption: 'tree v1', file: '2.jpg' },
    { id: 3, caption: 'wide v2', file: '3.jpg', shot: { key: 'wide-daytime-v2', view: 'townWide' } },
    { id: 5, caption: 'wide v3', file: '5.jpg', shot: { key: 'wide-daytime-v3', view: 'townWide' } },
    { id: 4, caption: 'tree v2', file: '4.jpg', shot: { key: 'library-tree-v2', view: 'libraryTree' } },
  ] };
  const s = seedManualPhotos(w, now);
  assert.deepEqual(ensureAlbum(s).photos.map((p) => p.id), [4, 6]);
  assert.equal(ensureAlbum(s).photos[0].file, '4.jpg', 'tree kept');
  assert.equal(ensureAlbum(s).photos[1].shot.key, 'wide-daytime-v4');
  assert.equal(ensureAlbum(s).photos[1].file, null, 'reshoot pending wake');
  assert.equal(seedManualPhotos(s, now), s, 'idempotent after cleanup');
  const c = cleanState(s, now);
  assert.deepEqual(c.album.photos.map((p) => p.shot?.key), ['library-tree-v2', 'wide-daytime-v4']);
});
