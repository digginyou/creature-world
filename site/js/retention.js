// Retention (Dec 29): the first minute, the map, and his quotable
// lines — pure data + pure helpers, shared by the page and the tests
// like shopData.js. Nothing here needs an account, and nothing here
// changes Noodle: it only remembers what THIS visitor has done
// (localStorage), so a first visit has one small thing to do and a
// reason to come back tomorrow.
import { SHOPS, inShopInterior, shopDoor } from './shopData.js?v=20270101b';
import { VENUES, inVenue, venueDoor } from './townLifeData.js?v=20270101b';
import { WONDER_LINES } from './expression.js?v=20270101b';

export const FIRST_VISIT_KEY = 'cw-first-visit-v2';
export const SMALL_THING_KEY = 'cw-small-thing-v1';
export const RETURN_KEY = 'cw-return-v1';
export const MAP_KEY = 'cw-map-places-v1';
export const QUOTES_KEY = 'cw-quotes-v1';

// Winnipeg calendar day (his clock), so "today"/"tomorrow" on the
// card are the same days his diary keeps.
export const winnipegDay = (now = new Date()) =>
  now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });

// ---- today's small thing ---------------------------------------------------
// One choice, three doors, each with an immediate in-world effect
// (ui.js wires them): stand at his cottage porch, stand outside the
// grand library, or stay close and watch him work. The pick is kept
// for the day; tomorrow the return banner points at tonight's diary.
export const SMALL_THINGS = [
  { id: 'cottage', label: 'See his cottage up close', place: 'cottage',
    reaction: 'That is my house. Mind the step, it has opinions.',
    promise: 'Tonight I will write the day up in my diary. Come back tomorrow and see what I made of it.' },
  { id: 'library', label: 'Stand outside the grand library', place: 'library',
    reaction: 'The grand library. Two storeys of books and one very serious staircase.',
    promise: 'Tonight the diary gets the whole day. Tomorrow, check whether I actually read anything.' },
  { id: 'watch', label: 'Stay close and watch him work', place: null,
    reaction: 'Watching, then. I shall work twice as carefully and half as fast.',
    promise: 'Tonight I write it all down in the diary. Tomorrow you can check my version against yours.' },
];
export const smallThingFor = (id) => SMALL_THINGS.find((s) => s.id === id) ?? null;

// ---- the map: visited enterables unlock teleport ---------------------------
// Seven doors a visitor can really walk through. Cottage + library
// start unlocked (where visitors land / where he lives); the rest
// unlock by walking inside in Explore mode. Teleport always lands
// OUTSIDE the building, facing the door — you still walk in yourself.
// `inside` is the same interior test the collision/zone code uses.
const shopPlace = (id, hint) => ({
  id, name: SHOPS[id].name, hint, starter: false,
  inside: (x, z) => inShopInterior(id, x, z),
  door: () => { const [x, z] = shopDoor(id).outside; const [fx, fz] = shopDoor(id).threshold; return { x, z, face: [fx, fz] }; },
  toast: `You found ${SHOPS[id].name}. I have put it on your map. The bell over the door is very proud.`,
});
const venuePlace = (id, hint) => ({
  id, name: VENUES[id].name, hint, starter: false,
  inside: (x, z) => inVenue(id, x, z),
  door: () => { const [x, z] = venueDoor(id).outside; const [fx, fz] = venueDoor(id).threshold; return { x, z, face: [fx, fz] }; },
  toast: `You found ${VENUES[id].name}. On your map it goes. Tell them Noodle sent you.`,
});
export const PLACES = [
  { id: 'cottage', name: "Noodle's cottage", hint: 'home, at the end of the trail', starter: true,
    inside: (x, z) => x > -14.4 && x < 0.4 && z > -8.4 && z < 0.4,
    door: () => ({ x: 2.7, z: -2.2, face: [-2, -3.5] }), // the porch, as TELEPORTS.home
    toast: 'My cottage. It is on your map now, which makes it official.' },
  { id: 'card-shop', name: "Noodle's Cards", hint: 'the little shop by the cottage', starter: false,
    inside: (x, z) => Math.hypot(x - 3.8, z - 1.6) < 2.4,
    door: () => ({ x: 3.8, z: 4.2, face: [3.8, 1.6] }),
    toast: 'The card shop. The door is open. The cards are waiting.' },
  { id: 'library', name: 'Winterpeg Public Library', hint: 'the grand doors, centre of town', starter: true,
    inside: (x, z) => x > 119.5 && x < 148.5 && z > 36 && z < 53,
    door: () => ({ x: 134, z: 63.6, face: [134, 53] }), // courtyard walkway, as TELEPORTS.library
    toast: 'The grand library, on your map. Shh. The books are listening.' },
  venuePlace('cafe', 'somewhere on Main Street, smells of cocoa'),
  venuePlace('bakery', 'somewhere on Main Street, smells of warm buns'),
  shopPlace('hardware', 'east Main Street, where the planks lean'),
  shopPlace('garden', 'Market Street, among the stalls'),
  shopPlace('books', 'Elm Avenue, quiet and papery'),
  { id: 'cardshop', name: "Noodle's Cards", hint: 'the little shop by his cottage', starter: false,
    inside: (x, z) => Math.abs(x - 3.8) < 2.2 && Math.abs(z - 1.6) < 1.8,
    door: () => ({ x: 5.2, z: 2.4, face: [3.8, 1.6] }),
    toast: 'You found Noodle\'s card shop. On your map it goes. The cards are waiting.' },
];
export const PLACE_IDS = PLACES.map((p) => p.id);
export const placeFor = (id) => PLACES.find((p) => p.id === id) ?? null;
// which enterable (if any) a visitor point stands inside
export const placeAt = (x, z) => PLACES.find((p) => p.inside(x, z)) ?? null;

