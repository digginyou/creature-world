import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { newWorld } from '../brain/state.mjs';
import { applyDecision, buildPrompt } from '../brain/mind.mjs';
import { instinct } from '../brain/instinct.mjs';
import { loadState } from '../brain/tick.mjs';
import { allowedLocations } from '../site/js/rules.js';
import { GOODS, creationNeeds, outstandingNeeds, sellableFinds, sellableCrafts, craftPrice, findPrice } from '../site/js/shopData.js';

const time = { date: '2026-01-05', clock: '10:00', weekday: 'Mon', season: 'winter', hour: 10, month: 1 };
const ALL = ['home', 'library', 'workbench', 'garden', 'park', 'shops'];
const decide = (state, decision, extra = {}) => applyDecision({
  state, decision, weather: null, time, allowed: ALL, reason: null, source: 'gemini',
  now: new Date(Date.parse('2026-01-05T16:00:00Z') + (state.ticks ?? 0) * 60000), rand: () => 0.5, ...extra,
});
const base = () => {
  const s = newWorld(new Date('2026-01-05T15:00:00Z'));
  s.shopsOpenedAt = '2026-01-01T00:00:00Z'; // discovery is tested separately
  s.reno = { stage: 8, progress: 100, doneAt: '2026-01-01T00:00:00Z', startedAt: '2025-12-01T00:00:00Z', planDate: '2025-12-01', note: '' };
  return s;
};

test('old saves without shop fields load with defaults', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'cw-shops-'));
  try {
    const file = path.join(dir, 'world.json');
    const old = newWorld();
    delete old.coins; delete old.supplies; delete old.ledger; delete old.parcel;
    await writeFile(file, JSON.stringify(old));
    const loaded = await loadState(file);
    assert.equal(loaded.coins, 12);
    assert.deepEqual(loaded.supplies, {});
    assert.deepEqual(loaded.ledger, []);
    assert.equal(loaded.parcel, null);
  } finally { await rm(dir, { recursive: true }); }
});

test('the shops are reachable in calm and rain, never in danger', () => {
  const calmW = { alerts: [], sky: 'clear' };
  assert.ok(allowedLocations(calmW, time, 80).allowed.includes('shops'));
  assert.ok(allowedLocations({ alerts: [], sky: 'rain' }, time, 80).allowed.includes('shops'));
  assert.ok(!allowedLocations({ alerts: ['blizzard'], sky: 'blizzard' }, time, 80).allowed.includes('shops'));
  assert.ok(!allowedLocations(calmW, { hour: 2 }, 80).allowed.includes('shops'));
});

test('buying deducts coins, fills a parcel, and unpacks on arrival home', () => {
  let state = decide(base(), { location: 'shops', activity: 'buying a plank', thought: 'A plank!', shop: { buy: 'plank' } });
  assert.equal(state.coins, 12 - GOODS.plank.price);
  assert.deepEqual(state.parcel.items, ['plank']);
  assert.equal(state.supplies.plank ?? 0, 0, 'not unpacked yet');
  assert.equal(state.ledger.at(-1).kind, 'buy');
  assert.equal(state.now.shop.action, 'buy');
  assert.equal(state.now.shop.id, 'hardware');
  state = decide(state, { location: 'park', activity: 'walking home', thought: 'Heavy plank.' });
  assert.ok(state.parcel, 'the park is not home; parcel stays in his arms');
  state = decide(state, { location: 'workbench', activity: 'unpacking', thought: 'Home!' });
  assert.equal(state.parcel, null);
  assert.equal(state.supplies.plank, 1);
});

test('he cannot buy what he cannot afford', () => {
  const s = base();
  s.coins = 1;
  const state = decide(s, { location: 'shops', activity: 'buying glass', thought: 'Shiny!', shop: { buy: 'glass' } });
  assert.equal(state.coins, 1);
  assert.equal(state.parcel, null);
  assert.equal(state.ledger.length, 0);
  assert.equal(state.now.shop.action, 'browse');
});

