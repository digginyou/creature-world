import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAITS, DEFAULT_TRAITS, PERSONALITY_CAPS, defaultPersonality, cleanPersonality,
  ensurePersonality, evolvePersonality, learnPreference, personalityLine,
  dominantTrait, newWorld,
} from '../brain/state.mjs';
import { buildPrompt, buildReflection, applyDecision } from '../brain/mind.mjs';
import { instinct, traitFlavor } from '../brain/instinct.mjs';
import { processMail, instinctReply } from '../brain/mail.mjs';
import { aboutNoodle } from '../site/js/ui.js';
import { readFileSync } from 'node:fs';

const TIME = { weekday: 'Wednesday', date: 'Dec 23', clock: '10:00', season: 'winter', hour: 10, month: 12 };
const ALL = ['home', 'library', 'workbench', 'garden', 'park', 'shops', 'town'];
const withTraits = (traits) => ({ ...defaultPersonality(), traits: { ...DEFAULT_TRAITS, ...traits } });

test('personality migration: fresh worlds seed distinct defaults, old worlds gain them once', () => {
  assert.deepEqual(newWorld().personality.traits, DEFAULT_TRAITS);
  assert.ok(new Set(Object.values(DEFAULT_TRAITS)).size >= 5, 'seeded distinct, not all 50');
  assert.ok(!Object.values(DEFAULT_TRAITS).includes(50));
  const old = { name: 'Noodle', ticks: 400 };
  const migrated = ensurePersonality(old, new Date('2026-12-23T12:00:00Z'));
  assert.equal(migrated.changed, true);
  assert.deepEqual(migrated.state.personality.traits, DEFAULT_TRAITS);
  assert.ok(migrated.state.personality.likes.length >= 4);
  assert.ok(migrated.state.personality.quirks.length >= 1);
  assert.ok(migrated.state.personality.catchphrases.length >= 1);
  assert.match(migrated.state.personality.selfConcept, /^I am Noodle:/);
  const again = ensurePersonality(migrated.state, new Date('2026-12-24T12:00:00Z'));
  assert.equal(again.changed, false, 'migration runs once');
  assert.equal(again.state, migrated.state, 'clean personality is untouched');
});

test('personality migration: corrupt fields are cleaned field by field, good fields survive', () => {
  const corrupt = ensurePersonality({
    personality: {
      traits: { bravery: 500, tidiness: 'x', pride: -4, sentimentality: 61.26, mischief: null, sociability: 62, extra: 99 },
      likes: [
        { thing: 'soup', strength: 900, kind: 'food' },
        { thing: 'soup', strength: 10, kind: 'food' },
        { thing: '', strength: 50, kind: 'food' },
        { thing: 'stairs', strength: 'x', kind: 'home' },
        { thing: 'mud', strength: -30, kind: 'nonsense' },
        'garbage', null,
      ],
      quirks: ['Counts coins twice.', 'counts coins twice.', 42, ''],
      catchphrases: 'not a list',
      selfConcept: 123,
      lastRealizationTick: 'soon',
      lastSelfConceptAt: 'not a date',
    },
  });
  const p = corrupt.state.personality;
  assert.equal(corrupt.changed, true);
  assert.equal(p.traits.bravery, 100);
  assert.equal(p.traits.tidiness, DEFAULT_TRAITS.tidiness, 'corrupt trait falls back to its seed');
  assert.equal(p.traits.pride, 0);
  assert.equal(p.traits.sentimentality, 61.26, 'good trait survives');
  assert.equal(p.traits.mischief, DEFAULT_TRAITS.mischief);
  assert.equal(p.traits.extra, undefined);
  assert.deepEqual(p.likes, [
    { thing: 'soup', strength: 100, kind: 'food' },
    { thing: 'mud', strength: -30, kind: 'thing' },
  ]);
  assert.deepEqual(p.quirks, ['Counts coins twice.']);
  assert.deepEqual(p.catchphrases, defaultPersonality().catchphrases);
  assert.match(p.selfConcept, /^I am Noodle:/, 'missing self-concept is regenerated');
  assert.equal(p.lastRealizationTick, null);
  assert.ok(p.lastSelfConceptAt, 'migration stamps the self-concept');
  assert.deepEqual(cleanPersonality(undefined).traits, DEFAULT_TRAITS);
  assert.deepEqual(cleanPersonality('nope').traits, DEFAULT_TRAITS);
  // an existing, already-clean personality is preserved exactly
  const existing = { personality: { ...defaultPersonality(), lastSelfConceptAt: '2026-12-20T00:00:00.000Z' } };
  assert.equal(ensurePersonality(existing).changed, false);
});

