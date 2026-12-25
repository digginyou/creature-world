import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { interpret, localTime, snowpackAfter, seedSnowpack } from '../brain/weather.mjs';
import { parseIssue, sanitize, trimToFit, giftKind, giftColor, processMail } from '../brain/mail.mjs';
import { allowedLocations, INDOORS } from '../site/js/rules.js';
import { cleanParts, newWorld, renameCreature } from '../brain/state.mjs';
import { tick } from '../brain/tick.mjs';

const NOON = new Date('2026-12-08T14:00:00Z'); // 9am in Winnipeg: before the bright-day window
const MIDDAY = new Date('2026-12-08T17:00:00Z'); // 12pm in Winnipeg
const LATE = new Date('2026-12-08T21:30:00Z'); // 4:30pm in Winnipeg
const NIGHT = new Date('2026-12-08T09:00:00Z'); // small hours in Winnipeg
const calm = { temperature_2m: -8, apparent_temperature: -13, weather_code: 1, wind_speed_10m: 12, wind_gusts_10m: 20, visibility: 20000, snow_depth: 0.1, cloud_cover: 20, is_day: 1 };
const blizzard = { ...calm, weather_code: 75, wind_speed_10m: 55, wind_gusts_10m: 80, visibility: 300 };

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body });
function fakeNet({ current = calm, reply, geminiStatus = 200, weatherDown = false, calls = [] }) {
  return async (url, options) => {
    calls.push({ url, options });
    if (url.includes('air-quality')) return json({ current: { us_aqi: 20 } });
    if (url.includes('api.open-meteo')) return weatherDown ? json({}, 500) : json({ current });
    if (url.includes('list=search')) return json({ query: { search: [{ title: 'Winnipeg' }] } });
    if (url.includes('page/summary')) return json({ title: 'Winnipeg', extract: 'Winnipeg is the capital of Manitoba.' });
    if (geminiStatus !== 200) return json({ error: { message: `bad key SECRET123` } }, geminiStatus);
    return json({ candidates: [{ content: { parts: [{ text: JSON.stringify(reply) }] } }] });
  };
}
async function world(fn) {
  const dir = await mkdtemp(path.join(tmpdir(), 'cw-'));
  try { await fn(path.join(dir, 'world.json')); } finally { await rm(dir, { recursive: true }); }
}
const quiet = () => {};
// DECIDE_EVERY_MINUTES 0 turns off the quiet-wake gate: these tests are each one decision
const env = { GEMINI_API_KEY: 'SECRET123', DECIDE_EVERY_MINUTES: '0' };
const live = { GEMINI_API_KEY: 'SECRET123' };

test('Winnipeg time, including daylight saving', () => {
  assert.equal(localTime(new Date('2026-01-15T18:00:00Z')).clock, '12:00');
  assert.equal(localTime(new Date('2026-07-01T18:00:00Z')).clock, '13:00');
});

test('weather is read as blizzard or calm', () => {
  assert.ok(interpret(blizzard).alerts.includes('blizzard'));
  assert.deepEqual(interpret(calm).alerts, []);
  assert.deepEqual(allowedLocations(interpret(blizzard), localTime(NOON), 80).allowed, INDOORS);
});

test('light snow the weather code misses still snows', () => {
  const w = interpret({ ...calm, weather_code: 3, snowfall: 0.4, snow_depth: 0 });
  assert.equal(w.sky, 'snow');
  assert.match(w.summary, /^snowing/);
});

test('the snowpack accumulates, melts, and seeds from the past week', () => {
  assert.ok(snowpackAfter(0, { snowfall: 2, temp: -8 }, 1) >= 0.019);
  assert.ok(snowpackAfter(0.1, { snowfall: 0, temp: 5 }, 2) < 0.1);
  assert.equal(snowpackAfter(0, { snowfall: 0, temp: -8 }, 1), 0);
  assert.equal(seedSnowpack({ snowfall: [1, 2, 0.5], temperature_2m: [-5, -2, 3] }), 0.021);
});

