// The shape of his life, plus strict cleaning of anything an AI proposes.
export const LIMITS = { books: 240, inventions: 40, finds: 60, plants: 14, journal: 400, quips: 14, parts: 16, projects: 30, milestones: 60, ledger: 40 };
export const SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'torus'];
export const MATERIALS = ['wood', 'brass', 'iron', 'cloth', 'glass', 'bone', 'snow', 'paint'];
export const FIND_KINDS = ['leaf', 'stone', 'feather', 'acorn', 'mushroom', 'button', 'crystal', 'stick', 'pinecone', 'bolt', 'shell', 'coin', 'icicle', 'mitten', 'wire', 'washer', 'bark', 'seedpod', 'needle', 'lint', 'sand', 'raindrop', 'iceshard', 'quartz', 'puddle', 'shadow'];

// What he makes at the workbench now: real things he can use or display,
// named plainly for what they are. The recipe says how the parts form it.
export const CREATION_KINDS = [
  { kind: 'stool', label: 'stool', match: /\bstool\b/, recipe: 'a round or square seat on three or four short splayed legs, with a stretcher ring or rungs joining the legs' },
  { kind: 'chair', label: 'chair', match: /\bchair\b/, recipe: 'a seat on four legs with a backrest of two posts, a top rail and slats' },
  { kind: 'table', label: 'side table', match: /\btable\b/, recipe: 'a flat top on four legs, with a lower shelf if it fits' },
  { kind: 'lamp', label: 'lamp', match: /\blamp|lantern\b/, recipe: 'a heavy round base, a stem, a shade, and a bulb part marked glow' },
  { kind: 'teapot', label: 'teapot', match: /\bteapot\b/, recipe: 'a round body, a spout angled upward, a handle opposite the spout, and a lid with a knob' },
  { kind: 'mug', label: 'mug', match: /\bmug|cup\b/, recipe: 'a cup body with a torus handle and a saucer under it' },
  { kind: 'planter', label: 'planter', match: /\bplanter|flowerpot|plant pot\b/, recipe: 'a tapered pot with dark soil on top and green foliage or a small sprout growing out' },
  { kind: 'basket', label: 'basket', match: /\bbasket\b/, recipe: 'a tapered woven body with a rim and a handle arching over the top' },
  { kind: 'shelf', label: 'shelf', match: /\bshelf|shelves\b/, recipe: 'two or three horizontal boards held by side supports or brackets' },
  { kind: 'toolbox', label: 'toolbox', match: /\btoolbox\b/, recipe: 'a box with a lid, a handle on top and a latch at the front' },
  { kind: 'storage box', label: 'storage box', match: /\bstorage box|keepsake box|trinket box|box\b/, recipe: 'a box with a lid, a front latch and small handles on the sides' },
  { kind: 'vase', label: 'vase', match: /\bvase\b/, recipe: 'a curving stacked profile: a wide belly, a narrow neck and a flared lip' },
  { kind: 'clock', label: 'clock', match: /\bclock\b/, recipe: 'a round face with hands on a small stand or case; the hands may spin' },
  { kind: 'bird feeder', label: 'bird feeder', match: /\bbird ?feeder\b/, recipe: 'a small house shape with a roof, a seed tray and a perch' },
  { kind: 'carved figure', label: 'carved figure', match: /\bcarved|figure|statue|carving\b/, recipe: 'a simple carved animal or figure: a body, a head, ears or a beak, and a tail' },
  { kind: 'framed picture', label: 'framed picture', match: /\bframed picture|picture frame|painting\b/, recipe: 'a flat picture panel in a wooden frame with a small stand behind' },
  { kind: 'plant stand', label: 'plant stand', match: /\bplant stand\b/, recipe: 'a small round top on three tall thin legs with a lower ring' },
  { kind: 'candle holder', label: 'candle holder', match: /\bcandle ?holder|candlestick\b/, recipe: 'a wide base, a cup to hold the candle, and the candle itself with a small glowing flame part' },
  { kind: 'bookend', label: 'bookend', match: /\bbookend\b/, recipe: 'an L shape: a flat base plate and an upright plate, heavy enough to hold books' },
  { kind: 'hook rail', label: 'hook rail', match: /\bhook rail|coat hook\b/, recipe: 'a horizontal board with three hooks along it' },
];

// Themes from the odd-invention era. A creation name or description carrying
// one of these is not a realistic thing he can use or display.
export const BANNED_CREATION_WORDS = /\b(spite|moral|morals|entropy|tyranny|tyrant|sovereign\w*|magistrate|rectitude|subjugat\w*|preventer|synchron\w*|actuator|chronometer|timekeeper|soother|trapper|indicator|contraption|machine|engine|device|mechanism|automaton|parliament\w*|coup|revolt|avian|disagreement|argument|anxiety|regret|defying|borealis|meteorolog\w*|autumnal|tribunal)\b|anti-|sub-zero|needle-frost|frost-bitten|ice-locked|pocket-/i;