test('drift: each experience moves its traits the right way, small and bounded', () => {
  const base = defaultPersonality();
  const cases = [
    [{ finished: true, location: 'workbench' }, 'pride', 1],
    [{ location: 'town', activity: 'strolling Main Street' }, 'bravery', 1],
    [{ location: 'town', activity: 'strolling Main Street' }, 'sociability', 1],
    [{ mail: true, gift: true, giftThing: 'a small teddy bear' }, 'sociability', 1],
    [{ mail: true, gift: true }, 'sentimentality', 1],
    [{ mail: true, returningVisitor: true }, 'sociability', 1],
    [{ location: 'home', activity: 'renovating', renoWork: true }, 'tidiness', 1],
    [{ location: 'home', activity: 'tidying and sorting' }, 'tidiness', 1],
    [{ location: 'shops', activity: 'selling a treasure', soldTreasure: true }, 'sentimentality', -1],
    [{ location: 'shops', activity: 'selling a creation', soldCraft: true }, 'pride', 1],
    [{ location: 'park', activity: 'studying a leaf', found: true, weather: { sky: 'clear', alerts: [] } }, 'sentimentality', 1],
    [{ location: 'garden', activity: 'digging', weather: { sky: 'snow', alerts: ['blizzard'] } }, 'bravery', 1],
    [{ location: 'home', activity: 'looking out the window', weather: { sky: 'snow', alerts: ['blizzard'] } }, 'bravery', -1],
    [{ location: 'home', activity: 'daydreaming' }, 'sociability', -1],
    [{ location: 'park', activity: 'hiding to tease the squirrel' }, 'mischief', 1],
  ];
  for (const [experience, trait, direction] of cases) {
    const { personality } = evolvePersonality(base, { ...experience, tick: 1000 });
    const move = personality.traits[trait] - base.traits[trait];
    assert.ok(Math.sign(move) === direction, `${JSON.stringify(experience)} should move ${trait} ${direction > 0 ? 'up' : 'down'}, moved ${move}`);
    assert.ok(Math.abs(move) <= 1.5, `one stretch moves ${trait} at most 1.5, moved ${move}`);
  }
  // sleeping does not remake him
  const slept = evolvePersonality(base, { asleep: true, location: 'home', tick: 1000 });
  assert.deepEqual(slept.personality.traits, base.traits);
  // long runs clamp at the ends and never leave 0-100
  let p = withTraits({ pride: 99.5 });
  let q = withTraits({ bravery: 0.5 });
  for (let i = 0; i < 30; i += 1) {
    p = evolvePersonality(p, { finished: true, location: 'workbench', tick: 1000 + i * 200 }).personality;
    q = evolvePersonality(q, { location: 'home', activity: 'looking out the window', weather: { alerts: ['blizzard'] }, tick: 1100 + i * 200 }).personality;
  }
  for (const t of TRAITS) {
    assert.ok(p.traits[t] >= 0 && p.traits[t] <= 100, `${t} clamped: ${p.traits[t]}`);
    assert.ok(q.traits[t] >= 0 && q.traits[t] <= 100, `${t} clamped: ${q.traits[t]}`);
  }
  assert.ok(p.traits.pride > 99, `pride asymptotes near the ceiling: ${p.traits.pride}`);
  assert.ok(q.traits.bravery < 1, `bravery asymptotes near the floor: ${q.traits.bravery}`);
});

