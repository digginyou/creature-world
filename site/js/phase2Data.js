// Phase 2 (Dec 25): weekly rhythm, keeper friendships, home
// projects. Pure data + pure transitions shared by brain, page, tests.
// Rhythm is soft: needs/personality always override; an event is an
// invitation once a week, never a timetable he must obey.

import { KEEPERS, KEEPER_IDS, cleanKeepers } from './townLifeData.js?v=20261225h';

// day: 0 Sunday .. 6 Saturday (JS getDay)
export const WEEK = [
  { day: 0, id: 'rest-sunday', title: 'Rest Sunday', location: 'home', window: [9, 17], keeper: null,
    notice: 'SUN: rest. Porch sitting encouraged.', activity: 'resting on the porch, doing nothing on purpose',
    thought: 'Sunday. The town exhales and so do I. Doing nothing, but doing it properly, with a blanket.',
    say: 'Resting. Professionally.' },
  { day: 1, id: 'bakery-deliveries', title: 'Bakery delivery morning', location: 'town', window: [7, 12], keeper: 'petra',
    notice: 'MON: bakery deliveries. Petra needs small hands.', activity: 'helping Petra with the delivery round',
    thought: 'Monday buns must travel and Petra trusts my long arms. The box is warm. I am a vehicle of joy.',
    say: 'Buns aboard! Mind the corners!' },
  { day: 2, id: 'story-hour', title: 'Library story hour', location: 'library', window: [10, 13], keeper: null,
    notice: 'TUE: story hour, grand library loft.', activity: 'listening at library story hour',
    thought: 'Story hour in the loft. Someone else reads and I just get to be the audience. Luxury. My ears applaud quietly.',
    say: 'Shh. Story time. Best time.' },
  { day: 3, id: 'cafe-special', title: "Mabel's Wednesday special", location: 'town', window: [9, 15], keeper: 'mabel',
    notice: "WED: Mabel's special. Soup of mystery.", activity: "trying Mabel's Wednesday special",
    thought: 'Wednesday special at Mabel’s. She will not say what is in it. I respect a soup with secrets.',
    say: 'One special, please, Mabel!' },
  { day: 4, id: 'shop-deliveries', title: 'Shop delivery day', location: 'shops', window: [9, 16], keeper: 'walter',
    notice: 'THU: shop deliveries. Boxes everywhere.', activity: 'helping unpack the shop deliveries',
    thought: 'Delivery day. Crates at every counter and keepers pretending not to be excited. I carried a box. It carried me, emotionally.',
    say: 'Delivery day! Boxes! Labels!' },
  { day: 5, id: 'market-day', title: 'Market day', location: 'town', window: [9, 17], keeper: 'june',
    notice: 'FRI: market day, Market Street.', activity: 'browsing the Friday market stalls',
    thought: 'Market day. Every stall is showing off and June has opinions about every cabbage. I have smelled everything twice.',
    say: 'Market day! Smell that!' },
  { day: 6, id: 'park-cleanup', title: 'Park cleanup', location: 'park', window: [9, 14], keeper: null,
    notice: 'SAT: park cleanup, then pond sitting.', activity: 'joining the Saturday park cleanup',
    thought: 'Saturday cleanup at the park. Litter fears us. Afterwards the pond and I sit like old friends who tidied.',
    say: 'Tidy park, tidy Saturday.' },
];
export const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const rhythmForDay = (day) => WEEK.find((e) => e.day === ((day % 7) + 7) % 7) ?? WEEK[0];
export function weekdayIndex(time) {
  if (!time) return new Date().getDay();
  if (Number.isFinite(time.dayOfWeek)) return time.dayOfWeek;
  const i = DAY_NAMES.findIndex((d) => d.toLowerCase() === String(time.weekday ?? '').toLowerCase());
  return i >= 0 ? i : new Date().getDay();
}
export const weekView = (today = new Date().getDay()) =>
  [...WEEK].sort((a, b) => ((a.day - today + 7) % 7) - ((b.day - today + 7) % 7))
    .map((e) => ({ ...e, dayName: DAY_NAMES[e.day], today: e.day === today }));