test('snow that fell stays on his ground after the sky clears', () => world(async (file) => {
  const snowy = { ...calm, weather_code: 3, snowfall: 2, snow_depth: 0 };
  const first = await tick({ file, env, now: NOON, log: quiet, fetchImpl: fakeNet({ current: snowy, reply: { location: 'park', thought: 'snow!' } }) });
  assert.ok(first.snowpack > 0, `snowpack ${first.snowpack}`);
  assert.equal(first.weather.snowDepth, first.snowpack); // the model said 0; his ground disagrees
  const later = await tick({ file, env, now: new Date(NOON.getTime() + 45 * 60000), log: quiet, fetchImpl: fakeNet({ current: { ...calm, snow_depth: 0 }, reply: { location: 'park', thought: 'still white out' } }) });
  assert.ok(later.weather.snowDepth > 0.01, `depth ${later.weather.snowDepth}`);
}));

const mailIssue = (number, body, title = 'For Button: a small teddy bear') => ({ number, title, body, user: { login: 'maya' } });
const mailFetch = (issues) => async (url) => {
  if (String(url).includes('api.github.com')) return { ok: true, status: 200, json: async () => issues };
  return { ok: true, status: 200, json: async () => ({}) };
};

test('visitor mail is parsed, cleaned, and turned into the right gift', () => {
  const parsed = parseIssue(mailIssue(7, 'Name: Maya\nItem: a small teddy bear\nMessage: For Button, from a friend.'));
  assert.deepEqual([parsed.name, parsed.item, parsed.message], ['Maya', 'a small teddy bear', 'For Button, from a friend.']);
  const noteOnly = parseIssue(mailIssue(12, 'Name: Orion\nItem:\nMessage: Just a note, no gift.', 'For Button: a note'));
  assert.deepEqual([noteOnly.item, noteOnly.message], ['', 'Just a note, no gift.']);
  assert.equal(parseIssue({ number: 8, title: 'Bug report', body: 'x' }), null);
  assert.equal(sanitize('see https://spam.example now', 50), 'see now');
  assert.equal(
    trimToFit('Thank you, Orion, for the brass key and for reaching me without requiring a single hub or git anywhere. This small brass key does not turn the lock on the biscuit tin, but I have polished it until it looks like an accessory for a very small parade.', 120),
    'Thank you, Orion, for the brass key and for reaching me without requiring a single hub or git anywhere.',
  );
  assert.ok(!trimToFit('A very long sentence with no full stop keeps going and going and going and going', 40).endsWith('goin'));
  assert.equal(giftKind('a small teddy bear'), 'teddy');
  assert.equal(giftKind('a red mug'), 'mug');
  assert.equal(giftKind('something mysterious'), 'parcel'); // Dec 25: only truly unknown names wrap
  assert.equal(giftColor('a red mug', 'Maya'), '#b03a2e');
  assert.equal(giftColor('a mug', 'Maya'), giftColor('a mug', 'Maya'));
});

test('he answers his mail, keeps the gift, and remembers the visitor', async () => {
  const state = newWorld();
  state.now = { location: 'home', activity: 'tidying', mood: 'calm', thought: '', say: '', source: 'instinct' };
  const issues = [mailIssue(7, 'Name: Maya\nItem: a small teddy bear\nMessage: For Button, from a friend.')];
  const first = await processMail(state, { fetchImpl: mailFetch(issues), now: NOON, env: {} });
  assert.equal(first.delivered.length, 1);
  assert.equal(first.state.gifts[0].kind, 'teddy');
  assert.equal(first.state.gifts[0].from, 'Maya');
  assert.match(first.state.guestbook[0].reply, /Maya/);
  assert.equal(first.state.visitors[0].visits, 1);
  assert.equal(first.state.journal.at(-1).source, 'mail');
  const again = await processMail(first.state, { fetchImpl: mailFetch(issues), now: NOON, env: {} });
  assert.equal(again.delivered.length, 0); // the same letter is never answered twice
  const back = await processMail(first.state, { fetchImpl: mailFetch([mailIssue(9, 'Name: Maya\nItem:\nMessage: Me again!', 'For Button: a note')]), now: NOON, env: {} });
  assert.equal(back.state.visitors[0].visits, 2);
  assert.equal(back.state.gifts.length, 1); // a note with no gift must not invent one from the Message line
  assert.equal(back.state.guestbook.at(-1).item, null);
});

