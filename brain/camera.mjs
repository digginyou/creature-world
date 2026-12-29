// His camera. He owns one. When he decides to take a photo, the brain only RECORDS the wish
// (a caption and where he stands); the photo itself is taken by scripts/photo.mjs, which opens
// the real site in headless Chrome and screenshots his Follow view. Photos land in site/album/.
import { scrub } from './untrusted.mjs';
import { localTime } from './weather.mjs';

export const PHOTOS_PER_DAY = 3;
export const ALBUM_KEPT = 60;
export const MAX_WAITING = 3;
const day = (now) => now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });

export function ensureAlbum(state) {
  const a = state.album && typeof state.album === 'object' ? state.album : {};
  return { photos: a.photos ?? [], nextId: a.nextId ?? 1, lastDay: a.lastDay ?? null, todayCount: a.todayCount ?? 0 };
}

export function photosLeft(state, now) {
  const a = ensureAlbum(state);
  const waiting = a.photos.filter((p) => !p.file && !p.failed).length;
  const today = a.lastDay === day(now) ? a.todayCount : 0;
  return Math.max(0, Math.min(PHOTOS_PER_DAY - today, MAX_WAITING - waiting));
}

export function applyCamera({ state, decision, now = new Date(), log = () => {} }) {
  const asleep = /sleep/i.test(state.now?.activity ?? '');
  const caption = scrub(decision?.photo?.caption, 120);
  if (asleep || caption.length < 4 || photosLeft(state, now) < 1) return state;
  const next = structuredClone(state);
  const a = ensureAlbum(next);
  const t = localTime(now);
  a.photos.push({
    id: a.nextId, caption, takenAt: now.toISOString(), clock: `${t.date} ${t.clock}`,
    location: scrub(next.now?.location, 20), activity: scrub(next.now?.activity, 80), file: null, diaryId: `photo-${a.nextId}`,
  });
  a.nextId += 1;
  a.todayCount = (a.lastDay === day(now) ? a.todayCount : 0) + 1;
  a.lastDay = day(now);
  a.photos = a.photos.slice(-ALBUM_KEPT);
  next.album = a;
  log(`Photo wanted: "${caption}".`);
  return next;
}

// Owner-requested album shots (2026-12-28): real in-world screenshots only, taken by
// scripts/photo.mjs in the runner's Chrome at a named view in daytime preview light.
// Seeded once (idempotent by shot.key); never AI-painted, never counts against his daily photos.
export const MANUAL_SHOTS = [
  { key: 'wide-daytime-v6', caption: 'My home and the park, with Winterpeg behind them. Everything I know, in one look.', location: 'park', activity: 'photographing home, park and Winterpeg', shot: { key: 'wide-daytime-v6', view: 'homeParkWide', preview: 'winter', exposure: 0.42, fog: 0.35 } },
  { key: 'library-tree-v2', caption: 'The Christmas tree in the grand library. It has read more than me and it shows.', location: 'library', activity: 'photographing the library Christmas tree', shot: { key: 'library-tree-v2', view: 'libraryTree', preview: 'winter', season: 'christmas' } },
];
export function seedManualPhotos(state, now = new Date()) {
  const a = ensureAlbum(state);
  const missing = MANUAL_SHOTS.filter((m) => !a.photos.some((ph) => ph.shot?.key === m.key));
  // User 2026-12-28: every album photo so far is unusable except the library
  // tree (barely ok). Delete all rejected wide attempts (v1-v4, ids 1,2,3,5,6),
  // keep ONLY library-tree-v2 until a v5 wide passes the quality gate + viewing.
  const rejected = (ph) => ['wide-daytime', 'library-tree', 'wide-daytime-v2', 'wide-daytime-v3', 'wide-daytime-v4', 'wide-daytime-v5'].includes(ph.shot?.key)
    || ([1, 2, 3, 5, 6].includes(ph.id) && !MANUAL_SHOTS.some((m) => m.key === ph.shot?.key));
  const stale = a.photos.some(rejected);
  const undiarised = a.photos.some((ph) => ph.file && !ph.diaryId); // tree 4.jpg predates diary links
  if (!missing.length && !stale && !undiarised) return state;
  const next = structuredClone(state);
  const na = ensureAlbum(next);
  na.photos = na.photos.filter((ph) => !rejected(ph)); // rejected framing removed; photo.mjs prunes the files
  const t = localTime(now);
  for (const m of missing) {
    na.photos.push({ id: na.nextId, caption: m.caption, takenAt: now.toISOString(), clock: `${t.date} ${t.clock}`, location: m.location, activity: m.activity, file: null, diaryId: `photo-${na.nextId}`, shot: { ...m.shot } });
    na.nextId += 1;
  }
  // backfill diary link + entry for kept photos taken before diary linking (library tree)
  for (const ph of na.photos) {
    if (!ph.file || ph.diaryId) continue;
    ph.diaryId = `photo-${ph.id}`;
    if (!(next.journal ?? []).some((j) => j.id === ph.diaryId)) {
      next.journal = [...(next.journal ?? []), { id: ph.diaryId, photoId: ph.id, at: ph.takenAt ?? now.toISOString(), clock: ph.clock ?? t.date, location: ph.location || 'home', text: `I took a photograph. ${ph.caption}`, weather: next.weather?.summary ?? 'unknown', source: 'camera' }].slice(-400);
    }
  }
  na.photos = na.photos.slice(-ALBUM_KEPT);
  next.album = na;
  return next;
}

export function cameraLines(state, now) {
  const left = photosLeft(state, now);
  const a = ensureAlbum(state);
  const shots = a.photos.filter((p) => p.file).slice(-3).map((p) => `"${p.caption}"`);
  return [
    left > 0
      ? `You own a camera. When something is worth remembering, add "photo": {"caption": "what the picture shows, in your voice, up to 120 characters"} to your answer; it photographs exactly what you can see right now and goes into your album. ${left} photo${left === 1 ? '' : 's'} left today.`
      : 'You have taken all the photos you can for now.',
    shots.length ? `Recent photos in your album: ${shots.join(', ')}.` : '',
  ].filter(Boolean).join('\n');
}
