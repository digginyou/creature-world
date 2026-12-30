// Swinging doors (Dec 29): every enterable building's hinged panel
// opens away from Noodle/visitor approaching from either side and
// eases shut behind them; panels are never collision blockers.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { doorWant, stepDoor, registerSwingDoor, updateSwingDoors } from '../site/js/doors.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const mk = (over = {}) => registerSwingDoor({ doors: [] }, {
  id: 't', hinge: { rotation: { y: 9 } }, center: [0, 0], normal: [0, 1], outsideSign: 1, ...over,
});
const settle = (door, actors, seconds = 2) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepDoor(door, actors, 1 / 60);
  return door.angle;
};

test('closed with nobody near, hinge starts at closed angle', () => {
  const d = mk();
  assert.equal(d.hinge.rotation.y, 0);
  assert.ok(Math.abs(settle(d, [{ x: 30, z: 30 }])) < 0.01);
  assert.ok(Math.abs(settle(d, [])) < 0.01);
});

test('opens away from an outside approach, and from inside the other way', () => {
  const out = mk();
  assert.ok(settle(out, [{ x: 0, z: 1.2 }]) > 1.5, 'outside: swings inward');
  const inn = mk();
  assert.ok(settle(inn, [{ x: 0, z: -1.2 }]) < -1.5, 'inside: swings outward');
});

test('amount ramps with distance, no snap at the radius edge', () => {
  const d = mk();
  assert.equal(doorWant(d, [{ x: 0, z: 2.7 }]).amount, 0);
  const mid = doorWant(d, [{ x: 0, z: 2.0 }]).amount;
  assert.ok(mid > 0 && mid < 1);
  assert.equal(doorWant(d, [{ x: 0, z: 1.0 }]).amount, 1);
});

test('sign latches while passing through, then closes behind', () => {
  const d = mk();
  settle(d, [{ x: 0, z: 1.2 }], 1);
  // actor crosses to just inside: panel must not swing back through them
  const during = settle(d, [{ x: 0, z: -0.6 }], 0.4);
  assert.ok(during > 1.2, `latched open, got ${during}`);
  // actor leaves: door eases shut and can re-decide from inside
  assert.ok(Math.abs(settle(d, [{ x: 0, z: -6 }], 2.5)) < 0.05);
  assert.ok(settle(d, [{ x: 0, z: -1.2 }], 1.5) < -1.5);
});

test('spring overshoot is clamped, panel never through its wall', () => {
  const d = mk();
  let peak = 0;
  for (let t = 0; t < 2; t += 1 / 60) { stepDoor(d, [{ x: 0, z: 0.8 }], 1 / 60); peak = Math.max(peak, d.angle); }
  assert.ok(peak <= d.open + 0.22 + 1e-9, `peak ${peak}`);
  assert.ok(peak > d.open, 'a little overshoot reads as a real swing');
});

test('nearest actor wins; junk positions ignored', () => {
  const d = mk();
  const want = doorWant(d, [{ x: NaN, z: 0 }, null, { x: 0, z: -1.1 }, { x: 0, z: 2.4 }]);
  assert.equal(want.amount, 1);
  assert.equal(want.sign, -1);
  updateSwingDoors([d], [], 1 / 60); // no actors: no throw
  updateSwingDoors(undefined, [], 1 / 60);
});

test('every enterable registers a swinging door', () => {
  assert.match(read('../site/js/house.js'), /registerSwingDoor\(anim, \{ id: 'cottage'/);
  const lib = read('../site/js/grandLibrary.js');
  assert.match(lib, /'library-west'/); assert.match(lib, /'library-east'/);
  // cafe + bakery share buildVenue, registered under their venue id
  assert.match(read('../site/js/cafe.js'), /registerSwingDoor\(anim, \{ id, hinge/);
  const shops = read('../site/js/shops.js');
  for (const id of ['hardware', 'garden', 'books']) {
    assert.match(shops, new RegExp(`doorUnit\\(g, anim, '${id}'`), id);
  }
  assert.match(shops, /shopDoor\(id\)/, 'shop swing side from nav door points');
});

test('main feeds Noodle + Explore visitor, doors never blockers, Low merge excludes panels', () => {
  const main = read('../site/js/main.js');
  assert.match(main, /updateSwingDoors\(anim\.doors/);
  assert.match(main, /creature\.root\.position/);
  assert.match(main, /mode === 'explore' \? \[\{ x: visitor\.x/);
  assert.match(main, /anim\.doors\) d\.hinge\?\.traverse/);
  assert.doesNotMatch(main, /doors[^\n]*[Bb]locker/);
  // no static ajar/propped door rotations left on enterables
  for (const f of ['house.js', 'cafe.js', 'shops.js']) {
    assert.doesNotMatch(read(`../site/js/${f}`), /(door|hinge)\.rotation\.y = -?[\d.]+;/, f);
  }
});