test('link spam gets a funny decline and no gift', async () => {
  const state = newWorld();
  const issues = [mailIssue(11, 'Name: Deals\nItem: a free car\nMessage: visit https://spam.example now')];
  const result = await processMail(state, { fetchImpl: mailFetch(issues), now: NOON, env: {} });
  assert.equal(result.state.gifts.length, 0);
  assert.equal(result.state.guestbook[0].declined, true);
});

test('a gift arriving mid-stretch still lands in his world', () => world(async (file) => {
  const base = fakeNet({ current: calm, reply: { location: 'home', thought: 'mail day' } });
  const fetchImpl = async (url, options) => (String(url).includes('api.github.com')
    ? { ok: true, status: 200, json: async () => [mailIssue(21, 'Name: Maya\nItem: a small teddy bear\nMessage: For Button.')] }
    : base(url, options));
  const saved = await tick({ file, env, now: NOON, log: quiet, fetchImpl });
  assert.equal(saved.gifts.length, 1);
  assert.equal(saved.gifts[0].kind, 'teddy');
  assert.match(saved.guestbook[0].reply, /Maya/);
}));

test('he stays in during a blizzard even if the AI says go out', () => world(async (file) => {
  const next = await tick({ file, env, now: NOON, log: quiet, fetchImpl: fakeNet({ current: blizzard, reply: { location: 'park', thought: 'picnic!' } }) });
  assert.ok(INDOORS.includes(next.now.location));
  assert.notEqual(next.now.thought, 'picnic!');
  // the substituted entry is instinct's, and it must say so
  assert.equal(next.now.source, 'instinct');
  assert.equal(next.journal.at(-1).source, 'instinct');
}));

test('he reads a book, and his life is saved', () => world(async (file) => {
  const reply = { location: 'library', name: 'Biscuit', activity: 'reading', thought: 'Manitoba has a capital!', say: 'Fancy.', book: { learned: 'It is the capital.', joke: 'No capital for me.' } };
  await tick({ file, env, now: NOON, log: quiet, fetchImpl: fakeNet({ reply }) });
  const saved = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.name, 'Biscuit');
  assert.equal(saved.books[0].topic, 'Winnipeg');
  assert.equal(saved.now.source, 'gemini');
}));

test('inventions get built over several visits', () => world(async (file) => {
  const at = new Date().toISOString();
  await writeFile(file, JSON.stringify({ ...newWorld(), finds: ['a', 'b', 'c'].map((n) => ({ name: `find ${n}`, kind: 'stone', color: '#888888', at })) }));
  const reply = { location: 'workbench', thought: 'x', invention: { name: 'Sock Warmer', parts: [{ shape: 'box' }] }, work: 60 };
  const net = fakeNet({ reply });
  for (let i = 0; i < 3; i += 1) {
    await tick({ file, env, now: NOON, log: quiet, fetchImpl: net });
    const saved = JSON.parse(await readFile(file, 'utf8'));
    saved.journal = []; // forget the visit so restlessness does not apply in this test
    await writeFile(file, JSON.stringify(saved));
  }
  const saved = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.inventions.length, 1);
  assert.equal(saved.inventions[0].progress, 100);
  assert.ok(saved.inventions[0].inspiredBy.length >= 2);
  assert.ok(saved.finds.filter((f) => f.used).length >= 2);
}));

test('he cannot invent without treasures from outside', () => world(async (file) => {
  const reply = { location: 'workbench', thought: 'x', invention: { name: 'Nothing Yet', parts: [{ shape: 'box' }] } };
  const next = await tick({ file, env, now: NOON, log: quiet, fetchImpl: fakeNet({ reply }) });
  assert.equal(next.inventions.length, 0);
}));

test('on a bright day he is outside at midday, even in the cold', () => world(async (file) => {
  const next = await tick({ file, env, now: MIDDAY, log: quiet, fetchImpl: fakeNet({ reply: { location: 'library', thought: 'books' } }) });
  assert.ok(['garden', 'park'].includes(next.now.location), next.now.location);
}));