export function cleanRhythm(raw) {
  const done = raw?.done && typeof raw.done === 'object' ? raw.done : {};
  return { done: Object.fromEntries(Object.entries(done).filter(([k, v]) => WEEK.some((e) => e.id === k) && typeof v === 'string')) };
}
// Soft suggestion: null when needs win (hungry/tired), outside the
// window, already done this week, place unreachable, or chance says
// today is his own. Personality leans sociable/tidy toward events.
export function rhythmSuggestion(state, { allowed = [], hour = 12, time = null, now = new Date(), rand = Math.random } = {}) {
  const event = rhythmForDay(weekdayIndex(time ?? { dayOfWeek: now.getDay() }));
  if (!allowed.includes(event.location)) return null;
  if (hour < event.window[0] || hour >= event.window[1]) return null;
  if ((state.needs?.hunger ?? 0) >= 72 || (state.energy ?? 80) < 30) return null;
  const doneAt = cleanRhythm(state.rhythm).done[event.id];
  if (doneAt && now - new Date(doneAt) < 6 * 86400e3) return null;
  const traits = state.personality?.traits ?? {};
  const appetite = 0.35 + ((traits.sociability ?? 50) + (traits.tidiness ?? 50)) / 400; // 0.35..0.85
  if (rand() >= appetite) return null;
  return event;
}
export function recordRhythm(next, eventId, stamp) {
  if (!WEEK.some((e) => e.id === eventId)) return null;
  next.rhythm = cleanRhythm(next.rhythm);
  next.rhythm.done[eventId] = stamp;
  return eventId;
}

// ---- friendships -----------------------------------------------------------
export const FRIENDSHIP_TIERS = [
  { min: 70, label: 'dear friend' }, { min: 45, label: 'good friend' },
  { min: 25, label: 'friend' }, { min: 12, label: 'regular' },
  { min: 1, label: 'acquaintance' }, { min: 0, label: 'not met yet' },
];
export const friendshipTier = (mem) =>
  FRIENDSHIP_TIERS.find((t) => (mem?.familiarity ?? 0) >= t.min).label;

export const FAVOURS = {
  mabel: 'carrying Mabel’s soup pot to the back shelf',
  petra: 'folding bakery boxes for Petra',
  walter: 'holding the other end of Walter’s plank',
  june: 'watering June’s seedlings while she eats lunch',
  ellis: 'sharpening Ellis’s pencils, all of them',
};
export const KEEPER_JOKES = {
  mabel: 'Mabel called me her favourite regular. I tipped in compliments.',
  petra: 'Petra says I am crumb-certified now. There is no certificate. Yet.',
  walter: 'Walter measured me for a shelf. I fit. We both pretended that was normal.',
  june: 'June says my ears are excellent shade for seedlings. Flattering and true.',
  ellis: 'Ellis shelved me under “local interest” for one whole minute.',
};
export const KEEPER_GIFTS = { // small things, occasionally, both ways
  mabel: 'a wrapped biscuit from Mabel', petra: 'the crispy corner bun from Petra',
  walter: 'a brass screw from Walter, for luck', june: 'a seed packet from June',
  ellis: 'a stub of the good pencil from Ellis',
};
const daysSince = (iso, now) => (iso ? (now - new Date(iso)) / 86400e3 : Infinity);

// One friendship beat with a keeper he is actually visiting. Bounded:
// favour at most every 3 days per keeper, gift exchange weekly,
// joke callbacks only once they are friends. Returns a record or null.
export function friendshipBeat(next, keeperId, { now = new Date(), stamp = null, rand = Math.random } = {}) {
  if (!KEEPERS[keeperId]) return null;
  next.keepers = cleanKeepers(next.keepers);
  const mem = next.keepers[keeperId];
  if (mem.lastItem) mem.preference = mem.lastItem; // remembered preference
  const at = stamp ?? now.toISOString();
  if (mem.familiarity >= 25 && daysSince(mem.lastFavourAt, now) >= 3 && rand() < 0.5) {
    mem.favours += 1; mem.lastFavourAt = at;
    mem.familiarity = Math.min(100, mem.familiarity + 5);
    return { kind: 'favour', keeper: keeperId, text: FAVOURS[keeperId], at };
  }
  if (mem.familiarity >= 45 && daysSince(mem.lastGiftAt, now) >= 7 && rand() < 0.4) {
    mem.giftsReceived += 1; mem.lastGiftAt = at;
    mem.familiarity = Math.min(100, mem.familiarity + 4);
    return { kind: 'gift', keeper: keeperId, text: KEEPER_GIFTS[keeperId], at };
  }
  if (mem.familiarity >= 25 && rand() < 0.35) {
    mem.sharedJokes += 1;
    return { kind: 'joke', keeper: keeperId, text: KEEPER_JOKES[keeperId], at };
  }
  return null;
}
export const friendsView = (state) => {
  const keepers = cleanKeepers(state.keepers);
  return KEEPER_IDS.map((id) => ({
    id, name: KEEPERS[id].name, place: KEEPERS[id].place,
    tier: friendshipTier(keepers[id]), ...keepers[id],
  })).sort((a, b) => b.familiarity - a.familiarity);
};