export function cleanUnlocked(raw) {
  const list = Array.isArray(raw) ? raw : [];
  const out = new Set(PLACES.filter((p) => p.starter).map((p) => p.id));
  for (const id of list) if (PLACE_IDS.includes(id)) out.add(id);
  return PLACE_IDS.filter((id) => out.has(id));
}
// returns { unlocked, added } — added is the newly found place or null
export function unlockAt(unlocked, x, z) {
  const here = placeAt(x, z);
  const clean = cleanUnlocked(unlocked);
  if (!here || clean.includes(here.id)) return { unlocked: clean, added: null };
  return { unlocked: cleanUnlocked([...clean, here.id]), added: here };
}

// ---- quote collectibles -----------------------------------------------------
// Lines worth keeping: his wonder lines and catchphrases are the
// named set (counted); any other short bubble/diary sentence a
// visitor actually saw is kept too, listed after the set. Dedupe is
// by normalised text, so the same line never counts twice.
export const QUOTE_CATALOG = [...new Set([
  ...WONDER_LINES,
  'For science.', 'Well now.', 'Barely, but with style.',
])];
export const quoteKey = (text) => String(text ?? '')
  .toLowerCase().replace(/[’‘]/g, "'").replace(/[^a-z0-9' ]+/g, ' ')
  .replace(/\s+/g, ' ').trim();
const CATALOG_KEYS = new Map(QUOTE_CATALOG.map((q) => [quoteKey(q), q]));

export function isCollectibleQuote(text) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (CATALOG_KEYS.has(quoteKey(clean))) return true;
  const words = clean.split(' ').filter(Boolean);
  if (words.length < 3 || words.length > 14) return false;
  if (!/[.!?]$/.test(clean) || clean.endsWith('…')) return false;
  if (/https?:|www\.|@|#|\d/.test(clean)) return false; // no links, mentions, coin counts
  if (/^(z z z|hm+|mmf)/i.test(clean)) return false; // sleep noises are not quotes
  return true;
}
// sentences of a diary entry that are worth keeping (seen = journal open)
export function quotesInText(text) {
  const raw = String(text ?? '');
  // catalog lines can span two sentences ('Thinking about thinking.
  // Which of us is in charge?') — sentence-splitting alone loses them
  const catalog = QUOTE_CATALOG.filter((q) => raw.includes(q));
  const rest = catalog.reduce((s, q) => s.split(q).join(' '), raw);
  const extra = rest.split(/(?<=[.!?])\s+/).map((s) => s.trim()).filter((s) => isCollectibleQuote(s));
  return [...catalog, ...extra];
}
export function cleanQuotes(raw) {
  const seen = new Set();
  const out = [];
  for (const q of Array.isArray(raw) ? raw : []) {
    const text = typeof q?.text === 'string' ? q.text.replace(/\s+/g, ' ').trim().slice(0, 160) : '';
    if (!text || !isCollectibleQuote(text)) continue;
    const key = quoteKey(text);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      text: CATALOG_KEYS.get(key) ?? text,
      at: typeof q.at === 'string' ? q.at : null,
      source: ['bubble', 'thought', 'diary'].includes(q.source) ? q.source : 'bubble',
      catalog: CATALOG_KEYS.has(key),
    });
    if (out.length >= 120) break;
  }
  return out;
}
// returns { quotes, added } — added is the new quote record or null
export function collectQuote(quotes, text, source = 'bubble', now = new Date()) {
  const clean = cleanQuotes(quotes);
  const line = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!isCollectibleQuote(line)) return { quotes: clean, added: null };
  const key = quoteKey(line);
  if (clean.some((q) => quoteKey(q.text) === key)) return { quotes: clean, added: null };
  const added = {
    text: CATALOG_KEYS.get(key) ?? line.slice(0, 160),
    at: now.toISOString(), source, catalog: CATALOG_KEYS.has(key),
  };
  return { quotes: [...clean, added].slice(-120), added };
}
export const catalogCount = (quotes) =>
  cleanQuotes(quotes).filter((q) => q.catalog).length;

// ---- tiny localStorage helpers (private mode must never break the page) ----
export function readJson(storage, key, fallback = null) {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}
export function writeJson(storage, key, value) {
  try { storage?.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
