import test from 'node:test';
import assert from 'node:assert/strict';
import { giftUseMoment, giftUseDue, pickGift, recordGiftUse, giftMentioned, GIFT_USE_COOLDOWN_TICKS } from '../brain/giftUse.mjs';
import { giftKind } from '../brain/mail.mjs';
import { instinct } from '../brain/instinct.mjs';
import { SPOTS, NODES, route } from '../site/js/nav.js';
import { BUILDINGS } from '../site/js/interiors.js';
import { GIFT_SPOTS, giftPlace } from '../site/js/giftSpots.js';
import { resolveCollisions } from '../site/js/firstPerson.js';

const state = (over = {}) => ({
  ticks: 1000,
  gifts: [
    { id: 'gift-1', name: 'a radio', kind: 'radio', from: 'Maya' },
    { id: 'gift-2', name: 'a teddy bear', kind: 'teddy', from: 'Sam', lastUsedTick: 900, uses: 2 },
    { id: 'gift-3', name: 'a blue mug', kind: 'mug', from: 'Jo', lastUsedTick: 950, uses: 1 },
  ],
  personality: { traits: { sentimentality: 74 } },
  needs: { hunger: 20, happiness: 60, curiosity: 40 },
  now: { location: 'home', activity: 'pottering' },
  journal: [],
  ...over,
});

test('gift use: least-recently-used first, names gift and giver', () => {
  assert.equal(pickGift(state()).id, 'gift-1'); // never used
  const m = giftUseMoment(state(), { rand: () => 0 });
  assert.equal(m.location, 'home');
  assert.match(m.activity, /radio/);
  assert.match(m.thought, /Maya/);
});

test('gift use: cooldown bounds frequency, chance bounds the rest', () => {
  const s = state({ giftUse: { lastTick: 1000 } });
  assert.equal(giftUseDue(s), false);
  assert.equal(giftUseMoment(s, { rand: () => 0 }), null);
  s.ticks += GIFT_USE_COOLDOWN_TICKS;
  assert.equal(giftUseDue(s), true);
  assert.equal(giftUseMoment(state(), { rand: () => 0.99 }), null); // chance gate
  // over many free decisions it happens sometimes, never always
  let hits = 0;
  for (let i = 0; i < 200; i += 1) if (giftUseMoment(state(), { rand: Math.random })) hits += 1;
  assert.ok(hits > 20 && hits < 140, `hits ${hits}/200`);
});

test('gift use: recording sets lastUsed, counter and cooldown; rotation moves on', () => {
  const s = state();
  assert.equal(recordGiftUse(s, 'gift-1', '2026-12-24T00:00:00Z'), true);
  assert.equal(s.gifts[0].uses, 1);
  assert.equal(s.gifts[0].lastUsedTick, 1000);
  assert.equal(s.giftUse.lastGiftId, 'gift-1');
  s.ticks += GIFT_USE_COOLDOWN_TICKS;
  assert.equal(pickGift(s).id, 'gift-2'); // oldest lastUsed now
});

test('gift use: Gemini naming a gift at home counts; elsewhere does not', () => {
  assert.equal(giftMentioned(state(), { location: 'home', activity: 'cocoa time', thought: 'the blue mug again' })?.id, 'gift-3');
  assert.equal(giftMentioned(state(), { location: 'town', activity: 'x', thought: 'a radio' }), null);
});

test('gift use: instinct home moment uses a gift; radio is its own kind', () => {
  assert.equal(giftKind('a little radio'), 'radio');
  const out = instinct({ state: state(), allowed: ['home'], reason: null, weather: null, rand: () => 0 });
  assert.equal(out.giftUse?.id, 'gift-1');
  assert.match(out.thought, /radio/);
});

test('gifts easier to find: named eye-level spots, diary place names', () => {
  assert.ok(GIFT_SPOTS.length >= 8);
  for (const spot of GIFT_SPOTS) assert.ok(spot.place.length > 3 && spot.pos.length === 3);
  assert.match(giftPlace(0), /rug/);
  // first spots are inside the cottage footprint
  for (const spot of GIFT_SPOTS.slice(0, 6)) {
    assert.ok(spot.pos[0] > -14.1 && spot.pos[0] < 0.1 && spot.pos[2] > -8.1 && spot.pos[2] < 0.1, spot.place);
  }
});

// bed geometry (house.js): centre (-6.9,-6.1), headboard east x=-5.4,
// pillow centre x=-5.88, mattress x -8.35..-5.45, z -6.88..-5.32
const BED = { x0: -8.55, x1: -5.25, z0: -7.0, z1: -5.05 };

test('bedroom: no home spot stands inside the bed', () => {
  for (const name of ['home', 'homeWindow', 'homeShelf', 'renoStand']) {
    const [x, , z] = SPOTS[name].pos;
    assert.ok(!(x > BED.x0 && x < BED.x1 && z > BED.z0 && z < BED.z1), `${name} in bed`);
  }
});

test('bedroom: route to sleep approaches from the rug, final leg is the climb', () => {
  assert.equal(SPOTS.sleep.node, 'bedApproach');
  const [ax, az] = NODES.bedApproach;
  assert.ok(az > BED.z1, 'approach south of bed frame');
  const nodes = route('bedside', 'bedApproach');
  assert.equal(nodes.at(-1), 'bedApproach');
  // approach -> sleep pos crosses only the south edge (climb), x stays over mattress
  assert.ok(SPOTS.sleep.pos[0] > BED.x0 && SPOTS.sleep.pos[0] < BED.x1);
});

test('bedroom: sleeping head on pillow, clear of headboard and wall', () => {
  // head centre offset under sleep rotation (nav.settle): (+1.231,+0.092,-0.121), head r 0.52
  const [x, y, z] = SPOTS.sleep.pos;
  const head = [x + 1.231, y + 0.092, z - 0.121];
  assert.ok(Math.abs(head[0] - -5.88) < 0.2, `head x ${head[0]} on pillow`);
  assert.ok(head[0] + 0.52 < -5.35, `head east edge ${head[0] + 0.52} clear of headboard -5.4`);
  assert.ok(head[2] > -6.88 + 0.4 && head[2] < -5.32 - 0.4, 'head centred on mattress width');
  assert.ok(head[1] > 0.75 && head[1] < 1.15, 'head resting at pillow height');
});

test('bedroom: visitor cannot walk through the bed', () => {
  const cottage = BUILDINGS.find((b) => b.id === 'cottage');
  const v = { x: -6.9, z: -4.6 };
  // step north into the bed repeatedly; collision keeps him south of frame
  for (let i = 0; i < 20; i += 1) { v.z -= 0.1; resolveCollisions(v, cottage.blockers, 0); }
  assert.ok(v.z >= BED.z1 - 0.01, `visitor stopped at z=${v.z}`);
});
