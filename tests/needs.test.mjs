import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanNeeds, nextNeeds, needsLine, DEFAULT_NEEDS } from '../site/js/rules.js';
import { meterRows } from '../site/js/needsMeter.js';
import { ensureNeeds, newWorld } from '../brain/state.mjs';
import { buildPrompt, applyDecision } from '../brain/mind.mjs';
import { instinct } from '../brain/instinct.mjs';

test('needs migration: old worlds gain defaults, corrupt fields are cleaned', () => {
  const old = { name: 'Noodle', ticks: 400 };
  const migrated = ensureNeeds(old);
  assert.equal(migrated.changed, true);
  assert.deepEqual(migrated.state.needs, DEFAULT_NEEDS);
  const again = ensureNeeds(migrated.state);
  assert.equal(again.changed, false, 'migration runs once');
  const corrupt = ensureNeeds({ needs: { hunger: 500, happiness: 'x', curiosity: -3 } });
  assert.deepEqual(corrupt.state.needs, { hunger: 100, happiness: DEFAULT_NEEDS.happiness, curiosity: 0 });
  assert.deepEqual(newWorld().needs, DEFAULT_NEEDS);
  assert.deepEqual(cleanNeeds(undefined), DEFAULT_NEEDS);
});

test('needs evolve sensibly and stay clamped 0-100', () => {
  let n = { hunger: 50, happiness: 50, curiosity: 50 };
  for (let i = 0; i < 40; i += 1) n = nextNeeds(n, { location: 'home', activity: 'tidying' });
  assert.ok(n.hunger >= 95 && n.hunger <= 100, `hunger rises and clamps: ${n.hunger}`);
  const fed = nextNeeds(n, { location: 'home', activity: 'cooking soup' });
  assert.ok(fed.hunger < n.hunger - 30, `eating relieves hunger: ${n.hunger} -> ${fed.hunger}`);
  const town = nextNeeds({ hunger: 20, happiness: 50, curiosity: 50 }, { location: 'town', activity: 'strolling' });
  assert.ok(town.curiosity > 50 && town.happiness > 50, 'town feeds curiosity and happiness');
  const gift = nextNeeds({ hunger: 20, happiness: 50, curiosity: 50 }, { gift: true });
  assert.ok(gift.happiness >= 58, 'a gift lifts him');
  const asleep = nextNeeds({ hunger: 20, happiness: 50, curiosity: 50 }, { asleep: true });
  assert.ok(asleep.hunger === 22, 'sleeping barely hungers');
  for (const v of Object.values(nextNeeds({ hunger: 100, happiness: 100, curiosity: 100 }, { location: 'town', gift: true, finished: true }))) {
    assert.ok(v >= 0 && v <= 100);
  }
});

test('the decision prompt carries his needs and how to answer them', () => {
  const state = { ...newWorld(), name: 'Noodle', needs: { hunger: 88, happiness: 30, curiosity: 92 } };
  const prompt = buildPrompt({
    state, weather: { summary: 'clear' },
    time: { weekday: 'Wednesday', date: 'Dec 23', clock: '10:00', season: 'winter', hour: 10, month: 12 },
    allowed: ['home', 'library', 'workbench', 'garden', 'park', 'shops', 'town'], reason: null, book: null,
  });
  assert.match(prompt, /Hunger 88\/100 \(very hungry\)/);
  assert.match(prompt, /Curiosity 92\/100/);
  assert.match(prompt, /Let your needs steer you/);
  assert.match(needsLine(state.needs), /unhappy|a bit flat/);
});

test('applyDecision evolves needs with the stretch he chose', () => {
  const state = { ...newWorld(), name: 'Noodle', needs: { hunger: 80, happiness: 50, curiosity: 50 } };
  const next = applyDecision({
    state,
    decision: { location: 'home', activity: 'cooking soup', thought: 'Soup.', say: 'Soup!', mood: 'hungry', nextCuriosity: 'Soup' },
    weather: { summary: 'clear', sky: 'clear', alerts: [] },
    time: { date: 'Dec 23', clock: '12:00', hour: 12, month: 12 },
    allowed: ['home', 'library', 'workbench', 'garden', 'park', 'shops', 'town'],
    reason: null, book: null, source: 'gemini',
  });
  assert.ok(next.needs.hunger < 50, `cooking fed him: ${next.needs.hunger}`);
  const old = { ...newWorld(), name: 'Noodle' };
  delete old.needs;
  const migrated = applyDecision({
    state: old,
    decision: { location: 'town', activity: 'strolling', thought: 'Town.', say: 'Town!', mood: 'curious', nextCuriosity: 'Trams' },
    weather: { summary: 'clear', sky: 'clear', alerts: [] },
    time: { date: 'Dec 23', clock: '12:00', hour: 12, month: 12 },
    allowed: ['home', 'town'], reason: null, book: null, source: 'gemini',
  });
  assert.ok(migrated.needs.curiosity > DEFAULT_NEEDS.curiosity, 'needs appear even if state predates them');
});

test('instinct answers hunger, curiosity and unhappiness', () => {
  const base = { ...newWorld(), name: 'Noodle', journal: [{ location: 'shops' }] };
  const hungry = instinct({ state: { ...base, needs: { hunger: 90, happiness: 60, curiosity: 40 } }, allowed: ['home', 'park', 'town'], reason: null, weather: null, rand: () => 0.5 });
  assert.equal(hungry.location, 'home');
  assert.match(hungry.activity, /cook|soup/i);
  const curious = instinct({ state: { ...base, needs: { hunger: 20, happiness: 60, curiosity: 95 } }, allowed: ['home', 'town', 'library'], reason: null, weather: null, rand: () => 0.5 });
  assert.equal(curious.location, 'town');
  const flat = instinct({ state: { ...base, needs: { hunger: 20, happiness: 15, curiosity: 40 } }, allowed: ['home', 'park'], reason: null, weather: null, rand: () => 0.5 });
  assert.equal(flat.location, 'park');
});

test('meter rows: four meters, hunger inverted for colour', () => {
  const rows = meterRows({ energy: 70, needs: { hunger: 90, happiness: 80, curiosity: 45 } });
  assert.deepEqual(rows.map((r) => r.label), ['Hunger', 'Energy', 'Happy', 'Curious']);
  assert.equal(rows[0].level, 'low', 'very hungry reads as low/bad');
  assert.equal(rows[2].level, 'good');
  assert.equal(rows[1].value, 70);
  assert.deepEqual(meterRows({}).map((r) => r.value), [DEFAULT_NEEDS.hunger, 80, DEFAULT_NEEDS.happiness, DEFAULT_NEEDS.curiosity]);
});