test('likes are learned from experience, reinforced, soured and capped', () => {
  const base = defaultPersonality();
  const bakery = evolvePersonality(base, {
    location: 'town', activity: 'peering in the bakery window',
    needsBefore: { hunger: 85, happiness: 50, curiosity: 80 }, tick: 1000,
  }).personality;
  const bakeryLike = bakery.likes.find((l) => l.thing === 'bakery windows');
  assert.ok(bakeryLike && bakeryLike.strength >= 5 && bakeryLike.kind === 'food', 'hungry bakery visit teaches a like');
  const soup = evolvePersonality(base, {
    location: 'home', activity: 'cooking soup', needsBefore: { hunger: 90, happiness: 50, curiosity: 40 }, tick: 1000,
  }).personality;
  assert.ok(soup.likes.find((l) => l.thing === 'hot soup on a cold day').strength > 34, 'soup while hungry reinforces');
  const blizzard = evolvePersonality(base, {
    location: 'park', activity: 'walking', weather: { sky: 'snow', alerts: ['blizzard'] }, tick: 1000,
  }).personality;
  assert.ok(blizzard.likes.find((l) => l.thing === 'blizzards').strength < -38, 'blizzard outdoors deepens the dislike');
  const gift = evolvePersonality(base, { mail: true, gift: true, giftThing: 'a small teddy bear', tick: 1000 }).personality;
  assert.ok(gift.likes.find((l) => l.thing === 'a small teddy bear')?.strength > 0, 'the gift itself is learned');
  assert.ok(gift.likes.find((l) => l.thing === 'gifts and letters from visitors').strength > 38);
  // cap: the weakest feelings are forgotten first
  let p = base;
  for (let i = 0; i < 40; i += 1) p = learnPreference(p, `thing ${i}`, i + 1, 'thing');
  assert.equal(p.likes.length, PERSONALITY_CAPS.likes);
  assert.ok(p.likes.some((l) => l.thing === 'thing 39'), 'strongest survives the cap');
  assert.ok(!p.likes.some((l) => l.thing === 'thing 0'), 'weakest is forgotten');
  for (const l of p.likes) assert.ok(l.strength >= -100 && l.strength <= 100);
  // souring past zero flips a like into a dislike, then forgets it at zero
  const soured = learnPreference(base, 'the library', -45, 'place');
  assert.ok(soured.likes.find((l) => l.thing === 'the library').strength < 0);
});

test('realizations are occasional, journal-shaped and rate-limited', () => {
  const nearBand = withTraits({ bravery: 44.9 }); // town trip crosses into 'quietly brave'
  const first = evolvePersonality(nearBand, { location: 'town', activity: 'strolling', tick: 1000 });
  assert.match(first.realization, /^He realizes he/);
  assert.equal(first.personality.lastRealizationTick, 1000);
  // crossing again inside the gap stays quiet
  const again = evolvePersonality(
    { ...first.personality, traits: { ...first.personality.traits, sociability: 69.8 } },
    { mail: true, gift: true, returningVisitor: true, tick: 1010 },
  );
  assert.equal(again.realization, null, 'rate-limited inside the gap');
  // no crossing, no epiphany
  const plain = evolvePersonality(defaultPersonality(), { location: 'town', activity: 'strolling', tick: 5000 });
  assert.equal(plain.realization, null);
});

test('self-concept refreshes about weekly from traits and likes, no API involved', () => {
  const stale = { ...withTraits({ bravery: 90, mischief: 85 }), lastSelfConceptAt: '2026-12-01T00:00:00.000Z', selfConcept: 'I am somebody else entirely.' };
  const refreshed = evolvePersonality(stale, { location: 'town', tick: 1000, now: new Date('2026-12-23T12:00:00Z') });
  assert.match(refreshed.personality.selfConcept, /bold/);
  assert.equal(refreshed.personality.lastSelfConceptAt, '2026-12-23T12:00:00.000Z');
  const fresh = evolvePersonality(refreshed.personality, { location: 'town', tick: 1001, now: new Date('2026-12-24T12:00:00Z') });
  assert.equal(fresh.personality.selfConcept, refreshed.personality.selfConcept, 'not rewritten daily');
});