// ---- home projects ---------------------------------------------------------
// Multi-day realistic projects, one at a time, built in stages at
// home/garden/workbench from shop materials; finished thing is
// placed and used. Kinds match growth.STRUCTURES + structures.js.
export const HOME_PROJECTS = {
  'garden-bed': { label: 'Raised garden bed', zone: 'garden', needs: { plank: 3, soil: 1, seeds: 1 },
    stages: ['measuring the sunny corner', 'sawing the bed boards', 'joining the frame', 'filling it with soil', 'planting the first row'],
    use: 'grows his vegetables in it', idea: 'a raised garden bed in the sunny corner' },
  bookshelf: { label: 'Bookshelf', zone: 'home', needs: { plank: 3, screws: 1, sandpaper: 1 },
    stages: ['measuring the wall', 'sawing the shelves', 'joining the frame', 'sanding it smooth', 'shelving the books'],
    use: 'holds his books by the fireplace', idea: 'a bookshelf for the cottage wall' },
  birdhouse: { label: 'Birdhouse', zone: 'garden', needs: { plank: 2, nails: 1 },
    stages: ['measuring the panels', 'sawing the walls', 'joining the box', 'fitting the roof', 'hanging it on the post'],
    use: 'a chickadee lives in it', idea: 'a birdhouse on a post' },
  quilt: { label: 'Patchwork quilt', zone: 'home', needs: { fabric: 2, string: 1 },
    stages: ['choosing the patches', 'cutting the squares', 'stitching the rows', 'quilting the layers', 'binding the edges'],
    use: 'sleeps under it', idea: 'a patchwork quilt for the bed' },
  'pantry-shelves': { label: 'Pantry shelves', zone: 'home', needs: { plank: 2, screws: 1, labels: 1 },
    stages: ['measuring the pantry wall', 'sawing the boards', 'fixing the brackets', 'levelling the shelves', 'labelling the jars'],
    use: 'keeps his jars in rows', idea: 'pantry shelves with labelled jars' },
  'porch-repair': { label: 'Porch repair', zone: 'home', needs: { plank: 2, nails: 1, paint: 1 },
    stages: ['finding the loose boards', 'prying up the worst one', 'fitting new boards', 'nailing them down', 'painting the porch'],
    use: 'sits on the porch again', idea: 'repairing the loose porch boards' },
};
export const HOME_PROJECT_IDS = Object.keys(HOME_PROJECTS);
export const isHomeProject = (kind) => HOME_PROJECT_IDS.includes(kind);
export const activeHomeProject = (state) =>
  (state.projects ?? []).find((p) => !p.doneAt && isHomeProject(p.builds)) ?? null;
export function projectStage(kind, progress) {
  const stages = HOME_PROJECTS[kind]?.stages ?? ['working on it'];
  const i = Math.min(stages.length - 1, Math.floor(Math.max(0, Math.min(100, progress)) / 100 * stages.length));
  return { index: i, total: stages.length, label: progress >= 100 ? 'finished' : stages[i] };
}
// Pick the next home project: none while one is active (one at a
// time), never repeats a finished kind, personality leans the pick.
export function chooseHomeProject(state, { rand = Math.random } = {}) {
  if (activeHomeProject(state)) return null;
  const taken = new Set([...(state.structures ?? []).map((s) => s.kind),
    ...(state.projects ?? []).filter((p) => !p.doneAt).map((p) => p.builds)]);
  const free = HOME_PROJECT_IDS.filter((k) => !taken.has(k));
  if (!free.length) return null;
  const traits = state.personality?.traits ?? {};
  const score = (k) => rand()
    + (k === 'garden-bed' || k === 'birdhouse' ? (traits.bravery ?? 50) / 200 : 0)
    + (k === 'bookshelf' || k === 'pantry-shelves' ? (traits.tidiness ?? 50) / 200 : 0)
    + (k === 'quilt' ? (traits.sentimentality ?? 50) / 200 : 0);
  return free.sort((a, b) => score(b) - score(a))[0];
}
