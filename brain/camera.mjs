// His camera. He owns one. When he decides to take a photo, the brain only RECORDS the wish
// (a caption and where he stands); the photo itself is taken by scripts/photo.mjs, which opens
// the real site in headless Chrome and screenshots his Follow view. Photos land in site/album/.
import { scrub } from './untrusted.mjs';
import { localTime } from './weather.mjs';

export const PHOTOS_PER_DAY = 3;
export const ALBUM_KEPT = 60;
export const MAX_WAITING = 3;
// Hi-res capture spec (2026-12-28, user: wide shot nice but low quality,
// make it defined/high-resolution for social media; revised 2026-12-29
// after both 2880x1620 shots failed headless: 1920x1080 at DSF 1.5 +
// MSAA4 + doubled shadows was ~20x the sample work of the proven
// 1280x720 capture in SwiftShader and never filed). 1920x1080 at
// deviceScaleFactor 1 = 2.25x the proven pixels, JPEG 92 with mild
// unsharp masking, stepped down only if over Bluesky's 950KB blob cap
// (brain/bluesky.mjs), never below 1600 wide.
// 1600x900 (2026-12-29 evening): 1920x1080 in SwiftShader timed out at
// screenshot (wide v9) and ready (tree v5), 3 tries each, no file. 1600 is
// still 1.56x the pixels of the soft 1280x720 wide the user approved for
// composition, at JPEG 92 + unsharp; photo.mjs also freezes the frame loop
// before capture so the compositor is not competing with rAF.
export const PHOTO_HIRES = { viewportWidth: 1600, viewportHeight: 900, deviceScaleFactor: 1, jpegQuality: 92, maxBytes: 950_000, minWidth: 1280 };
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
  // v10/tree-v6: same framing, reseeded after v9/tree-v5 failed 3 tries each
  // at 1920x1080 (ids 26/27, screenshot + ready timeouts, 2026-12-29 evening);
  // failed entries otherwise block reseeding forever (key present = not missing)
  // after the 2880x1620 v7/tree-v3 attempts failed headless (ids 8/9,
  // failed:true, no file). The v6/v2 files stay in the album until
  // their replacement is filed and gate-passed, then seedManualPhotos
  // retires them (never a gap).
  { key: 'wide-daytime-v10', caption: 'My home and the park, with Winterpeg behind them. Everything I know, in one look.', location: 'park', activity: 'photographing home, park and Winterpeg', shot: { key: 'wide-daytime-v10', view: 'homeParkWide', preview: 'winter', exposure: 0.42, fog: 0.35 } },
  { key: 'library-tree-v6', caption: 'The Christmas tree in the grand library. It has read more than me and it shows.', location: 'library', activity: 'photographing the library Christmas tree', shot: { key: 'library-tree-v6', view: 'libraryTree', preview: 'winter', season: 'christmas' } },
];
const SUPERSEDED = { 'wide-daytime-v6': 'wide-daytime-v10', 'library-tree-v2': 'library-tree-v6' };
// A photo carrying a manual shot's exact caption+activity IS that manual
// shot, whatever its shot field says. 2026-12-29: cleanState's stale
// shot.key whitelist stripped shot from ids 12-17, so they were shot as
// Follow frames and filed under wide/tree captions, reseeding every
// wake. scripts/photo.mjs fails closed on these (never files a Follow
// frame as wide/tree); seedManualPhotos removes and reseeds them.
export function manualShotFor(ph) {
  return MANUAL_SHOTS.find((m) => ph?.caption === m.caption && ph?.activity === m.activity) ?? null;
}
export function manualShotSpecOk(ph) {
  const m = manualShotFor(ph);
  if (!m) return true; // ordinary / post photo: no manual spec to prove
  return ph.shot?.key === m.key && ph.shot?.view === m.shot.view && ph.shot?.preview === m.shot.preview;
}
export function seedManualPhotos(state, now = new Date()) {
  const a = ensureAlbum(state);
  const missing = MANUAL_SHOTS.filter((m) => !a.photos.some((ph) => ph.shot?.key === m.key));
  // User 2026-12-28: every album photo so far is unusable except the library
  // tree (barely ok). Delete all rejected wide attempts (v1-v4, ids 1,2,3,5,6),
  // keep ONLY library-tree-v2 until a v5 wide passes the quality gate + viewing.
  const replaced = (ph) => SUPERSEDED[ph.shot?.key] && a.photos.some((x) => x.shot?.key === SUPERSEDED[ph.shot.key] && x.file && x.quality?.pass === true);
  // mislabeled manual entries: manual caption+activity but shot missing
  // or not the current/superseded key (ids 12-17, shot stripped by the
  // cleaner). Superseded v6/v2 share the captions and stay until their
  // replacement gate-passes (replaced() above) — never a gap.
  const mislabeled = (ph) => !!manualShotFor(ph)
    && !MANUAL_SHOTS.some((m) => m.key === ph.shot?.key) && !SUPERSEDED[ph.shot?.key];
  // duplicate seeds of the same current key: keep the gate-passed filed
  // one if any, else the first; drop the rest so wakes stop multiplying
  const duplicate = (ph) => {
    if (!MANUAL_SHOTS.some((m) => m.key === ph.shot?.key)) return false;
    const best = a.photos.filter((x) => x.shot?.key === ph.shot.key)
      .sort((x, y) => (Number(!!y.file && y.quality?.pass === true) - Number(!!x.file && x.quality?.pass === true)) || (x.id - y.id))[0];
    return ph.id !== best.id; // by id: rejected() also runs on the cloned album
  };
  const rejected = (ph) => ['wide-daytime', 'library-tree', 'wide-daytime-v2', 'wide-daytime-v3', 'wide-daytime-v4', 'wide-daytime-v5'].includes(ph.shot?.key)
    || (['wide-daytime-v7', 'library-tree-v3', 'wide-daytime-v8', 'library-tree-v4', 'wide-daytime-v9', 'library-tree-v5'].includes(ph.shot?.key) && !ph.file) // hi-res attempts that never filed; v10/tree-v6 replace them
    || replaced(ph)
    || mislabeled(ph)
    || duplicate(ph)
    || ([1, 2, 3, 5, 6].includes(ph.id) && !MANUAL_SHOTS.some((m) => m.key === ph.shot?.key) && !SUPERSEDED[ph.shot?.key]);
  const stale = a.photos.some(rejected);
  const undiarised = a.photos.some((ph) => ph.file && !ph.diaryId); // tree 4.jpg predates diary links
  if (!missing.length && !stale && !undiarised) return state;
  const next = structuredClone(state);
  const na = ensureAlbum(next);
  const removedDiaryIds = new Set(na.photos.filter(rejected).map((ph) => ph.diaryId).filter(Boolean));
  na.photos = na.photos.filter((ph) => !rejected(ph)); // rejected framing removed; photo.mjs prunes the files
  // their diary entries go too, or the diary keeps wide/tree captions
  // pointing at deleted mislabeled photos (ids 14-17)
  if (removedDiaryIds.size && Array.isArray(next.journal)) {
    next.journal = next.journal.filter((j) => !removedDiaryIds.has(j.id));
  }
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

// Post photo (2026-12-28, user: when he posts, snap a picture of whatever
// he is working on). Seeded at draft time; scripts/photo.mjs shoots his
// Follow view the same wake (framing follows his activity/workpiece), the
// quality gate applies, diary/date link is written on capture like every
// album photo, and social.mjs holds the draft until the file attaches.
// Exempt from his 3/day camera cap like owner shots; one per post.
export function seedPostPhoto(state, { now = new Date(), caption, activity, location } = {}) {
  const next = structuredClone(state);
  const a = ensureAlbum(next);
  const t = localTime(now);
  const photo = {
    id: a.nextId, caption: scrub(caption, 120) || 'Me, working. The work has not commented.',
    takenAt: now.toISOString(), clock: `${t.date} ${t.clock}`,
    location: scrub(location, 20), activity: scrub(activity, 80), file: null,
    diaryId: `photo-${a.nextId}`, shot: { key: 'post-work', view: 'followWork' },
  };
  a.photos.push(photo);
  a.nextId += 1;
  a.photos = a.photos.slice(-ALBUM_KEPT);
  next.album = a;
  return { state: next, photoId: photo.id };
}