export function creationKindFor(name, description = '') {
  const t = `${name ?? ''} ${description ?? ''}`.toLowerCase();
  return CREATION_KINDS.find((k) => k.match.test(t))?.kind ?? null;
}

export function creationKindSpec(kind) {
  return CREATION_KINDS.find((k) => k.kind === kind) ?? null;
}

// A plain name for a kind, from its main material: "A wooden stool".
export function plainCreationName(kind, parts = []) {
  const spec = creationKindSpec(kind);
  if (!spec) return 'A handmade craft';
  const counts = {};
  for (const p of parts) counts[p.material] = (counts[p.material] ?? 0) + 1;
  const main = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
  const materialWord = { wood: 'wooden', brass: 'brass', iron: 'iron', cloth: 'cloth', glass: 'glass', bone: 'bone', paint: 'painted' }[main];
  return materialWord ? `A ${materialWord} ${spec.label}` : `A handmade ${spec.label}`;
}

export function newWorld(now = new Date()) {
  return {
    born: now.toISOString(), updatedAt: now.toISOString(), lastDecisionAt: null, ticks: 0,
    name: null, energy: 80, needs: { hunger: 35, happiness: 65, curiosity: 70 },
    weather: null,
    now: { location: 'library', activity: 'reading', thought: 'Where am I? Oh. Books. Good start.', say: 'Hello? ...I live here now, apparently.', mood: 'curious', source: 'instinct' },
    nextCuriosity: 'Winnipeg',
    books: [], inventions: [], finds: [], plants: [], journal: [],
    // who he is becoming, what he remembers, what he is working toward, and what he has built
    self: null, story: '', reflectedAt: null, reno: null, wood: 0, forest: { slots: {}, felled: 0 }, projects: [], structures: [], milestones: [],
    snowpack: null, // metres of snow he remembers on the ground; null until the weather seeds it
    visitors: [], guestbook: [], gifts: [], processedMail: [], // his mailbox: who came, what they left, what he said back
    oddInventionsWipedAt: null, // set once the odd-invention era is wiped from his memory
    // the shops at the end of the trail: his purse, his supplies, what he traded, and the parcel he is carrying home
    coins: 12, supplies: {}, ledger: [], parcel: null, shopsOpenedAt: null,
    sketchbook: false, sketches: 0, bookmark: false,
    quips: [
      'I poked it. For science.',
      'My hands are very long. Nobody warned the shelves.',
      'I am not drooling. I am watering the pillow.',
    ],
  };
}

export function text(value, max, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const clean = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

const clamp = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
const vec = (v, lo, hi, d) => [0, 1, 2].map((i) => clamp(Array.isArray(v) ? v[i] : undefined, lo, hi, d[i]));
export const color = (v, d = '#8a6a45') => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

export function cleanParts(parts) {
  if (!Array.isArray(parts)) return [];
  return parts.slice(0, LIMITS.parts).filter((p) => p && typeof p === 'object').map((p) => ({
    shape: pick(p.shape, SHAPES, 'box'),
    size: vec(p.size, 0.03, 1.2, [0.2, 0.2, 0.2]),
    pos: [clamp(p.pos?.[0], -0.8, 0.8, 0), clamp(p.pos?.[1], 0, 1.8, 0.2), clamp(p.pos?.[2], -0.8, 0.8, 0)],
    rot: vec(p.rot, -180, 180, [0, 0, 0]),
    material: pick(p.material, MATERIALS, 'wood'),
    color: color(p.color),
    spin: p.spin === true,
    glow: p.glow === true,
  }));
}

// ---- the odd-invention wipe -------------------------------------------------
// One-time migration (2026-12-15, at the user's direction): the whimsical
// inventions and every memory of them go; his finds, gifts, books, projects
// and structures stay. Runs inside the brain on the next wake so it can
// never race a scheduled state write, then never again (guard flag).

// Words that appear in invention names but also all over an innocent winter
// journal; a fragment built only from these proves nothing.
const GENERIC_WORDS = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'frost', 'ground', 'draft', 'pocket', 'needle', 'pinecone', 'shadow', 'locked', 'agent', 'engine', 'thermal', 'moral', 'regret', 'linear', 'bitten', 'tube', 'anti', 'defying', 'anxiety', 'rational', 'argument', 'ice', 'sub', 'zero', 'grand']);
// Storyline words from the odd-invention era that name no single invention
// but only ever appear while he is making one.
const ERA_WORDS = ['tyrant', 'argue', 'tribunal', 'device'];