test('he explores outside at least once a day', () => world(async (file) => {
  const next = await tick({ file, env, now: LATE, log: quiet, fetchImpl: fakeNet({ current: { ...calm, weather_code: 3, cloud_cover: 90 }, reply: { location: 'library', thought: 'books' } }) });
  assert.ok(['garden', 'park'].includes(next.now.location), next.now.location);
  assert.ok(next.finds.length >= 0);
}));

test('when the weather keeps him in, he may read for hours but not all day', () => world(async (file) => {
  const at = NOON.toISOString();
  const day = (n) => Array.from({ length: n }, () => ({ at, clock: '2026-12-08 08:00', location: 'library', text: 'x', weather: 'x' }));
  const net = () => fakeNet({ current: blizzard, reply: { location: 'library', thought: 'still reading' } });
  await writeFile(file, JSON.stringify({ ...newWorld(), journal: day(5) }));
  assert.equal((await tick({ file, env, now: NOON, log: quiet, fetchImpl: net() })).now.location, 'library');
  await writeFile(file, JSON.stringify({ ...newWorld(), journal: day(8) }));
  assert.notEqual((await tick({ file, env, now: NOON, log: quiet, fetchImpl: net() })).now.location, 'library');
}));

test('a rejected key falls back to instinct and is never written down', () => world(async (file) => {
  const logs = [];
  await tick({ file, env, now: NOON, log: (m) => logs.push(m), fetchImpl: fakeNet({ geminiStatus: 401 }) });
  const saved = await readFile(file, 'utf8');
  assert.equal(JSON.parse(saved).now.source, 'instinct');
  assert.ok(!saved.includes('SECRET123'));
  assert.ok(!logs.join().includes('SECRET123'));
}));

test('at 3am he sleeps and no AI call is made', () => world(async (file) => {
  await writeFile(file, JSON.stringify({ ...newWorld(), energy: 50, reflectedAt: NIGHT.toISOString() }));
  const calls = [];
  const next = await tick({ file, env, now: NIGHT, log: quiet, fetchImpl: fakeNet({ calls }) });
  assert.equal(next.now.activity, 'sleeping');
  assert.ok(next.energy > 50);
  assert.ok(!calls.some((c) => c.url.includes('generativelanguage')));
}));

test('weather outage does not stop him', () => world(async (file) => {
  const next = await tick({ file, env: {}, now: NOON, log: quiet, fetchImpl: fakeNet({ weatherDown: true }) });
  assert.equal(next.weather, null);
  assert.equal(next.ticks, 1);
}));

test('a damaged save file is not overwritten', () => world(async (file) => {
  await writeFile(file, '{oops');
  await assert.rejects(tick({ file, env, now: NOON, log: quiet, fetchImpl: fakeNet({}) }));
  assert.equal(await readFile(file, 'utf8'), '{oops');
}));

test('an overlapping run is skipped', () => world(async (file) => {
  await tick({ file, env, now: NOON, log: quiet, fetchImpl: fakeNet({ reply: { location: 'library', thought: 'a' } }) });
  const again = await tick({ file, env: { ...env, MIN_GAP_MINUTES: '20' }, now: new Date(NOON.getTime() + 5 * 60000), log: quiet, fetchImpl: fakeNet({ reply: { location: 'library', thought: 'b' } }) });
  assert.equal(again.ticks, 1);
}));

test('he can settle in and read for several stretches in a row', () => world(async (file) => {
  const net = fakeNet({ reply: { location: 'library', thought: 'more books' } });
  const places = [];
  for (let i = 0; i < 4; i += 1) places.push((await tick({ file, env, now: new Date(NOON.getTime() + i * 1800e3), log: quiet, fetchImpl: net })).now.location);
  assert.deepEqual(places.slice(0, 3), ['library', 'library', 'library'], places.join());
}));

