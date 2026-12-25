import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VENUES, VENUE_SPOTS, venueBlockers, venueDoor, inVenue, venueFloorY,
  KEEPERS, KEEPER_IDS, keeperOpen, keeperForShop, cleanKeepers,
  recordKeeper, greetingFor, applyOrder, JOBS, JOB_IDS,
  eligibleJobs, chooseJob, applyJob, JOBS_PER_DAY,
} from '../site/js/townLifeData.js';
import { SPOTS, NODES, EDGES, route } from '../site/js/nav.js';
import { mainSpotFor, activityPose } from '../site/js/poseLogic.js';
import { COTTAGE_FURNITURE_BLOCKERS, BUILDINGS } from '../site/js/interiors.js';
import { townBlockers } from '../site/js/townLayout.js';
import { newWorld } from '../brain/state.mjs';
import { applyDecision, buildPrompt } from '../brain/mind.mjs';
import { instinct } from '../brain/instinct.mjs';

const ALL = ['home', 'library', 'workbench', 'garden', 'park', 'shops', 'town'];
const noon = new Date('2026-12-25T18:00:00Z');

test('café/bakery: enterable geometry, door gap, spots inside, routes walk in', () => {
  for (const id of ['cafe', 'bakery']) {
    const v = VENUES[id];
    const door = venueDoor(id);
    assert.ok(inVenue(id, v.cx, v.cz));
    assert.equal(venueFloorY(v.cx, v.cz), 0.12);
    // no blocker closes the door gap at walking height
    const blockers = venueBlockers(id);
    assert.ok(!blockers.some((b) => door.threshold[0] > b.x0 && door.threshold[0] < b.x1
      && door.threshold[1] > b.z0 && door.threshold[1] < b.z1 && b.y0 < 1 && b.y1 > 1),
    `${id} door gap open`);
    // town solid boxes no longer swallow the venue
    assert.ok(!townBlockers().some((b) => v.cx > b.x0 && v.cx < b.x1 && v.cz > b.z0 && v.cz < b.z1 && b.y0 === 0),
      `${id} not a solid town box`);
    const insideNode = id === 'cafe' ? 'cafeIn' : 'bakeryIn';
    const r = route('porch', insideNode);
    assert.ok(r.includes(id === 'cafe' ? 'cafeDoor' : 'bakeryDoor'), `${id} route via door: ${r.join('→')}`);
  }
  for (const [name, spot] of Object.entries(VENUE_SPOTS)) {
    assert.ok(SPOTS[name], `${name} is a nav spot`);
    assert.ok(NODES[spot.node], `${name} node exists`);
    const venue = name.startsWith('cafe') ? 'cafe' : 'bakery';
    assert.ok(inVenue(venue, spot.pos[0], spot.pos[2]), `${name} inside ${venue}`);
  }
  assert.equal(mainSpotFor('town', 'sitting in Mabel’s café with soup', null), 'cafeSit');
  assert.equal(mainSpotFor('town', 'ordering a cinnamon bun at the bakery', null), 'bakeryOrder');
  assert.equal(mainSpotFor('town', 'sweeping the café floor for Mabel', null), 'cafeSweep');
  assert.equal(mainSpotFor('town', 'delivering a box of buns from the bakery', null), 'bakeryOrder');
  assert.equal(mainSpotFor('library', 'shelving returned books at the library', null), 'libShelf');
  assert.equal(activityPose('sweeping the café floor'), 'tinker', 'visible work pose');
  assert.equal(activityPose('delivering a box of buns'), 'tinker');
});

test('keepers: five named, hours, memory grows, greetings warm up', () => {
  assert.deepEqual(KEEPER_IDS.sort(), ['ellis', 'june', 'mabel', 'petra', 'walter']);
  assert.equal(KEEPERS.mabel.place, "Mabel's Café");
  assert.equal(keeperForShop('hardware'), 'walter');
  assert.equal(keeperForShop('garden'), 'june');
  assert.equal(keeperForShop('books'), 'ellis');
  assert.ok(keeperOpen('petra', 7) && !keeperOpen('petra', 16));
  assert.ok(keeperOpen('ellis', 17) && !keeperOpen('ellis', 8));
  const state = { keepers: null };
  const first = recordKeeper(state, 'mabel', { purchase: 'a bowl of soup', stamp: noon.toISOString() });
  assert.equal(first.visits, 1); assert.equal(first.purchases, 1); assert.equal(first.lastItem, 'a bowl of soup');
  for (let i = 0; i < 8; i += 1) recordKeeper(state, 'mabel', { purchase: 'a coffee' });
  assert.ok(state.keepers.mabel.familiarity >= 40);
  assert.equal(greetingFor('mabel', state.keepers.mabel), KEEPERS.mabel.greetings[2]);
  assert.deepEqual(Object.keys(cleanKeepers({ junk: 1 })).sort(), KEEPER_IDS.sort(), 'corrupt memory cleans');
});