// Match patterns for one invention name: the full name, adjacent word pairs
// carrying at least one distinctive word, and the distinctive single words.
export function inventionPatterns(name) {
  const words = String(name ?? '').toLowerCase().split(/[\s-]+/).filter(Boolean);
  const body = words[0] === 'the' ? words.slice(1) : words;
  const patterns = new Set();
  if (body.length) patterns.add(body.join(' '));
  for (let i = 0; i + 1 < body.length; i += 1) {
    if (!GENERIC_WORDS.has(body[i]) || !GENERIC_WORDS.has(body[i + 1])) patterns.add(`${body[i]} ${body[i + 1]}`);
  }
  for (const w of body) if (w.length >= 4 && !GENERIC_WORDS.has(w)) patterns.add(w);
  return patterns;
}

const patternRegex = (p) => new RegExp(`\\b${p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/ /g, '[\\s-]')}\\b`, 'i');

// A tester: does this text name any of the given inventions?
export function inventionMatcher(inventions = []) {
  const patterns = new Set(ERA_WORDS);
  for (const inv of inventions) for (const p of inventionPatterns(inv?.name)) patterns.add(p);
  const regexes = [...patterns].map(patternRegex);
  return (text) => {
    const t = String(text ?? '');
    return regexes.some((r) => r.test(t));
  };
}

// Drop the sentences that name a wiped invention; keep the rest word for word.
export function stripSentences(text, matches) {
  if (!text) return text;
  const kept = String(text).split(/(?<=[.!?])\s+/).filter((s) => s && !matches(s));
  return kept.join(' ').trim();
}

// The keeper renamed him (2026-12-20): Button is Noodle now. Applied inside
// the wake so it can never race a scheduled state write.
// Needs migration (Dec 23): worlds saved before hunger/happiness/
// curiosity existed gain sensible defaults inside the wake, like the
// rename below, so it can never race a scheduled state write. A
// partial or corrupt needs object is cleaned field by field.
export function ensureNeeds(state) {
  const n = state.needs;
  const ok = n && typeof n === 'object'
    && ['hunger', 'happiness', 'curiosity'].every((k) => Number.isFinite(Number(n[k])) && n[k] >= 0 && n[k] <= 100);
  if (ok) return { state, changed: false };
  const next = structuredClone(state);
  const d = { hunger: 35, happiness: 65, curiosity: 70 };
  next.needs = Object.fromEntries(Object.keys(d).map((k) => [
    k, Number.isFinite(Number(n?.[k])) ? Math.max(0, Math.min(100, Math.round(Number(n[k])))) : d[k],
  ]));
  return { state: next, changed: true };
}

export function renameCreature(state) {
  if (state.name !== 'Button') return { state, changed: false };
  const next = structuredClone(state);
  next.name = 'Noodle';
  return { state: next, changed: true };
}

export function wipeOddInventions(state, now = new Date()) {
  const report = { inventions: 0, journalRemoved: 0, milestonesRemoved: 0, findsReset: 0, selfChanged: false, storyChanged: false, nowReset: false };
  if (state.oddInventionsWipedAt) return { state, changed: false, report };
  const next = structuredClone(state);
  const wiped = next.inventions ?? [];
  const matches = inventionMatcher(wiped);
  const hadUnfinished = wiped.some((i) => (i.progress ?? 0) < 100);
  report.inventions = wiped.length;
  next.inventions = [];
  // the treasures glued into the wiped things are back on his shelf
  for (const f of next.finds ?? []) if (f.used) { delete f.used; report.findsReset += 1; }
  const journalBefore = (next.journal ?? []).length;
  next.journal = (next.journal ?? []).filter((j) => !matches(j.text));
  report.journalRemoved = journalBefore - next.journal.length;
  const milestonesBefore = (next.milestones ?? []).length;
  next.milestones = (next.milestones ?? []).filter((m) => !matches(m.text));
  report.milestonesRemoved = milestonesBefore - next.milestones.length;
  const self = stripSentences(next.self, matches);
  if (self !== (next.self ?? '')) { next.self = self || null; report.selfChanged = true; }
  const story = stripSentences(next.story, matches);
  if (story !== (next.story ?? '')) { next.story = story; report.storyChanged = true; }
  // he cannot still be mid-build on a thing that no longer exists
  const nowText = `${next.now?.activity ?? ''} ${next.now?.thought ?? ''} ${next.now?.say ?? ''}`;
  const midBuild = hadUnfinished && next.now?.location === 'workbench' && /invention|build|tinker|calibrat|fit|assemble|work/i.test(next.now?.activity ?? '');
  if (matches(nowText) || midBuild) {
    next.now = { ...next.now, activity: 'pottering', thought: 'Hm. Where was I?', say: 'Hm!' };
    report.nowReset = true;
  }
  next.oddInventionsWipedAt = now.toISOString();
  return { state: next, changed: true, report };
}