test('wild invention parts are clamped', () => {
  const [p] = cleanParts([{ shape: 'nuke', size: [99, -1, 'a'], color: 'javascript:1', pos: [50, -3, 0] }]);
  assert.equal(p.shape, 'box');
  assert.deepEqual(p.size, [1.2, 0.03, 0.2]);
  assert.deepEqual(p.pos, [0.8, 0, 0]);
  assert.equal(p.color, '#8a6a45');
});

test('repetition guard: tired words are found, echoes are scored, prompt bans them', async () => {
  const { tiredWords, echo, buildPrompt } = await import('../brain/mind.mjs');
  const journal = [
    'The acorn is staging a coup in my pocket.', 'The acorn unionized my washer.', 'My acorn demands a tribunal.', 'Snow is quiet today.',
  ].map((text, i) => ({ clock: `2026-01-05 0${i}:00`, location: 'park', text }));
  assert.ok(tiredWords(journal).includes('acorn'));
  assert.ok(echo('The acorn is staging another coup', journal) >= 0.4);
  assert.ok(echo('A squirrel looks at my arms with suspicion', journal) < 0.2);
  const world = newWorld(new Date('2026-01-05T15:00:00Z'));
  world.journal = journal;
  const prompt = buildPrompt({ state: world, weather: { summary: 'clear' }, time: { weekday: 'Mon', date: '2026-01-05', clock: '09:00', season: 'winter' }, allowed: ['park'], reason: null });
  assert.match(prompt, /must NOT use[^\n]*acorn/);
  assert.match(prompt, /Comedy angle/);
});

test('at bedtime he reflects once, rewriting who he is and what he remembers', () => world(async (file) => {
  const calls = [];
  const reply = { self: 'I am a creature who loves acorns and fears stairs.', story: 'I arrived. I read. I fell in love with the library.' };
  const first = await tick({ file, env, now: NIGHT, log: quiet, fetchImpl: fakeNet({ reply, calls }) });
  assert.match(first.self, /acorns/);
  assert.match(first.story, /library/);
  assert.ok(first.reflectedAt);
  const geminiCalls = calls.filter((c) => c.url.includes('generativelanguage')).length;
  assert.equal(geminiCalls, 1);
  // a second sleeping tick the same night does not reflect again
  await tick({ file, env, now: new Date(NIGHT.getTime() + 1800e3), log: quiet, fetchImpl: fakeNet({ reply, calls }) });
  assert.equal(calls.filter((c) => c.url.includes('generativelanguage')).length, 1);
  assert.ok(!JSON.stringify(first).includes('SECRET123'));
}));

test('on instinct he starts a long-term project, works on it, and finishes it into the world', () => world(async (file) => {
  const first = await tick({ file, env: {}, now: NOON, log: quiet, fetchImpl: fakeNet({}) });
  assert.equal(first.projects.length, 1);
  const kind = first.projects[0].builds;
  // nearly done, in the right place, with the shop supplies the build needs in stock
  const state = { ...first, projects: [{ ...first.projects[0], progress: 97, startedAt: '2020-01-01T00:00:00Z' }], supplies: { ...(first.projects[0].needs ?? {}) } };
  const zone = (await import('../site/js/growth.js')).STRUCTURES[kind].zone;
  await writeFile(file, JSON.stringify(state));
  const reply = { location: zone, thought: 'Working on it.', project: { id: first.projects[0].id, advance: 5, note: 'Hammered.' } };
  const done = await tick({ file, env, now: new Date(NOON.getTime() + 1800e3), log: quiet, fetchImpl: fakeNet({ reply }) });
  assert.equal(done.structures.length, 1);
  assert.equal(done.structures[0].kind, kind);
  assert.ok(done.projects[0].doneAt);
  assert.match(done.milestones.at(-1).text, /Finished building/);
}));