test('orders: purse, ledger, keeper purchase; cannot afford = no charge', () => {
  const state = { coins: 5, ledger: [], keepers: null };
  const ordered = applyOrder(state, 'cafe', 'soup', noon.toISOString(), '2026-12-25 12:00');
  assert.equal(ordered.price, 3); assert.equal(state.coins, 2);
  assert.equal(state.ledger.at(-1).kind, 'cafe');
  assert.equal(state.keepers.mabel.purchases, 1);
  assert.equal(applyOrder(state, 'bakery', 'loaf', noon.toISOString(), ''), null, 'loaf 3c > purse 2c');
  assert.equal(state.coins, 2, 'no charge when refused');
  assert.equal(applyOrder(state, 'cafe', 'champagne', noon.toISOString(), ''), null);
});

test('jobs: pay bounded, cooldowns, two-a-day cap, closed keeper, no grind', () => {
  for (const id of JOB_IDS) {
    assert.ok(JOBS[id].pay >= 3 && JOBS[id].pay <= 6, `${id} pay bounded`);
    assert.ok(JOBS[id].cooldownHours >= 24, `${id} cooldown a day+`);
    assert.ok(SPOTS[JOBS[id].spot], `${id} spot exists`);
  }
  const state = { ...newWorld(), coins: 4, energy: 80, needs: { hunger: 30, happiness: 60, curiosity: 50 } };
  assert.ok(eligibleJobs(state, { now: noon, allowed: ALL, hour: 12 }).length >= 4);
  assert.equal(eligibleJobs(state, { now: noon, allowed: ALL, hour: 3 }).includes('bakery-delivery'), false, 'Petra closed at 3am');
  assert.deepEqual(eligibleJobs({ ...state, energy: 10 }, { now: noon, allowed: ALL, hour: 12 }), [], 'exhausted = no jobs');
  assert.deepEqual(eligibleJobs({ ...state, needs: { hunger: 90 } }, { now: noon, allowed: ALL, hour: 12 }), [], 'eat first');
  const done = applyJob(state, 'cafe-sweep', { now: noon, allowed: ALL, hour: 12, stamp: noon.toISOString(), clock: '2026-12-25 12:00' });
  assert.equal(done.pay, 3); assert.equal(state.coins, 7);
  assert.equal(state.ledger.at(-1).kind, 'job');
  assert.equal(state.keepers.mabel.jobs, 1, 'keeper remembers the help');
  assert.equal(applyJob(state, 'cafe-sweep', { now: noon, allowed: ALL, hour: 12 }), null, 'cooldown blocks repeat');
  assert.equal(state.coins, 7, 'no double pay');
  applyJob(state, 'park-cleanup', { now: noon, allowed: ALL, hour: 12, stamp: noon.toISOString() });
  assert.deepEqual(eligibleJobs(state, { now: noon, allowed: ALL, hour: 12 }), [], `${JOBS_PER_DAY} jobs a day cap`);
  // appetite: poor purse picks work, full purse mostly lives
  const poor = { ...newWorld(), coins: 3, energy: 80, needs: { hunger: 30, happiness: 60, curiosity: 50 }, ticks: 0 };
  assert.ok(chooseJob(poor, { now: noon, allowed: ALL, hour: 12, rand: () => 0.1 }), 'poor purse works');
  const rich = { ...poor, coins: 60, ticks: 1 };
  assert.equal(chooseJob(rich, { now: noon, allowed: ALL, hour: 12, rand: () => 0 }), null, 'rich purse, off-cycle: no job offer');
});