test('selling a surplus find earns coins; favourites and new finds are protected', () => {
  const s = base();
  const at = (d) => `2026-01-0${d}T00:00:00Z`;
  s.finds = [
    { id: 'f-old', name: 'a smooth grey stone', kind: 'stone', color: '#888888', at: at(1) },
    { id: 'f-gem', name: 'a fractured quartz shard', kind: 'quartz', color: '#ffffff', at: at(2) },
    { id: 'f-used', name: 'a bent copper wire', kind: 'wire', color: '#a8603a', at: at(3), used: true },
    ...[4, 5, 6, 7, 8].map((d) => ({ id: `f-new${d}`, name: `recent find ${d}`, kind: 'leaf', color: '#b0813a', at: at(d) })),
  ];
  assert.deepEqual(sellableFinds(s).map((f) => f.id), ['f-old'], 'only the old common find is sellable');
  // trying to sell the quartz is refused
  let state = decide(s, { location: 'shops', activity: 'selling', thought: 'Hm.', shop: { sell: { find: 'f-gem' } } });
  assert.equal(state.finds.length, 8);
  assert.equal(state.coins, 12);
  // selling the stone works
  state = decide(state, { location: 'shops', activity: 'selling a treasure', thought: 'Coins!', shop: { sell: { find: 'a smooth grey stone' } } });
  assert.equal(state.finds.length, 7);
  assert.equal(state.coins, 12 + findPrice({ kind: 'stone' }));
  assert.equal(state.ledger.at(-1).kind, 'sell');
  assert.equal(state.now.shop.action, 'sell');
});

test('selling a finished creation earns 3-8 coins', () => {
  const s = base();
  s.inventions = [{ id: 'inv-1', name: 'A three-legged stool', progress: 100, parts: Array.from({ length: 9 }, () => ({ shape: 'box', material: 'wood' })), at: '2026-01-01T00:00:00Z' }];
  assert.equal(sellableCrafts(s).length, 1);
  const price = craftPrice(s.inventions[0]);
  assert.ok(price >= 3 && price <= 8, `price ${price}`);
  const state = decide(s, { location: 'shops', activity: 'selling a creation', thought: 'Sold!', shop: { sell: { craft: 'inv-1' } } });
  assert.equal(state.inventions.length, 0);
  assert.equal(state.coins, 12 + price);
});

test('creation needs come from its materials', () => {
  const parts = [
    { material: 'paint' }, { material: 'glass' },
    { material: 'wood' }, { material: 'wood' }, { material: 'wood' }, { material: 'wood' },
    { material: 'iron' },
  ];
  assert.deepEqual(creationNeeds(parts), { paint: 1, glass: 1, plank: 1 });
  assert.deepEqual(creationNeeds([{ material: 'wood' }]), {});
});

test('project building consumes supplies; shortage halves the pace', () => {
  const project = { id: 'p1', name: 'Birdhouse', builds: 'birdhouse', progress: 10, startedAt: '2020-01-01T00:00:00Z', needs: { plank: 2, nails: 1 }, got: {} };
  const stocked = base();
  stocked.projects = [structuredClone(project)];
  stocked.supplies = { plank: 2, nails: 1 };
  let state = decide(stocked, { location: 'garden', activity: 'building', thought: 'Hammering.', project: { id: 'p1', advance: 8 } });
  assert.equal(state.projects[0].progress, 18, 'full pace with supplies in stock');
  assert.equal(state.supplies.plank, 0);
  assert.equal(state.supplies.nails, 0);
  assert.deepEqual(outstandingNeeds(state), {});

  const short = base();
  short.projects = [structuredClone(project)];
  short.supplies = {};
  state = decide(short, { location: 'garden', activity: 'building', thought: 'Hammering.', project: { id: 'p1', advance: 8 } });
  assert.equal(state.projects[0].progress, 14, 'half pace without supplies');
  assert.deepEqual(outstandingNeeds(state), { plank: 2, nails: 1 });
});

test('projects started before the shops opened are not retro-gated', () => {
  const s = base();
  s.projects = [{ id: 'p-old', name: 'Signpost', builds: 'signpost', progress: 50, startedAt: '2020-01-01T00:00:00Z' }];
  const state = decide(s, { location: 'park', activity: 'building', thought: 'Nearly there.', project: { id: 'p-old', advance: 6 } });
  assert.equal(state.projects[0].progress, 56, 'full pace, no needs on an old project');
});

test('the prompt carries the catalog, balance, and the shortage', () => {
  const s = base();
  s.coins = 7;
  s.projects = [{ id: 'p1', name: 'Birdhouse', builds: 'birdhouse', progress: 10, startedAt: '2020-01-01T00:00:00Z', needs: { plank: 2, nails: 1 }, got: {} }];
  const prompt = buildPrompt({ state: s, weather: { summary: 'clear' }, time, allowed: ALL, reason: null, book: null });
  assert.match(prompt, /Timber & Tack/);
  assert.match(prompt, /7 coins/);
  assert.match(prompt, /plank 2/);
  assert.match(prompt, /short: plank x2, tin of nails x1/);
  assert.match(prompt, /ERRAND: go to the shops/);
  assert.match(prompt, /"shop"/);
});