test('if Gemini never proposes a project, he starts one anyway after a few half hours', async () => {
  const { applyDecision } = await import('../brain/mind.mjs');
  const time = { date: '2026-01-05', clock: '10:00', weekday: 'Mon', season: 'winter', hour: 10 };
  const decision = { location: 'garden', thought: 'Hm.' };
  let state = newWorld(new Date('2026-01-05T15:00:00Z'));
  for (let i = 0; i < 3; i += 1) {
    state = applyDecision({ state, decision, weather: null, time, allowed: ['garden', 'park'], reason: null, source: 'gemini' });
    assert.equal(state.projects.length, 0);
  }
  state = applyDecision({ state, decision, weather: null, time, allowed: ['garden', 'park'], reason: null, source: 'gemini' });
  assert.equal(state.projects.length, 1);
  assert.equal((await import('../site/js/growth.js')).STRUCTURES[state.projects[0].builds].zone, 'garden');
});

test('between decisions he wakes up without changing what he is doing', () => world(async (file) => {
  const first = await tick({ file, env: live, now: NOON, log: quiet, fetchImpl: fakeNet({ reply: { location: 'library', thought: 'books' } }) });
  assert.equal(first.ticks, 1);
  assert.ok(first.lastDecisionAt);
  const calls = [];
  const later = await tick({ file, env: live, now: new Date(NOON.getTime() + 5 * 60000), log: quiet, fetchImpl: fakeNet({ calls }) });
  assert.equal(later.ticks, 1);
  assert.equal(later.now.thought, first.now.thought);
  assert.equal(later.now.activity, first.now.activity);
  assert.equal(later.journal.length, first.journal.length);
  assert.ok(!calls.some((c) => c.url.includes('generativelanguage')));
}));

test('the weather still moves while he is absorbed in something', () => world(async (file) => {
  const first = await tick({ file, env: live, now: NOON, log: quiet, fetchImpl: fakeNet({ reply: { location: 'library', thought: 'books' } }) });
  const windier = { ...calm, temperature_2m: 2, weather_code: 3, cloud_cover: 95 };
  const later = await tick({ file, env: live, now: new Date(NOON.getTime() + 5 * 60000), log: quiet, fetchImpl: fakeNet({ current: windier, reply: { location: 'library', thought: 'more' } }) });
  assert.equal(later.ticks, 1);
  assert.equal(later.journal.length, first.journal.length);
  assert.notEqual(later.weather.summary, first.weather.summary);
  assert.equal(later.updatedAt, first.updatedAt); // the weather moved, not his life
}));

test('once the stretch is over he chooses again', () => world(async (file) => {
  await tick({ file, env: live, now: NOON, log: quiet, fetchImpl: fakeNet({ reply: { location: 'library', thought: 'books' } }) });
  const calls = [];
  const later = await tick({ file, env: live, now: new Date(NOON.getTime() + 61 * 60000), log: quiet, fetchImpl: fakeNet({ calls, reply: { location: 'home', thought: 'tea' } }) });
  assert.equal(later.ticks, 2);
  assert.equal(later.now.thought, 'tea');
  assert.ok(calls.some((c) => c.url.includes('generativelanguage')));
}));

test('a storm brings him in before his stretch is over', () => world(async (file) => {
  const at = NOON.toISOString();
  await tick({ file, env: live, now: NOON, log: quiet, fetchImpl: fakeNet({ current: calm, reply: { location: 'park', thought: 'a walk' } }) });
  const saved = JSON.parse(await readFile(file, 'utf8'));
  assert.equal(saved.now.location, 'park');
  const next = await tick({ file, env: live, now: new Date(NOON.getTime() + 5 * 60000), log: quiet, fetchImpl: fakeNet({ current: blizzard, reply: { location: 'park', thought: 'still walking' } }) });
  assert.ok(INDOORS.includes(next.now.location), next.now.location);
  assert.ok(!next.now.thought.includes('still walking'));
  assert.ok(next.journal.at(-1).at > at);
}));