test('brain: job + café order decisions pay/charge and remember keepers', () => {
  const time = { date: '2026-12-25', clock: '12:00', hour: 12, weekday: 'Friday', season: 'winter' };
  const base = { ...newWorld(), name: 'Noodle', coins: 6, energy: 80, journal: [{ location: 'shops', activity: 'browsing', clock: '2026-12-24 12:00', text: 'x' }] };
  const prompt = buildPrompt({ state: base, weather: null, time, allowed: ALL, reason: null, book: null });
  assert.match(prompt, /Mabel/); assert.match(prompt, /Petra/); assert.match(prompt, /EARNING/);
  assert.match(prompt, /"job"/); assert.match(prompt, /"cafe"/);
  const afterJob = applyDecision({
    state: base, weather: null, time, allowed: ALL, reason: null, book: null, source: 'gemini', now: noon,
    decision: { location: 'town', activity: 'sweeping the café floor for Mabel', thought: 'Crumbs fear me.', say: 'Sweep!', mood: 'proud', job: { id: 'cafe-sweep' } },
  });
  assert.equal(afterJob.coins, 9, 'job pay lands');
  assert.equal(afterJob.now.job.id, 'cafe-sweep');
  assert.equal(afterJob.keepers.mabel.jobs, 1);
  const afterOrder = applyDecision({
    state: afterJob, weather: null, time, allowed: ALL, reason: null, book: null, source: 'gemini', now: noon,
    decision: { location: 'town', activity: 'sitting in Mabel’s café with soup', thought: 'Soup.', say: 'Soup!', mood: 'content', cafe: { venue: 'cafe', order: 'soup' } },
  });
  assert.equal(afterOrder.coins, 6, 'soup charged');
  assert.equal(afterOrder.now.cafe.item, 'soup');
  assert.ok(afterOrder.now.keeper.greeting.includes('Mabel') || afterOrder.now.keeper.greeting.length > 5);
  assert.equal(afterOrder.keepers.mabel.purchases, 1);
  // instinct: poor purse takes a job; hungry takes soup inside
  const poor = { ...base, coins: 3, needs: { hunger: 30, happiness: 60, curiosity: 40 } };
  poor.now = { ...poor.now, location: 'home' };
  const jobChoice = instinct({ state: poor, allowed: ALL, reason: null, weather: null, time, rand: () => 0.1 });
  assert.ok(jobChoice.job?.id, `instinct job: ${JSON.stringify(jobChoice)}`);
  const hungry = { ...base, coins: 10, needs: { hunger: 65, happiness: 60, curiosity: 40 } };
  hungry.now = { ...hungry.now, location: 'town' };
  const cafeChoice = instinct({ state: { ...hungry, ticks: 1 }, allowed: ALL, reason: null, weather: null, time, rand: () => 0.1 });
  assert.equal(cafeChoice.cafe?.order, 'soup');
});

test('cottage blockers: named furniture set, routes clear (sleep climb exempt)', () => {
  const names = COTTAGE_FURNITURE_BLOCKERS.map((b) => b.name);
  for (const want of ['bed', 'reading table', 'workbench', 'workshop stool', 'nightstand']) {
    assert.ok(names.includes(want), `furniture blocker: ${want}`);
  }
  const cottage = BUILDINGS.find((b) => b.id === 'cottage');
  assert.ok(cottage.blockers.length > COTTAGE_FURNITURE_BLOCKERS.length, 'shell + partitions + furniture');
  const blockers = [...cottage.blockers, ...venueBlockers('cafe'), ...venueBlockers('bakery')];
  const hit = (a, b) => {
    const steps = Math.max(2, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.2));
    for (let i = 1; i < steps; i += 1) {
      const t = i / steps;
      const x = a[0] + (b[0] - a[0]) * t; const y = a[1] + (b[1] - a[1]) * t; const z = a[2] + (b[2] - a[2]) * t;
      for (const bl of blockers) {
        if (x > bl.x0 - 0.22 && x < bl.x1 + 0.22 && z > bl.z0 - 0.22 && z < bl.z1 + 0.22
          && y + 0.2 > bl.y0 && bl.y1 > y + 0.35) return bl.name ?? bl;
      }
    }
    return null;
  };
  // every cottage-area edge and spot leg
  for (const [a, b] of EDGES) {
    const A = [NODES[a][0], NODES[a][2] ?? 0, NODES[a][1]];
    const B = [NODES[b][0], NODES[b][2] ?? 0, NODES[b][1]];
    if (A[0] > 3 && B[0] > 3 && !(a.startsWith('cafe') || a.startsWith('bakery') || b.startsWith('cafe') || b.startsWith('bakery'))) continue;
    assert.equal(hit(A, B), null, `edge ${a}->${b} clear of cottage/venue furniture`);
  }
  for (const [name, s] of Object.entries(SPOTS)) {
    if (name === 'sleep') continue; // intended climb onto the bed
    const n = NODES[s.node];
    assert.equal(hit(s.pos, [n[0], n[2] ?? s.pos[1] ?? 0, n[1]]), null, `spot ${name} leg clear`);
  }
});