test('the prompt nudges a trade when shelves groan and the purse is full', () => {
  const s = base();
  s.journal = [{ at: '2026-01-04T00:00:00Z', clock: '2026-01-04 10:00', location: 'shops', text: 'Browsed.', weather: 'clear' }];
  s.finds = Array.from({ length: 16 }, (_, i) => ({ id: `f${i}`, name: `common find ${i}`, kind: 'stone', color: '#888888', at: `2025-12-${String(i + 1).padStart(2, '0')}T00:00:00Z` }));
  const prompt = buildPrompt({ state: s, weather: { summary: 'clear' }, time, allowed: ALL, reason: null, book: null });
  assert.match(prompt, /shelves are groaning under 11 surplus treasures/);
  assert.match(prompt, /purse is comfortably full/);
  assert.match(prompt, /browsed the shops and bought nothing/);
});

test('the shops opening is seeded once, with a milestone', () => {
  const s = newWorld(new Date('2026-01-05T15:00:00Z'));
  s.reno = { stage: 8, progress: 100, doneAt: '2026-01-01T00:00:00Z', startedAt: '2025-12-01T00:00:00Z', planDate: '2025-12-01', note: '' };
  let state = decide(s, { location: 'shops', activity: 'exploring the new shops', thought: 'Shops!', shop: { at: 'hardware' } });
  assert.ok(state.shopsOpenedAt);
  assert.match(state.milestones.at(-1).text, /Shops opened/);
  const count = state.milestones.length;
  state = decide(state, { location: 'home', activity: 'tidying', thought: 'Home.' });
  assert.equal(state.milestones.length, count, 'seeded once only');
});

test('instinct runs shop errands: news, shortage, and selling when broke', () => {
  const fresh = newWorld();
  let d = instinct({ state: fresh, allowed: ALL, reason: null, weather: null, rand: () => 0.5 });
  assert.equal(d.location, 'shops', 'new shops get explored');

  const short = base();
  short.journal = [{ at: '2026-01-04T00:00:00Z', clock: '2026-01-04 10:00', location: 'shops', text: 'Saw the shops.', weather: 'clear' }];
  short.projects = [{ id: 'p1', name: 'Birdhouse', builds: 'birdhouse', progress: 10, startedAt: '2020-01-01T00:00:00Z', needs: { plank: 2, nails: 1 }, got: {} }];
  d = instinct({ state: short, allowed: ALL, reason: null, weather: null, rand: () => 0.5 });
  assert.equal(d.location, 'shops');
  assert.equal(d.shop.buy, 'nails', 'cheapest needed first');

  const broke = base();
  broke.journal = short.journal;
  broke.coins = 0;
  broke.projects = short.projects;
  broke.finds = [{ id: 'f1', name: 'a smooth grey stone', kind: 'stone', color: '#888888', at: '2026-01-01T00:00:00Z' },
    ...[2, 3, 4, 5, 6].map((n) => ({ id: `f${n}`, name: `recent ${n}`, kind: 'leaf', color: '#b0813a', at: `2026-01-0${n}T00:00:00Z` }))];
  d = instinct({ state: broke, allowed: ALL, reason: null, weather: null, rand: () => 0.5 });
  assert.equal(d.location, 'shops');
  assert.equal(d.shop.sell.find, 'f1', 'broke with a shortage: sell first');
});

test('hobby purchases land in his life: sketchbook, plant, book', () => {
  let state = decide(base(), { location: 'shops', activity: 'buying a sketchbook', thought: 'Art!', shop: { buy: 'sketchbook' } });
  state = decide(state, { location: 'home', activity: 'sketching the window', thought: 'Lines!' });
  assert.equal(state.sketchbook, true);
  assert.equal(state.sketches, 1, 'the arrival sketch counts');

  state = decide(state, { location: 'shops', activity: 'buying a plant', thought: 'Green!', shop: { buy: 'plant' } });
  state = decide(state, { location: 'home', activity: 'potting the plant', thought: 'Welcome home.' });
  assert.ok(state.plants.some((p) => p.place === 'pot' && /shop/.test(p.name)));

  state = decide(state, { location: 'shops', activity: 'buying a book', thought: 'Reading!', shop: { buy: 'book' } });
  state = decide(state, { location: 'home', activity: 'shelving the book', thought: 'Later.' });
  const bought = state.books.find((b) => b.bought);
  assert.ok(bought && !bought.read);
  // reading it at the library fills in what he learned
  state = decide(state, { location: 'library', activity: 'reading', thought: 'Fascinating.', book: { learned: 'Bees dance.', joke: 'No dance floor.' } },
    { book: { title: bought.topic, url: 'https://en.wikipedia.org/wiki/Honey_bee', extract: 'Bees communicate by dancing.' } });
  const read = state.books.find((b) => b.bought);
  assert.equal(read.read, true);
  assert.equal(read.learned, 'Bees dance.');
});
