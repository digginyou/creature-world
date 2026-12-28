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
    personality: defaultPersonality(),
    weather: null,
    now: { location: 'library', activity: 'reading', thought: 'Where am I? Oh. Books. Good start.', say: 'Hello? ...I live here now, apparently.', mood: 'curious', source: 'instinct' },
    nextCuriosity: 'Winnipeg',
    books: [], inventions: [], finds: [], plants: [], journal: [],
    // who he is becoming, what he remembers, what he is working toward, and what he has built
    self: null, story: '', reflectedAt: null, reno: null, wood: 0, forest: { slots: {}, felled: 0 }, projects: [], structures: [], milestones: [],
    snowpack: null, // metres of snow he remembers on the ground; null until the weather seeds it
    web: { day: null, count: 0, notes: [] }, letters: { pending: [], sent: [], rejected: 0, nextId: 1, lastDay: null, todayCount: 0 }, // café computer notes; letters awaiting his maker's OK
    album: { photos: [], nextId: 1, lastDay: null, todayCount: 0 },
    social: { posts: [], nextId: 1, lastDay: null, approved: 0 },
    visitors: [], guestbook: [], gifts: [], processedMail: [], // his mailbox: who came, what they left, what he said back
    oddInventionsWipedAt: null, // set once the odd-invention era is wiped from his memory
    // the shops at the end of the trail: his purse, his supplies, what he traded, and the parcel he is carrying home
    coins: 12, supplies: {}, ledger: [], parcel: null, shopsOpenedAt: null,
    coinGifts: null, // mailbox money: daily credited total + shelf-coins migration flag (brain/coinGifts.mjs)
    keepers: null, // named shop/café keepers who remember him (townLifeData.cleanKeepers)
    season: null, // Phase 3 season snapshot (phase3Data.seasonForDate)
    storyArc: null, arcHistory: [], arcCooldownUntil: null, // Phase 3 multi-week story arc
    yearGoal: null, goalHistory: [], // Phase 3 year-long goal he picks himself
    jobs: null, // earning jobs history + total earned (townLifeData.cleanJobs)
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

// ---- his personality (Dec 23) ----------------------------------------------
// Who he is becoming, kept as numbers the brain can drift and words the
// prompts can speak. Traits are 0-100 and move in fractions: one half hour
// should nudge him, never remake him. Likes/dislikes are one capped list of
// learned entries (strength -100..100; negative is a dislike). The
// selfConcept is template-generated from traits + likes and refreshed about
// weekly inside evolvePersonality — no extra API call, and it can never
// disagree with the numbers underneath it. (The nightly reflection still
// rewrites `self`/`story` in his own words; this is the checkable layer.)
export const TRAITS = ['bravery', 'tidiness', 'pride', 'sentimentality', 'mischief', 'sociability'];
export const LIKE_KINDS = ['food', 'place', 'activity', 'people', 'weather', 'home', 'thing'];
export const PERSONALITY_CAPS = { likes: 24, quirks: 8, catchphrases: 5 };
// Seeded from the life he has already lived, deliberately not all 50:
// sentimental about gifts and treasures, tidy-minded amid the reno, sociable
// through his mailbox, proud of his handiwork, gently mischievous, and still
// cautious about the big outdoors (Winterpeg is new to him).
export const DEFAULT_TRAITS = { bravery: 38, tidiness: 67, pride: 58, sentimentality: 74, mischief: 46, sociability: 62 };

