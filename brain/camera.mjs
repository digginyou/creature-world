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
    location: scrub(next.now?.location, 20), activity: scrub(next.now?.activity, 80), file: null,
  });
  a.nextId += 1;
  a.todayCount = (a.lastDay === day(now) ? a.todayCount : 0) + 1;
  a.lastDay = day(now);
  a.photos = a.photos.slice(-ALBUM_KEPT);
  next.album = a;
  log(`Photo wanted: "${caption}".`);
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
