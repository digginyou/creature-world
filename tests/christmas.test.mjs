// Christmas in Winterpeg (Dec 24): the Dec 1-Jan 2 window, the
// plaza tree's ground, the walk to it, and the brain noticing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  isChristmas, christmasSeasonYear, CHRISTMAS_TREE, TREE_SPOT,
  christmasBlockers, WREATHS, LIGHT_SPANS, CANDLE_WINDOWS,
  BULB_R, bulbEmissive, haloOpacity,
} from '../site/js/christmasData.js';
import { roadRects, townBlockers } from '../site/js/townLayout.js';
import { SPOTS, NODES, route } from '../site/js/nav.js';
import { mainSpotFor, activityPose } from '../site/js/poseLogic.js';
import { TELEPORTS } from '../site/js/firstPerson.js';
import { nextNeeds } from '../site/js/rules.js';
import { newWorld } from '../brain/state.mjs';
import { buildPrompt, applyDecision, christmasLine } from '../brain/mind.mjs';
import { instinct } from '../brain/instinct.mjs';

const at = (month, day, year = 2026) => ({ month, day, year });

test('the Christmas window is Dec 1 to Jan 2, Winnipeg dates', () => {
  assert.equal(isChristmas(at(11, 30)), false);
  assert.equal(isChristmas(at(12, 1)), true);
  assert.equal(isChristmas(at(12, 24)), true);
  assert.equal(isChristmas(at(12, 31)), true);
  assert.equal(isChristmas(at(1, 1, 2027)), true);
  assert.equal(isChristmas(at(1, 2, 2027)), true);
  assert.equal(isChristmas(at(1, 3, 2027)), false);
  assert.equal(isChristmas(at(7, 15)), false);
  assert.equal(isChristmas({}), false);
  assert.equal(isChristmas(), false);
  // Dec and the following Jan are one season for the first sighting
  assert.equal(christmasSeasonYear(at(12, 24, 2026)), 2026);
  assert.equal(christmasSeasonYear(at(1, 1, 2027)), 2026);
  assert.equal(christmasSeasonYear(at(1, 3, 2027)), null);
});

test('the plaza tree stands on the paving, clear of streets and furniture', () => {
  const { x, z } = CHRISTMAS_TREE;
  assert.ok(x > 63 && x < 85 && z > 36 && z < 53, 'on the plaza paving');
  for (const r of roadRects()) {
    assert.ok(!(x > r.x0 - 2.7 && x < r.x1 + 2.7 && z > r.z0 - 2.7 && z < r.z1 + 2.7),
      `tree canopy clear of road ${JSON.stringify(r)}`);
  }
  // benches, planters, fountain, clock tower keep their ground
  for (const [fx, fz] of [[70, 47.5], [78, 47.5], [70, 40.5], [78, 40.5],
    [66, 39], [82, 39], [66, 49], [82, 49], [74, 44], [84, 39]]) {
    assert.ok(Math.hypot(x - fx, z - fz) > 2.2, `clear of plaza furniture at ${fx},${fz}`);
  }
  const [blocker] = christmasBlockers();
  assert.ok(blocker.x0 < x && blocker.x1 > x && blocker.y1 >= CHRISTMAS_TREE.height);
  // the spot he stands at is outside the fence ring, facing the tree
  assert.ok(Math.hypot(TREE_SPOT.x - x, TREE_SPOT.z - z) > 3.2);
  assert.deepEqual(SPOTS.christmasTree.pos, [TREE_SPOT.x, 0, TREE_SPOT.z]);
  assert.deepEqual(NODES.treeN, [TREE_SPOT.x, TREE_SPOT.z]);
});

test('he can walk from his porch to the Christmas tree', () => {
  const nodes = route(SPOTS.home.node, SPOTS.christmasTree.node);
  assert.equal(nodes.at(-1), 'treeN');
  assert.ok(nodes.includes('plazaC'));
  // every leg stays out of the town buildings (sampled)
  const blockers = townBlockers().filter((b) => b.y0 < 1 && b.y1 > 1);
  // (the plazaN->plazaC leg already crosses the fountain rim in the
  // shipped nav; the new legs are the ones this change must prove)
  for (let i = nodes.indexOf('benchN'); i < nodes.length - 1; i += 1) {
    const [ax, az] = NODES[nodes[i]];
    const [bx, bz] = NODES[nodes[i + 1]];
    for (let f = 0.1; f < 1; f += 0.1) {
      const x = ax + (bx - ax) * f;
      const z = az + (bz - az) * f;
      const hit = blockers.find((b) => x > b.x0 + 0.2 && x < b.x1 - 0.2 && z > b.z0 + 0.2 && z < b.z1 - 0.2);
      assert.ok(!hit, `leg ${nodes[i]}->${nodes[i + 1]} crosses ${JSON.stringify(hit)} at ${x},${z}`);
    }
  }
});

test('activity words route him to the tree, pose is looking', () => {
  assert.equal(mainSpotFor('town', 'standing under the plaza Christmas tree'), 'christmasTree');
  assert.equal(mainSpotFor('town', 'counting the ornaments'), 'christmasTree');
  assert.equal(mainSpotFor('town', 'watching the fountain'), 'townFountain');
  assert.equal(activityPose('admiring the wreath'), 'look');
  assert.ok(TELEPORTS.christmas, '?view=christmas exists');
  assert.deepEqual(TELEPORTS.christmas.face, [CHRISTMAS_TREE.x, CHRISTMAS_TREE.z]);
});