const TRAIT_WORDS = {
  bravery: ['very cautious, happiest on known paths', 'cautious, but curiosity keeps winning', 'quietly brave', 'bold — first through any new door'],
  tidiness: ['happily messy', 'tidy in bursts, then a glorious relapse', 'likes things in their places', 'fiercely tidy; would label his labels'],
  pride: ['self-deprecating about his work', 'pleased when a thing he made works', 'proud of his handiwork and keen to show it', 'grandly proud; accepts applause from the furniture'],
  sentimentality: ['unsentimental; things are just things', 'keeps the odd keepsake', 'sentimental about gifts, treasures and letters', 'deeply sentimental; everything has a story'],
  mischief: ['earnest; rarely teases', 'a gentle tease', 'mischievous in a kind way', 'a tiny menace, kindly meant'],
  sociability: ['solitary; recharges alone', 'friendly in small doses', 'sociable; loves mail, visitors and shop counters', 'thrives on company and an audience'],
};
export const traitBand = (v) => (v >= 70 ? 3 : v >= 45 ? 2 : v >= 25 ? 1 : 0);
export const traitDescriptor = (trait, v) => TRAIT_WORDS[trait]?.[traitBand(v)] ?? '';

export function defaultPersonality() {
  const p = {
    traits: { ...DEFAULT_TRAITS },
    likes: [
      { thing: 'making things by hand', strength: 42, kind: 'activity' },
      { thing: 'gifts and letters from visitors', strength: 38, kind: 'people' },
      { thing: 'blizzards', strength: -38, kind: 'weather' },
      { thing: 'hot soup on a cold day', strength: 34, kind: 'food' },
      { thing: 'the library', strength: 30, kind: 'place' },
      { thing: 'reno dust on everything', strength: -22, kind: 'home' },
    ],
    quirks: [
      'Names leftover screws and gears, then feels guilty about selling treasures.',
      'Inspects every gift from four angles before assigning it a place of honour.',
      'Counts his coins twice, in case arithmetic has changed its mind.',
    ],
    catchphrases: ['For science.', 'Well now.', 'Barely, but with style.'],
    selfConcept: '',
    lastRealizationTick: null,
    realizationsSeen: [],
    lastSelfConceptAt: null,
  };
  p.selfConcept = selfConceptFor(p);
  return p;
}

const round1 = (v) => Math.round(v * 10) / 10;
const clampTrait = (v, d) => (v !== null && v !== undefined && v !== '' && typeof v !== 'boolean' && Number.isFinite(Number(v)) ? Math.round(Math.max(0, Math.min(100, Number(v))) * 100) / 100 : d);

function cleanStringList(list, maxItems, maxLen, fallback) {
  if (!Array.isArray(list)) return [...fallback];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = text(item, maxLen);
    if (!clean || seen.has(clean.toLowerCase())) continue;
    seen.add(clean.toLowerCase());
    out.push(clean);
    if (out.length >= maxItems) break;
  }
  return out.length ? out : [...fallback];
}

// Strict cleaning, field by field, like cleanNeeds: anything corrupt falls
// back to the seeded default for that field only, never the whole person.
export function cleanPersonality(personality) {
  const d = defaultPersonality();
  const p = personality && typeof personality === 'object' && !Array.isArray(personality) ? personality : {};
  const traitsIn = p.traits && typeof p.traits === 'object' ? p.traits : {};
  const traits = Object.fromEntries(TRAITS.map((t) => [t, clampTrait(traitsIn[t], DEFAULT_TRAITS[t])]));
  let likes;
  if (Array.isArray(p.likes)) {
    const byThing = new Map();
    for (const entry of p.likes) {
      if (!entry || typeof entry !== 'object') continue;
      const thing = text(entry.thing, 60);
      if (!thing || !Number.isFinite(Number(entry.strength))) continue;
      const strength = round1(Math.max(-100, Math.min(100, Number(entry.strength))));
      if (strength === 0) continue;
      const clean = { thing, strength, kind: LIKE_KINDS.includes(entry.kind) ? entry.kind : 'thing' };
      const key = thing.toLowerCase();
      if (!byThing.has(key) || Math.abs(strength) > Math.abs(byThing.get(key).strength)) byThing.set(key, clean);
    }
    likes = [...byThing.values()].sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength)).slice(0, PERSONALITY_CAPS.likes);
  } else {
    likes = d.likes;
  }
  const stamp = (v) => (typeof v === 'string' && !Number.isNaN(new Date(v).getTime()) ? v : null);
  const cleaned = {
    traits,
    likes,
    quirks: cleanStringList(p.quirks, PERSONALITY_CAPS.quirks, 140, d.quirks),
    catchphrases: cleanStringList(p.catchphrases, PERSONALITY_CAPS.catchphrases, 60, d.catchphrases),
    selfConcept: text(p.selfConcept, 340),
    lastRealizationTick: Number.isFinite(Number(p.lastRealizationTick)) && p.lastRealizationTick !== null
      ? Math.max(0, Math.floor(Number(p.lastRealizationTick))) : null,
    realizationsSeen: Array.isArray(p.realizationsSeen)
      ? [...new Set(p.realizationsSeen.map((v) => text(v, 80)).filter(Boolean))].slice(-40) : [],
    lastSelfConceptAt: stamp(p.lastSelfConceptAt),
  };
  if (!cleaned.selfConcept) cleaned.selfConcept = selfConceptFor(cleaned);
  return cleaned;
}