test('the decision and reflection prompts carry his personality in words', () => {
  const state = { ...newWorld(), name: 'Noodle', personality: withTraits({ bravery: 82, tidiness: 12 }) };
  const prompt = buildPrompt({ state, weather: { summary: 'clear' }, time: TIME, allowed: ALL, reason: null, book: null });
  assert.match(prompt, /PERSONALITY/);
  assert.match(prompt, /bravery 82\/100 \(bold/);
  assert.match(prompt, /tidiness 12\/100 \(happily messy\)/);
  assert.match(prompt, /Learned likes:[^\n]*making things by hand/); // likes delimited as untrusted data (H1)
  assert.match(prompt, /Learned dislikes:[^\n]*blizzards/);
  assert.match(prompt, /Counts his coins twice/);
  assert.match(prompt, /SPARINGLY — at most occasionally, never in every entry or reply/);
  assert.match(prompt, /How you see yourself:[^\n]*I am Noodle:/);
  assert.match(prompt, /brave streak pulls you to town/);
  const reflection = buildReflection({ state, time: TIME });
  assert.match(reflection, /PERSONALITY/);
  assert.match(personalityLine(undefined), /sentimentality 74\/100/, 'old states still speak with the seeded voice');
});

test('applyDecision drifts personality with the stretch and journals realizations', () => {
  const state = { ...newWorld(), name: 'Noodle', needs: { hunger: 85, happiness: 50, curiosity: 85 } };
  const next = applyDecision({
    state,
    decision: { location: 'town', activity: 'peering in the bakery window', thought: 'Buns!', say: 'Buns!', mood: 'hungry', nextCuriosity: 'Buns' },
    weather: { summary: 'clear', sky: 'clear', alerts: [] },
    time: TIME, allowed: ALL, reason: null, book: null, source: 'gemini', now: new Date('2026-12-23T16:00:00Z'),
  });
  assert.ok(next.personality.traits.bravery > DEFAULT_TRAITS.bravery, 'a town trip makes him braver');
  assert.ok(next.personality.likes.some((l) => l.thing === 'bakery windows'), 'and teaches the bakery like');
  // a state that predates personality gains it through a decision too
  const old = { ...newWorld(), name: 'Noodle' };
  delete old.personality;
  const migrated = applyDecision({
    state: old,
    decision: { location: 'home', activity: 'tidying', thought: 'Tidy.', say: 'Tidy!', mood: 'calm', nextCuriosity: 'Shelves' },
    weather: { summary: 'clear', sky: 'clear', alerts: [] },
    time: TIME, allowed: ALL, reason: null, book: null, source: 'gemini',
  });
  assert.ok(migrated.personality.traits.tidiness > DEFAULT_TRAITS.tidiness);
  // band crossing lands as its own journal entry after his own words
  const near = { ...newWorld(), name: 'Noodle', ticks: 1000, personality: withTraits({ bravery: 44.9 }) };
  const crossed = applyDecision({
    state: near,
    decision: { location: 'town', activity: 'strolling Main Street', thought: 'Town!', say: 'Town!', mood: 'brave', nextCuriosity: 'Trams' },
    weather: { summary: 'clear', sky: 'clear', alerts: [] },
    time: TIME, allowed: ALL, reason: null, book: null, source: 'gemini',
  });
  assert.equal(crossed.journal.at(-2).text, 'Town!');
  assert.equal(crossed.journal.at(-1).source, 'realization');
  assert.match(crossed.journal.at(-1).text, /^He realizes he/);
});

test('instinct speaks in his dominant trait and steers toward its places', () => {
  const brave = withTraits({ bravery: 95, sentimentality: 20, tidiness: 20, sociability: 20, pride: 20, mischief: 20 });
  assert.equal(dominantTrait(brave), 'bravery');
  const flavor = traitFlavor(brave, () => 0);
  assert.equal(flavor.trait, 'bravery');
  assert.match(flavor.thought, /never stood exactly here|interesting lives/);
  const flat = withTraits({ bravery: 40, tidiness: 41, pride: 42, sentimentality: 43, mischief: 44, sociability: 45 });
  assert.equal(traitFlavor(flat, () => 0), null, 'no dominant trait, no forced flavor');
  // free choice: brave Noodle heads for town; tidy Noodle stays home
  const base = { ...newWorld(), name: 'Noodle', journal: [{ location: 'shops' }], needs: { hunger: 20, happiness: 60, curiosity: 40 } };
  base.now = { ...base.now, location: 'library' };
  const seqB = [0.9, 0.1, 0.1, 0.1]; const braveChoice = instinct({ state: { ...base, personality: brave }, allowed: ALL, reason: null, weather: null, rand: () => seqB.shift() ?? 0.1 });
  assert.equal(braveChoice.location, 'town');
  const tidy = withTraits({ tidiness: 95, sentimentality: 20, bravery: 20, sociability: 20, pride: 20, mischief: 20 });
  const seqT = [0.9, 0.1, 0.1, 0.1]; const tidyChoice = instinct({ state: { ...base, personality: tidy }, allowed: ALL, reason: null, weather: null, rand: () => seqT.shift() ?? 0.1 });
  assert.equal(tidyChoice.location, 'home');
  assert.match(tidyChoice.thought, /sorted|tidy corner/i, 'the moment itself is tidy-flavored');
});

test('mail carries personality into the Gemini prompt, the fallback reply and his traits', async () => {
  const issues = [{ number: 7, title: 'For Noodle: a small teddy bear', body: 'Name: Maya\nItem: a small teddy bear\nMessage: For Noodle, from a friend.', user: { login: 'maya' } }];
  const prompts = [];
  const fetchImpl = async (url, options) => {
    if (String(url).includes('api.github.com')) return { ok: true, status: 200, json: async () => issues };
    prompts.push(JSON.parse(options.body).contents[0].parts[0].text);
    return { ok: true, status: 200, json: async () => ({ candidates: [{ content: { parts: [{ text: JSON.stringify({ reply: 'Maya! A bear!', journal: 'Maya brought a bear.', note: 'From Maya.' }) }] } }] }) };
  };
  const state = { ...newWorld(), name: 'Noodle' };
  const result = await processMail(state, { fetchImpl, now: new Date('2026-12-23T16:00:00Z'), env: { GEMINI_API_KEY: 'test-key' } });
  assert.equal(result.delivered.length, 1);
  assert.match(prompts[0], /PERSONALITY/);
  assert.match(prompts[0], /SPARINGLY/);
  assert.ok(result.state.personality.traits.sociability > DEFAULT_TRAITS.sociability, 'a visitor makes him more sociable');
  assert.ok(result.state.personality.traits.sentimentality > DEFAULT_TRAITS.sentimentality);
  assert.ok(result.state.personality.likes.some((l) => l.thing === 'teddy bear gifts'), 'learned like is the safe kind, not the raw gift name (H1)');
  // instinct fallback reply is trait-flavored about one time in three
  const sentimental = withTraits({ sentimentality: 90 });
  const flavored = instinctReply({ name: 'Maya', item: 'a small teddy bear', kind: 'teddy', seed: 9, personality: sentimental });
  assert.match(flavored.reply, /already part of the house/);
  const plain = instinctReply({ name: 'Maya', item: 'a small teddy bear', kind: 'teddy', seed: 10, personality: sentimental });
  assert.doesNotMatch(plain.reply, /already part of the house/);
});

test('aboutNoodle shapes the diary section and survives missing or corrupt state', () => {
  const about = aboutNoodle(newWorld());
  assert.deepEqual(about.traits.map((t) => t.label), ['Bravery', 'Tidiness', 'Pride', 'Sentimentality', 'Mischief', 'Sociability']);
  assert.deepEqual(about.traits.map((t) => t.fill), TRAITS.map((t) => DEFAULT_TRAITS[t]));
  assert.equal(about.dominant, 'sentimentality');
  assert.match(about.traits[3].descriptor, /deeply sentimental/);
  assert.ok(about.likes.length >= 4 && about.likes.every((l) => !('strength' in l)));
  assert.ok(about.dislikes.every((l) => !('strength' in l)) && about.dislikes.some((l) => l.thing === 'blizzards'));
  assert.ok(about.quirks.length >= 1 && about.catchphrases.length >= 1);
  assert.match(about.selfConcept, /^I am Noodle:/);
  // pre-migration and corrupt states render as the seeded Noodle
  for (const state of [{}, null, { personality: 'nope' }, { personality: { traits: { bravery: 'x' }, likes: [null, { thing: 'mud', strength: -500 }] } }]) {
    const shaped = aboutNoodle(state);
    assert.equal(shaped.traits.length, 6);
    assert.ok(shaped.traits.every((t) => t.fill >= 0 && t.fill <= 100 && t.descriptor && !('value' in t)));
    assert.ok(shaped.selfConcept.length > 0);
  }
  const corrupt = aboutNoodle({ personality: { traits: { bravery: 250 }, likes: [{ thing: 'mud', strength: -500 }] } });
  assert.equal(corrupt.traits[0].fill, 100);
  assert.deepEqual(corrupt.dislikes, [{ thing: 'mud', kind: 'thing' }]);
  // the UI mirror and the brain defaults agree
  const brain = defaultPersonality();
  assert.deepEqual(about.traits.map((t) => t.fill), TRAITS.map((t) => brain.traits[t]));
  assert.deepEqual(about.likes.map((l) => l.thing), brain.likes.filter((l) => l.strength > 0).map((l) => l.thing));
  assert.deepEqual(about.quirks, brain.quirks);
  assert.deepEqual(about.catchphrases, brain.catchphrases);
  assert.equal(about.selfConcept, brain.selfConcept);
});

test('about display hides raw numbers entirely (user, Dec 23)', () => {
  const about = aboutNoodle(newWorld());
  // no score/weight fields, and no +/- weight or /100 strings in any display text
  for (const t of about.traits) assert.ok(!('value' in t) && !/\d/.test(`${t.label} ${t.descriptor}`));
  for (const l of [...about.likes, ...about.dislikes]) assert.ok(!('strength' in l) && !/^[+-]\d/.test(l.thing));
  const ui = readFileSync(new URL('../site/js/ui.js', import.meta.url), 'utf8');
  assert.doesNotMatch(ui, /about-trait-value|about-strength|\/100 —|\+\$\{item\.strength\}/);
  const css = readFileSync(new URL('../site/style.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /about-trait-value|about-strength/);
});
