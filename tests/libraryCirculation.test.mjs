// Library stair/door circulation (Dec 25, user: "staircase is too
// close to the main front door so hard to walk either left or side
// side of main floor"): flight set back north, generous entry hall,
// a wide aisle down EACH side, deep loft arrival preserved.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRAND, GRAND_LOCAL, LIBRARY_FURNITURE_LOCAL, LIBRARY_CIRCULATION,
  LOFT, LOFT_ARRIVAL_DEPTH, grandLibraryBlockers, libraryGround, inLoft,
} from '../site/js/grandLibraryData.js';
import { SPOTS, NODES, route } from '../site/js/nav.js';
import { createVisitor, stepVisitor } from '../site/js/firstPerson.js';

const F = LIBRARY_FURNITURE_LOCAL;
const C = LIBRARY_CIRCULATION;
const blockers = grandLibraryBlockers({ christmas: true });

test('circulation dimensions: entry hall and both aisles are wide', () => {
  // stair foot set well back from the doors (was 2.9 m, tables
  // pinching the aisles to 0.3 m)
  assert.ok(C.entryGap >= 4.2, `entry gap ${C.entryGap.toFixed(2)} m`);
  assert.ok(C.entryClear >= 4.0, `entry clear to stone base ${C.entryClear.toFixed(2)} m`);
  assert.ok(C.westAisle >= 2.2, `west aisle ${C.westAisle.toFixed(2)} m`);
  assert.ok(C.eastAisle >= 2.2, `east aisle ${C.eastAisle.toFixed(2)} m`);
  assert.ok(C.westMouth >= 2.2 && C.eastMouth >= 2.2,
    `aisle mouths ${C.westMouth.toFixed(2)}/${C.eastMouth.toFixed(2)} m`);
  // furniture really is where the circulation math says it is
  const boxes = grandLibraryBlockers({ christmas: true });
  const has = (r) => boxes.some((b) => Math.abs(b.x0 - (r.x0 + 112)) < 0.01
    && Math.abs(b.x1 - (r.x1 + 112)) < 0.01
    && Math.abs(b.z0 - (r.z0 + 30.5)) < 0.01 && Math.abs(b.z1 - (r.z1 + 30.5)) < 0.01);
  for (const [name, r] of Object.entries(F)) assert.ok(has(r), `${name} blocker matches data`);
  // tree clear of the east aisle and east table
  const t = GRAND_LOCAL.tree;
  assert.ok(t.x - 1.15 > F.eastTable.x1, 'tree parcel ring clear of east table');
  assert.ok(t.x - t.canopyR > F.eastTable.x1, 'tree canopy clear of east table');
  // widening flight + deep loft preserved
  const st = GRAND.stair;
  assert.ok(st.widthBottom >= 7.5 && st.widthBottom > st.widthTop + 2, 'still one wide widening flight');
  assert.equal(LOFT.depth, (GRAND.z1 - GRAND.z0) / 2, 'loft still half the building');
  assert.ok(LOFT_ARRIVAL_DEPTH >= 5.5, `arrival depth ${LOFT_ARRIVAL_DEPTH.toFixed(1)} m`);
  assert.ok(inLoft(134, 37.9) && !inLoft(122.9, 50.85) && !inLoft(145.1, 50.85), 'no wrap-around');
});

const walkTo = (v, tx, tz, ground) => {
  for (let t = 0; t < 14; t += 1 / 30) {
    const dx = tx - v.x; const dz = tz - v.z;
    if (Math.hypot(dx, dz) < 0.25) break;
    v.yaw = Math.atan2(-dx, -dz);
    ground = libraryGround(v.x, v.z, ground) ?? ground;
    stepVisitor(v, { forward: 1, strafe: 0, fast: false }, 1 / 30, blockers, ground);
  }
  assert.ok(Math.hypot(tx - v.x, tz - v.z) < 0.6,
    `waypoint ${tx},${tz} reached (at ${v.x.toFixed(1)},${v.z.toFixed(1)})`);
  return ground;
};

test('visitor: doors -> west aisle -> fireplace -> under-loft stacks', () => {
  const v = createVisitor(134, 54.5, 0); // outside, heading north in
  let g = 0;
  g = walkTo(v, 134, 51.5, g); // entry hall
  g = walkTo(v, ...NODES.libEntryW, g);
  g = walkTo(v, ...NODES.libWestAisle, g); // down the west aisle
  g = walkTo(v, ...NODES.libHallW, g);
  g = walkTo(v, ...NODES.libFireN, g); // fireplace, left as you enter
  assert.equal(g, GRAND.floorY);
  g = walkTo(v, ...NODES.libStacksIn, g);
  g = walkTo(v, ...NODES.libStacks, g); // under-loft aisle
  assert.equal(g, GRAND.floorY, 'stays ground floor under the loft');
});

test('visitor: doors -> east aisle -> tree, table and under-loft stacks', () => {
  const v = createVisitor(134, 54.5, 0);
  let g = 0;
  g = walkTo(v, 134, 51.5, g);
  g = walkTo(v, ...NODES.libEntryE, g);
  g = walkTo(v, ...NODES.libTreeN, g); // beside the east tree
  g = walkTo(v, ...NODES.libEastTable, g); // east reading table
  g = walkTo(v, ...NODES.libTreeN, g);
  g = walkTo(v, ...NODES.libEntryE, g);
  g = walkTo(v, ...NODES.libEastAisle, g); // down the east aisle
  g = walkTo(v, ...NODES.libEastAisleN, g);
  g = walkTo(v, ...NODES.libEastStacksIn, g);
  g = walkTo(v, ...NODES.libEastStacks, g); // east under-loft aisle
  assert.equal(g, GRAND.floorY, 'stays ground floor under the loft');
});

test('visitor: entry hall -> stair foot -> deep loft arrival', () => {
  const v = createVisitor(134, 52.5, 0);
  let g = GRAND.floorY;
  g = walkTo(v, ...NODES.libStairBottom, g);
  g = walkTo(v, NODES.libStairTop[0], NODES.libStairTop[1] - 1.5, g);
  assert.equal(g, GRAND.loftY, 'climbs to the loft');
  assert.ok(v.z < GRAND.stair.zTop, 'onto the deep arrival floor');
});

test('nav routes use both aisles; spots sit at the moved furniture', () => {
  const west = route('libDoorIn', SPOTS.libShelf.node);
  assert.ok(west.includes('libEntryW') && west.includes('libWestAisle'), west.join(' → '));
  const east = route('libDoorIn', 'libEastStacks');
  assert.ok(east.includes('libEntryE') && east.includes('libEastAisle'), east.join(' → '));
  const tree = route('porch', SPOTS.libTree.node);
  assert.ok(tree.includes('libEntryE') && tree.at(-1) === 'libTreeN', tree.join(' → '));
  const nook = route('porch', SPOTS.libNook.node);
  for (const n of ['libDoorIn', 'libStairBottom', 'libStairMid', 'libStairTop']) {
    assert.ok(nook.includes(n), `${n} on nook route`);
  }
  // table spots centred on the moved tables (world = local + offset)
  assert.ok(Math.abs(SPOTS.libTable.pos[0] - ((F.westTable.x0 + F.westTable.x1) / 2 + 112)) < 0.1);
  assert.ok(Math.abs(SPOTS.library.pos[0] - ((F.eastTable.x0 + F.eastTable.x1) / 2 + 112)) < 0.1);
});