test('the renovation: a planning day, then building from the next day, and it finishes', async () => {
  const { applyDecision } = await import('../brain/mind.mjs');
  const { RENO_STAGES } = await import('../site/js/growth.js');
  const day1 = { date: '2026-01-05', clock: '10:00', weekday: 'Mon', season: 'winter', hour: 10 };
  const day2 = { ...day1, date: '2026-01-06', weekday: 'Tue' };
  const go = (state, time, at = 'home', n = 1) => {
    for (let i = 0; i < n; i += 1) {
      state = applyDecision({ state, decision: { location: at, thought: 'Hm.' }, weather: null, time, allowed: ['home', 'workbench', 'garden', 'park', 'library'], reason: null, source: 'gemini', now: new Date(Date.parse('2026-01-05T16:00:00Z') + (state.ticks ?? 0) * 60000 + i), rand: () => 0.5 });
    }
    return state;
  };
  let state = go(newWorld(new Date('2026-01-05T15:00:00Z')), day1);
  assert.equal(state.reno.stage, 0);
  assert.equal(state.reno.planDate, '2026-01-05');
  state = go(state, day1, 'home', 3);
  assert.equal(state.reno.stage, 0, 'blueprints stay blueprints all day');
  assert.ok(state.reno.progress > 0);
  const away = state.reno.progress;
  state = go(state, day1, 'park');
  assert.equal(state.reno.progress, away, 'no building outdoors');
  state = go(state, day2);
  assert.equal(state.reno.stage, 1, 'framing starts the next day');
  assert.match(state.milestones.at(-1).text, /blueprints/);
  state.reno.stage = RENO_STAGES;
  state.reno.progress = 99;
  state = go(state, day2, 'workbench', 2);
  assert.ok(state.reno.doneAt);
  assert.match(state.milestones.at(-1).text, /five rooms/);
});

test('building needs lumber: he fells a grove tree, replants it, and the wood gets used', async () => {
  const { applyDecision } = await import('../brain/mind.mjs');
  const { GROVE, WOOD_PER_TREE, groveSize } = await import('../site/js/growth.js');
  const time = { date: '2026-01-06', clock: '10:00', weekday: 'Tue', season: 'winter', hour: 10 };
  const base = newWorld(new Date('2026-01-05T15:00:00Z'));
  base.reno = { stage: 2, progress: 10, startedAt: '2020-01-01T00:00:00Z', planDate: '2026-01-05', note: '' };
  const at = new Date('2026-01-06T16:00:00Z');
  const go = (state, location, n = 1) => {
    for (let i = 0; i < n; i += 1) state = applyDecision({ state, decision: { location, thought: 'Hm.' }, weather: null, time, allowed: ['home', 'workbench', 'garden', 'park'], reason: null, source: 'gemini', now: new Date(at.getTime() + i * 1000), rand: () => 0.3 });
    return state;
  };
  let state = go(base, 'home');
  assert.equal(state.forest.felled, 0, 'no felling indoors');
  state = go(state, 'garden');
  assert.equal(state.forest.felled, 1);
  assert.ok(state.wood > 0);
  const slot = Number(Object.keys(state.forest.slots)[0]);
  assert.ok(slot >= 0 && slot < GROVE.length);
  assert.ok(groveSize(state.forest, slot, at.getTime() + 1000) < 0.3, 'a seedling stands where the tree was');
  assert.equal(groveSize(state.forest, slot, at.getTime() + 40 * 86400000), 1, 'full grown again after a month');
  assert.match(state.milestones.at(-1).text, /seedling/);
  const before = state.wood;
  state = go(state, 'home', 3);
  assert.ok(state.wood < before, 'building uses lumber');
  state = go(state, 'garden', 1);
  assert.equal(state.forest.felled, 1, 'enough lumber: no second tree yet');
  assert.ok(WOOD_PER_TREE >= 20);
});


test('the keeper renamed him: Button becomes Noodle, once', () => {
  const before = { name: 'Button', journal: [] };
  const once = renameCreature(before);
  assert.equal(once.changed, true);
  assert.equal(once.state.name, 'Noodle');
  assert.equal(renameCreature(once.state).changed, false);
  assert.equal(renameCreature({ name: 'Pippin' }).changed, false);
});

test('mail filed under the new name parses too', () => {
  const parsed = parseIssue(mailIssue(31, 'Name: Maya\nItem: a scarf\nMessage: For the cold.', 'For Noodle: a scarf'));
  assert.deepEqual([parsed.name, parsed.item, parsed.message], ['Maya', 'a scarf', 'For the cold.']);
});