// Migration, same pattern as ensureNeeds/renameCreature: runs inside the
// wake (tick.mjs) so it can never race a scheduled state write. A world
// saved before personality existed gains the seeded defaults; a partial or
// corrupt one is cleaned field by field; a clean one is left untouched.
export function ensurePersonality(state, now = new Date()) {
  const cleaned = cleanPersonality(state.personality);
  if (state.personality && JSON.stringify(state.personality) === JSON.stringify(cleaned)) {
    return { state, changed: false };
  }
  const next = structuredClone(state);
  next.personality = cleaned;
  if (!next.personality.lastSelfConceptAt) next.personality.lastSelfConceptAt = now.toISOString();
  return { state: next, changed: true };
}

export function dominantTrait(personality) {
  const { traits } = cleanPersonality(personality);
  return TRAITS.reduce((best, t) => (traits[t] > traits[best] ? t : best), TRAITS[0]);
}

export function topLikes(personality, n = 4) {
  return cleanPersonality(personality).likes.filter((l) => l.strength > 0).slice(0, n);
}
export function topDislikes(personality, n = 3) {
  return cleanPersonality(personality).likes.filter((l) => l.strength < 0).slice(0, n);
}

// "I am Noodle: ..." in one or two sentences, from the two strongest traits
// and the strongest like/dislike. Deterministic, so the diary, the prompts
// and the numbers always agree.
export function selfConceptFor(personality) {
  const p = personality?.traits ? personality : cleanPersonality(personality);
  const ranked = [...TRAITS].sort((a, b) => p.traits[b] - p.traits[a]);
  const likes = (p.likes ?? []).filter((l) => l.strength > 0).sort((a, b) => b.strength - a.strength);
  const dislikes = (p.likes ?? []).filter((l) => l.strength < 0).sort((a, b) => a.strength - b.strength);
  const parts = [
    `I am Noodle: ${traitDescriptor(ranked[0], p.traits[ranked[0]])}, and ${traitDescriptor(ranked[1], p.traits[ranked[1]])}.`,
  ];
  if (likes.length) parts.push(`I have learned I love ${likes[0].thing}${likes[1] ? ` and ${likes[1].thing}` : ''}.`);
  if (dislikes.length) parts.push(`I could do without ${dislikes[0].thing}.`);
  return text(parts.join(' '), 340);
}