test('dressing data: wreaths, spans and candles are substantial and placed', () => {
  assert.equal(WREATHS.length, 8); // + 2 on the grand library doors // 3 shops + café + bakery + cottage
  assert.ok(WREATHS.some((w) => w.where === 'cottage'));
  assert.ok(LIGHT_SPANS.length >= 20);
  assert.ok(CANDLE_WINDOWS.length >= 8);
});

test('the brain notices in season and is silent out of it', () => {
  const state = newWorld();
  const base = { state, weather: { summary: 'clear and cold' }, allowed: ['town', 'home'], reason: null };
  const eve = { weekday: 'Thursday', date: '2026-12-24', clock: '14:00', season: 'winter', month: 12, day: 24, year: 2026 };
  const july = { weekday: 'Wednesday', date: '2026-07-15', clock: '14:00', season: 'summer', month: 7, day: 15, year: 2026 };
  const inPrompt = buildPrompt({ ...base, time: eve });
  assert.match(inPrompt, /CHRISTMAS IN WINTERPEG/);
  assert.match(inPrompt, /Christmas Eve/);
  assert.match(inPrompt, /not seen the plaza tree yet/);
  assert.doesNotMatch(buildPrompt({ ...base, time: july }), /CHRISTMAS IN WINTERPEG/);
  assert.doesNotMatch(christmasLine({ ...state, christmasSeenYear: 2026 }, eve), /not seen/);
});

test('first sighting is marked once a season, only in town/shops', () => {
  const eve = { weekday: 'Thursday', date: '2026-12-24', clock: '14:00', season: 'winter', month: 12, day: 24, year: 2026 };
  const go = (state, location, time = eve) => applyDecision({
    state, decision: { location, activity: 'standing under the plaza Christmas tree', thought: 'A tree, wearing lights.', say: 'Look!' },
    weather: null, time, allowed: ['town', 'home', 'shops'], reason: null, source: 'gemini',
    now: new Date('2026-12-24T20:00:00Z'), rand: () => 0.5,
  });
  let state = go(newWorld(), 'home');
  assert.equal(state.christmasSeenYear, undefined, 'home does not count as seeing it');
  state = go(state, 'town');
  assert.equal(state.christmasSeenYear, 2026);
  assert.ok(state.milestones.some((m) => /Christmas tree/.test(m.text)));
  const milestones = state.milestones.length;
  state = go(state, 'town');
  assert.equal(state.milestones.length, milestones, 'no second first sighting');
  // next Christmas it can be seen afresh
  const nextEve = { ...eve, date: '2027-12-24', year: 2027 };
  state = go(state, 'town', nextEve);
  assert.equal(state.christmasSeenYear, 2027);
});

test('instinct notices the tree in season; needs get the nudge', () => {
  const state = newWorld();
  state.needs = { hunger: 20, happiness: 60, curiosity: 90 };
  const eve = { month: 12, day: 24, year: 2026 };
  const out = instinct({ state, allowed: ['town', 'home'], reason: null, weather: null, time: eve, rand: () => 0.5 });
  assert.equal(out.location, 'town');
  assert.match(out.activity, /Christmas tree/);
  const july = instinct({ state, allowed: ['town', 'home'], reason: null, weather: null, time: { month: 7, day: 15, year: 2026 }, rand: () => 0.5 });
  assert.doesNotMatch(july.activity, /Christmas/);
  const plain = nextNeeds({ hunger: 20, happiness: 50, curiosity: 50 }, { location: 'town', activity: 'strolling' });
  const festive = nextNeeds({ hunger: 20, happiness: 50, curiosity: 50 },
    { location: 'town', activity: 'standing under the plaza Christmas tree', christmas: true });
  assert.ok(festive.happiness > plain.happiness && festive.curiosity > plain.curiosity);
});

test('decorations are built only in the window (main.js gate)', async () => {
  const main = await readFile(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /isChristmas\(winnipegNow\(\)\)/);
  assert.match(main, /seasonParam === 'christmas'/);
  assert.match(main, /if \(christmasOn\) buildChristmas\(scene, anim\)/);
  assert.match(main, /christmasOn \? \[\.\.\.christmasBlockers\(\), \.\.\.grandLibraryBlockers\(\{ christmas: true \}\)\.slice\(-1\)\] : \[\]/);
});


test('bulbs light up after dark: own curve, well past bloom threshold', () => {
  // regression (Dec 24 live verify): bulbs rode the pane curve
  // (max 1.32) at 5.5cm and were invisible at Sky=Night
  assert.ok(BULB_R >= 0.08, 'bulb radius readable across a street');
  assert.ok(bulbEmissive(0) < 0.6, 'day: tasteful coloured glass');
  assert.ok(bulbEmissive(1) >= 3.5, 'night: clearly bright');
  assert.ok(bulbEmissive(1) > 2.5 * (0.12 + 1.2), 'far past the old pane max');
  assert.equal(haloOpacity(0), 0, 'no halo by day');
  assert.ok(haloOpacity(1) >= 0.7, 'halo glow at night');
});

test('bulb materials ride anim.bulbs, not the pane curve', async () => {
  const christmas = await readFile(new URL('../site/js/christmas.js', import.meta.url), 'utf8');
  const library = await readFile(new URL('../site/js/grandLibrary.js', import.meta.url), 'utf8');
  const main = await readFile(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(christmas, /anim\.bulbs/);
  assert.match(christmas, /anim\.bulbHalos/);
  assert.doesNotMatch(christmas, /anim\.panes\.push\(glowMat\)/);
  assert.match(library, /anim\.bulbs/);
  assert.match(main, /bulbEmissive\(sky_state\.night\)/);
  assert.match(main, /haloOpacity\(sky_state\.night\)/);
});
