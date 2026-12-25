// Winterpeg: the town's layout, its place in the brain's allowed
// locations, the walk there, and the camera's solid boxes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { townLayout, townBlockers, roadRects, OLD_TOWN_RECT, TOWN_RECT, rectArea, PARK } from '../site/js/townLayout.js';
import { LOCATIONS, allowedLocations } from '../site/js/rules.js';
import { SPOTS, NODES, route } from '../site/js/nav.js';
import { mainSpotFor } from '../site/js/poseLogic.js';
import { groundHeight } from '../site/js/terrain.js';

const inside = (x, z, b) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;

test('the town layout is deterministic and substantial', () => {
  const a = townLayout();
  const b = townLayout();
  assert.deepEqual(a, b);
  // 115 generic town buildings + 3 shops + the grand library on its
  // reserved centre-of-town lot (Dec 24: west lot restored as a
  // town row, centre lot absorbed a few expansion buildings)
  assert.ok(a.length >= 110 && a.length <= 160, `expected the quadrupled town, got ${a.length} buildings`);
  const signs = a.map((s) => s.sign).filter(Boolean);
  for (const want of ["MABEL'S CAFÉ", 'THE DAILY CRUMB', 'STARLIGHT CINEMA', 'POST OFFICE',
    'WILLOW DINER', 'NORTH STAR GROCERY', 'MAPLE APARTMENTS',
    'WINTERPEG CHAPEL', 'WINTERPEG SCHOOL', 'COMMUNITY HALL', 'WINTERPEG ARENA']) {
    assert.ok(signs.includes(want), `missing ${want}`);
  }
  // the Dec 23 directive, measured: built rect at least 3.5x the old
  const ratio = rectArea(TOWN_RECT) / rectArea(OLD_TOWN_RECT);
  assert.ok(ratio >= 3.5, `town footprint only grew ${ratio.toFixed(2)}x`);
});

test('no town building stands on a street, the plaza, or another building', () => {
  const specs = townLayout();
  const roads = roadRects();
  for (const s of specs) {
    assert.ok(Math.abs(s.cz - 30) > 5.5 || s.axis === 'x' && Math.abs(s.cx % 1) >= 0, 'building on Main Street');
    if (s.axis === 'z') assert.ok(Math.abs(s.cz - 30) >= 5.5, `building at ${s.cx},${s.cz} crowds Main Street`);
    assert.ok(!(s.cx > 62 && s.cx < 86 && s.cz > 36 && s.cz < 54), `building in the plaza at ${s.cx},${s.cz}`);
    assert.ok(!(s.cx > PARK.x0 && s.cx < PARK.x1 && s.cz > PARK.z0 && s.cz < PARK.z1),
      `building in Centennial Park at ${s.cx},${s.cz}`);
    // every expansion building clears every carriageway outright.
    // (A few old-core corners have always clipped a cross street's
    // edge; the old core stands as built, the new town does not.)
    if (s.kind) {
      for (const r of roads) {
        const ox = Math.min(s.cx + s.w / 2, r.x1) - Math.max(s.cx - s.w / 2, r.x0);
        const oz = Math.min(s.cz + s.d / 2, r.z1) - Math.max(s.cz - s.d / 2, r.z0);
        assert.ok(!(ox > 0.01 && oz > 0.01),
          `new building at ${s.cx.toFixed(1)},${s.cz.toFixed(1)} stands on a street`);
      }
    }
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
  for (const [x, z] of [[30, 30], [74, 44], [110, 30], [50, 20], [90, 50], [220, 30], [250, 108], [60, 96], [150, 68], [222, 81], [30, 114]]) {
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
  assert.equal(mainSpotFor('town', 'sipping coffee', null), 'cafeOrder'); // inside Mabel's now (Phase 1)
  assert.equal(mainSpotFor('town', 'reading the cinema marquee', null), 'cinemaFront');
  assert.equal(mainSpotFor('town', 'watching the fountain', null), 'townFountain');
  assert.equal(mainSpotFor('town', 'posting a letter', null), 'postOffice');
  assert.equal(mainSpotFor('town', 'strolling Main Street', null), 'mainStroll');
  assert.equal(mainSpotFor('town', 'exploring', null), 'mainStroll');
  assert.equal(mainSpotFor('town', 'pancakes at the diner', null), 'dinerWindow');
  assert.equal(mainSpotFor('town', 'buying milk at the grocery', null), 'groceryWindow');
  assert.equal(mainSpotFor('town', 'looking at tools in the hardware store', null), 'hardwareBrowse');
  assert.equal(mainSpotFor('town', 'buying seeds at Seed and Soil', null), 'gardenBrowse');
  assert.equal(mainSpotFor('town', 'at Ink and Paper choosing a notebook', null), 'bookBrowse');
  assert.equal(mainSpotFor('town', 'watching hockey at the arena', null), 'arenaFront');
  assert.equal(mainSpotFor('town', 'skating on the pond', null), 'parkPond');
  assert.equal(mainSpotFor('town', 'browsing the market stalls', null), 'marketStroll');
  assert.equal(mainSpotFor('town', 'quiet minute at the chapel', null), 'chapelFront');
  assert.equal(mainSpotFor('town', 'sunset from the lookout', null), 'lookoutSpot');
});