// The personality in words, for the decision and mail prompts. Trait
// descriptors by band (never bare numbers alone), top likes/dislikes,
// quirks, and catchphrases with an explicit sparingly instruction.
export function personalityLine(personality) {
  const p = cleanPersonality(personality);
  const traitText = TRAITS.map((t) => `${t} ${Math.round(p.traits[t])}/100 (${traitDescriptor(t, p.traits[t])})`).join('; ');
  const likes = topLikes(p).map((l) => `${l.thing} (${Math.round(l.strength)})`).join(', ') || 'nothing yet';
  const dislikes = topDislikes(p).map((l) => `${l.thing} (${Math.round(l.strength)})`).join(', ') || 'nothing yet';
  return [
    `PERSONALITY — who you are becoming. Let it visibly steer what you choose and how you sound; never recite it or list your traits.`,
    `Traits: ${traitText}.`,
    `Learned likes: ${likes}. Learned dislikes: ${dislikes}. Lean toward what you like and away from what you dislike when you have a real choice.`,
    `Quirks: ${p.quirks.join(' ')}`,
    `Catchphrases you may use SPARINGLY — at most occasionally, never in every entry or reply, and only when one genuinely fits: ${p.catchphrases.map((c) => `"${c}"`).join(', ')}.`,
    `How you see yourself: ${p.selfConcept}`,
    `Steering: a brave streak pulls you to town and new places, a tidy streak to renovating, sorting and cleaning, pride to finishing and showing off your work, sentimentality to keeping, using and fussing over gifts and treasures, mischief to gentle teasing of objects and small harmless pranks, sociability to mail, visitors, shop counters and people-watching in town. Low traits pull the other way. Needs and dangerous weather still win over personality.`,
  ].join('\n');
}

// One learned preference, reinforced or soured. Existing entries move by
// `delta`; a new thing enters at `delta` strength. The list stays capped:
// when it overflows, the weakest feeling is the one he forgets.
export function learnPreference(personality, thing, delta, kind = 'thing') {
  const p = cleanPersonality(personality);
  const name = text(thing, 60);
  if (!name || !Number.isFinite(Number(delta)) || Number(delta) === 0) return p;
  const key = name.toLowerCase();
  const existing = p.likes.find((l) => l.thing.toLowerCase() === key);
  if (existing) {
    // diminishing returns: a feeling already near its ceiling moves less,
    // so a month of soup makes him love soup, not worship it at 100
    const headroom = Number(delta) > 0
      ? (100 - Math.max(0, existing.strength)) / 100
      : (100 - Math.max(0, -existing.strength)) / 100;
    existing.strength = round1(Math.max(-100, Math.min(100, existing.strength + Number(delta) * Math.max(0.15, headroom))));
    if (existing.strength === 0) p.likes = p.likes.filter((l) => l !== existing);
  } else {
    p.likes.push({ thing: name, strength: round1(Math.max(-100, Math.min(100, Number(delta)))), kind: LIKE_KINDS.includes(kind) ? kind : 'thing' });
  }
  p.likes.sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength));
  p.likes = p.likes.slice(0, PERSONALITY_CAPS.likes);
  return p;
}

const REALIZATIONS = {
  bravery: ['He realizes he is braver than he used to be, and stands a little straighter about it.', 'He realizes he is scared of new places less than he was. The ears are still cautious. The feet are not.'],
  tidiness: ['He realizes a tidy room genuinely settles him, which is inconvenient during a renovation.', 'He realizes he has started sorting things for pleasure. He decides not to examine this.'],
  pride: ['He realizes he is proud of what his long arms have made, and that showing it off is half the fun.', 'He realizes finishing things matters to him more than starting them. The workbench is informed.'],
  sentimentality: ['He realizes he keeps things because of who they remind him of, not what they are.', 'He realizes every gift in the house has a name attached in his head, and he would not trade one of them.'],
  mischief: ['He realizes teasing the furniture is his love language, and the furniture knows it.', 'He realizes he is funnier when he is being a little bit naughty, and files this under important.'],
  sociability: ['He realizes visitors and letters have become one of the best parts of his days.', 'He realizes he checks the mailbox the way other creatures check the weather.'],
};
const REALIZATION_GAP_TICKS = 96; // about four or five lived days between epiphanies

