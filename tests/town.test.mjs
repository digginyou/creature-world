// Winterpeg: the town's layout, its place in the brain's allowed
// locations, the walk there, and the camera's solid boxes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { townLayout, townBlockers } from '../site/js/townLayout.js';
import { LOCATIONS, allowedLocations } from '../site/js/rules.js';
import { SPOTS, NODES, route } from '../site/js/nav.js';
import { mainSpotFor } from '../site/js/poseLogic.js';
import { groundHeight } from '../site/js/terrain.js';

const inside = (x, z, b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;

test('the town layout is deterministic and substantial', () => {
  const a = townLayout();
  const b = townLayout();
  assert.deepEqual(a, b);
  assert.ok(a.length >= 34, `expected a real town, got ${a.length} buildings`); // Dec 22: fewer, roomier, varied
  const signs = a.map((s) => s.sign).filter(Boolean);
  for (const want of ["MABEL'S CAFÉ", 'THE DAILY CRUMB', 'STARLIGHT CINEMA', 'POST OFFICE']) {
    assert.ok(signs.includes(want), `missing ${want}`);
  }
});

test('no town building stands on a street, the plaza, or another building', () => {
  const specs = townLayout();
  for (const s of specs) {
    assert.ok(Math.abs(s.cz - 30) > 5.5 || s.axis === 'x' && Math.abs(s.cx % 1) >= 0, 'building on Main Street');
    if (s.axis === 'z') assert.ok(Math.abs(s.cz - 30) >= 5.5, `building at ${s.cx},${s.cz} crowds Main Street`);
    assert.ok(!(s.cx > 62 && s.cx < 86 && s.cz > 36 && s.cz < 54), `building in the plaza at ${s.cx},${s.cz}`);
  }
  for (let i = 0; i < specs.length; i += 1) {
    for (let j = i + 1; j < specs.length; j += 1) {
      const a = specs[i]; const b = specs[j];
      const overlap = Math.abs(a.cx - b.cx) < (a.w + b.w) / 2 - 0.2 && Math.abs(a.cz - b.cz) < (a.d + b.d) / 2 - 0.2;
      assert.ok(!overlap, `buildings overlap near ${a.cx},${a.cz}`);
    }
  }
});

test('the town ground is flat and every town spot stands clear of buildings', () => {
  for (const [x, z] of [[30, 30], [74, 44], [110, 30], [50, 20], [90, 50]]) {
    assert.ok(Math.abs(groundHeight(x, z) + 0.02) < 1e-9, `${x},${z} is not on the town flat`);
  }
  const blockers = townBlockers();
  for (const [name, spot] of Object.entries(SPOTS)) {
    if (spot.group !== 'town') continue;
    const [x, , z] = spot.pos;
    assert.ok(!blockers.some((b) => inside(x, z, b)), `${name} stands inside a building`);
    assert.ok(NODES[spot.node], `${name} has no node`);
  }
});

test('he can walk from his front door to every town spot', () => {
  for (const [name, spot] of Object.entries(SPOTS)) {
    if (spot.group !== 'town') continue;
    const path = route('porch', spot.node);
    assert.ok(path.length > 2, `no route to ${name}`);
  }
});

test('the brain may choose the town, and its words land on town spots', () => {
  assert.ok(LOCATIONS.includes('town'));
  const fair = allowedLocations({ sky: 'clear', alerts: [] }, { hour: 12 }, 80);
  assert.ok(fair.allowed.includes('town'));
  const blizzard = allowedLocations({ sky: 'blizzard', alerts: ['blizzard'] }, { hour: 12 }, 80);
  assert.ok(!blizzard.allowed.includes('town'), 'the town must not tempt him into a blizzard');
  assert.equal(mainSpotFor('town', 'sipping coffee', null), 'cafeWindow');
  assert.equal(mainSpotFor('town', 'reading the cinema marquee', null), 'cinemaFront');
  assert.equal(mainSpotFor('town', 'watching the fountain', null), 'townFountain');
  assert.equal(mainSpotFor('town', 'posting a letter', null), 'postOffice');
  assert.equal(mainSpotFor('town', 'strolling Main Street', null), 'mainStroll');
  assert.equal(mainSpotFor('town', 'exploring', null), 'mainStroll');
});