// One stretch of experience, drifted into who he is. Small and bounded:
// no trait moves more than 1.5 in a single decision, likes move by single
// digits, and everything clamps. Returns the new personality plus an
// occasional rate-limited realization for the journal (only when a trait
// crosses into a new band or a like/dislike crosses ±50, and at most once
// per REALIZATION_GAP_TICKS).
export function evolvePersonality(personality, experience = {}) {
  const before = cleanPersonality(personality);
  let p = structuredClone(before);
  const {
    location = null, activity = '', asleep = false, weather = null,
    needsBefore = null, finished = false, read = false, found = false,
    renoWork = false, soldTreasure = false, soldCraft = false, boughtTreat = false,
    mail = false, gift = false, returningVisitor = false, giftThing = null,
    tick = null, now = new Date(),
  } = experience;
  const act = String(activity).toLowerCase();
  const delta = Object.fromEntries(TRAITS.map((t) => [t, 0]));
  const learn = (thing, amount, kind) => { p = learnPreference(p, thing, amount, kind); };

  if (!asleep) {
    if (finished) { delta.pride += 1.2; delta.bravery += 0.3; learn('making things by hand', 4, 'activity'); }
    if (location === 'town') {
      delta.bravery += 0.5; delta.sociability += 0.3;
      if ((needsBefore?.curiosity ?? 0) >= 60) learn('Winterpeg Main Street', 2, 'place');
      if (/bakery|café|cafe|pastry|bun|crumb/.test(act)) {
        learn('bakery windows', (needsBefore?.hunger ?? 0) >= 55 ? 6 : 3.5, 'food');
        delta.sociability += 0.2;
      }
      if (/fountain|plaza|clock|marquee|cinema|post office/.test(act)) learn('Winterpeg Main Street', 3, 'place');
    }
    if (location === 'shops') {
      delta.sociability += 0.3;
      if (soldTreasure) { delta.pride += 0.3; delta.sentimentality -= 0.3; learn('parting with treasures', -3, 'activity'); }
      if (soldCraft) { delta.pride += 0.8; learn('selling his own handiwork', 4, 'activity'); }
      if (boughtTreat) learn('small treats from the shops', 3, 'food');
    }
    if (renoWork) {
      // living in building mess presses on him: he values tidiness more,
      // and learns exactly what he dislikes about it
      delta.tidiness += 0.4; delta.pride += 0.3;
      learn('reno dust on everything', -2, 'home');
    }
    if (/\b(tidy|tidying|clean|cleaning|sort|sorting|organise|organize|sweep|dust|polish)\b/.test(act)) {
      delta.tidiness += 0.6;
      if (location === 'home') learn('a tidy room', 1.5, 'home');
    }
    if (/\b(mess|messy|clutter|sawdust|rubble)\b/.test(act)) { delta.tidiness += 0.3; learn('reno dust on everything', -1.5, 'home'); }
    if (location === 'workbench' && !finished) delta.pride += 0.2;
    if (location === 'library' || read) { delta.pride += 0.2; if (read) learn('the library', 1.5, 'place'); }
    if (location === 'park' || location === 'garden') {
      delta.bravery += 0.2; delta.sentimentality += 0.2;
      if (/bench/.test(act) && (needsBefore?.happiness ?? 100) <= 45) learn('the park bench', 4, 'place');
      if (weather?.sky === 'clear') learn('bright cold mornings outside', 1.5, 'weather');
    }
    if (found) { delta.sentimentality += 0.3; delta.pride += 0.1; learn('treasures he finds himself', 2, 'activity'); }
    if (/\b(cook|cooking|soup|eat|eating|breakfast|lunch|dinner|toast|porridge)\b/.test(act) && (needsBefore?.hunger ?? 0) >= 55) {
      learn('hot soup on a cold day', 3, 'food');
    }
    if (/\b(sketch|draw|paint)\b/.test(act)) delta.pride += 0.2;
    if (/\b(poke|hide|tease|joke|prank|splash|giggle|sneak)\b/.test(act)) delta.mischief += 0.5;
    if (/\b(water|plant|seedling|garden)\b/.test(act) && (location === 'home' || location === 'garden')) delta.sentimentality += 0.2;
    const alerts = weather?.alerts ?? [];
    const outdoors = ['garden', 'park', 'shops', 'town'].includes(location);
    if (alerts.length && outdoors) {
      delta.bravery += 0.5;
      learn(alerts.includes('blizzard') ? 'blizzards' : 'wild weather', -6, 'weather');
    } else if (alerts.length && location) {
      delta.bravery -= 0.2;
      learn('watching wild weather from inside', 1.5, 'weather');
    }
    if ((location === 'home' || location === 'library') && !mail) delta.sociability -= 0.1;
  }
  if (mail || gift) {
    delta.sociability += 0.8; delta.sentimentality += 0.7;
    if (returningVisitor) { delta.sociability += 0.3; delta.sentimentality += 0.3; }
    learn('gifts and letters from visitors', gift ? 5 : 3.5, 'people');
    if (giftThing) learn(text(giftThing, 60), 4, 'thing');
  }

  for (const t of TRAITS) {
    // slow drift with diminishing returns near the ends: a trait is a
    // month of living, not a good afternoon (30-day simulation checked)
    const raw = Math.max(-1.5, Math.min(1.5, delta[t])) * 0.35;
    const headroom = raw > 0 ? Math.min(1, (100 - p.traits[t]) / 70) : Math.min(1, p.traits[t] / 70);
    p.traits[t] = clampTrait(p.traits[t] + raw * headroom, DEFAULT_TRAITS[t]);
  }
  // unreinforced feelings fade a whisper, so the list is who he is now
  p.likes = p.likes
    .map((l) => ({ ...l, strength: round1(l.strength - Math.sign(l.strength) * 0.1) }))
    .filter((l) => Math.abs(l.strength) >= 2)
    .sort((a, b) => Math.abs(b.strength) - Math.abs(a.strength))
    .slice(0, PERSONALITY_CAPS.likes);
  p = cleanPersonality(p);

  // weekly-ish self-concept refresh, template-generated (see header)
  const lastConcept = p.lastSelfConceptAt ? new Date(p.lastSelfConceptAt).getTime() : null;
  if (lastConcept === null || now.getTime() - lastConcept >= 7 * 24 * 3600e3) {
    p.selfConcept = selfConceptFor(p);
    p.lastSelfConceptAt = now.toISOString();
  }

  let realization = null;
  const tickNow = Number.isFinite(Number(tick)) && tick !== null ? Number(tick) : null;
  const gapOk = tickNow === null || p.lastRealizationTick === null || tickNow - p.lastRealizationTick >= REALIZATION_GAP_TICKS;
  if (gapOk && !asleep) {
    const crossed = TRAITS.find((t) => traitBand(p.traits[t]) > traitBand(before.traits[t])
      && !p.realizationsSeen.includes(`${t}:${traitBand(p.traits[t])}`));
    const likeCrossed = p.likes.find((l) => Math.abs(l.strength) >= 50
      && Math.abs(before.likes.find((b) => b.thing.toLowerCase() === l.thing.toLowerCase())?.strength ?? 0) < 50
      && !p.realizationsSeen.includes(`like:${l.thing.toLowerCase()}`));
    if (crossed) {
      realization = REALIZATIONS[crossed][(tickNow ?? 0) % REALIZATIONS[crossed].length];
      p.realizationsSeen = [...p.realizationsSeen, `${crossed}:${traitBand(p.traits[crossed])}`].slice(-40);
    } else if (likeCrossed) {
      realization = likeCrossed.strength > 0
        ? `He realizes he truly loves ${likeCrossed.thing}, and has for a while now.`
        : `He realizes he has had quite enough of ${likeCrossed.thing}, thank you.`;
      p.realizationsSeen = [...p.realizationsSeen, `like:${likeCrossed.thing.toLowerCase()}`].slice(-40);
    }
    if (realization && tickNow !== null) p.lastRealizationTick = tickNow;
  }
  return { personality: p, realization };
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
