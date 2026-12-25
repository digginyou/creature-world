// Grand library + town-wide Christmas lights (Dec 24): the big
// library moved into Winterpeg, reading nooks upstairs, fireplace
// left, east-side tree in season, and lights across every street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  GRAND, LIBRARY_LOT, onLibraryLot, libraryGround, inLoft, underLoft, LOFT, LOFT_ARRIVAL_DEPTH, stairY,
  READING_NOOKS, totalBooks, grandFootprint, grandVolume, oldVolume,
  grandLibraryBlockers, COURTYARD, WALKWAY, COURTYARD_TREES, COURTYARD_LAMPS,
  COURTYARD_BENCHES, COURTYARD_FOUNTAINS, COURTYARD_HEDGES, onWalkway,
  LIBRARY_SIGN, fitSignFontSize,
} from '../site/js/grandLibraryData.js';
import { townLayout, townTrees, SIGNPOSTS, CROSS, roadRects } from '../site/js/townLayout.js';
import { SPOTS, NODES, route } from '../site/js/nav.js';
import { mainSpotFor } from '../site/js/poseLogic.js';
import { createVisitor, stepVisitor, TELEPORTS, zoneAt } from '../site/js/firstPerson.js';
import { BUILDINGS } from '../site/js/interiors.js';
import { TOWN_LIGHT_SPANS, LIGHT_STREETS, YARD_TREES, isChristmas } from '../site/js/christmasData.js';
import { christmasLine } from '../brain/mind.mjs';
import { newWorld } from '../brain/state.mjs';

const blockers = BUILDINGS.flatMap((b) => b.blockers);

test('the grand library is ~10x the old library by volume, on a reserved town lot', () => {
  assert.ok(grandVolume / oldVolume >= 10, `volume ratio ${(grandVolume / oldVolume).toFixed(1)}x`);
  assert.ok(grandFootprint >= 480, `footprint ${grandFootprint} m2`);
  assert.equal(GRAND.x1 - GRAND.x0, 29);
  assert.equal(GRAND.z1 - GRAND.z0, 17);
  // no generic building or street tree on the lot; the old west
  // lot is a town row again, Winterpeg Books back on Main Street
  for (const s of townLayout()) {
    assert.ok(!onLibraryLot(s.cx, s.cz, s.w, s.d), `building ${s.sign ?? ''} on library lot`);
  }
  assert.ok(townLayout().some((s) => s.sign === 'WINTERPEG BOOKS'), 'old lot restored');
  for (const t of townTrees()) {
    assert.ok(!(t.x > LIBRARY_LOT.x0 - t.r && t.x < LIBRARY_LOT.x1 + t.r
      && t.z > LIBRARY_LOT.z0 - t.r && t.z < LIBRARY_LOT.z1 + t.r), 'tree on library lot');
  }
  assert.ok(totalBooks() >= 4000, `${totalBooks()} books on the runs`);
});

test('fireplace is left on entry, tree is east and out of the way, nooks are upstairs alcoves', () => {
  // entering through the south doors heading north, left is west
  assert.ok(GRAND.fireplace.x < GRAND.cx - 10, 'fireplace on the west (left) wall');
  // Dec 25 (user: centre tree was right in the way): east side,
  // canopy clear of the door axis, stair foot, tables and desk
  assert.ok(GRAND.tree.x > GRAND.cx + 8, 'tree on the east side, not centre');
  assert.ok(GRAND.tree.z > LOFT.z1 && GRAND.tree.z < GRAND.z1 - 3, 'tree in the open half');
  const stairEastFoot = GRAND.stair.cx + GRAND.stair.widthBottom / 2;
  assert.ok(GRAND.tree.x - GRAND.tree.canopyR > stairEastFoot + 4, 'canopy clear of stair foot');
  assert.ok(GRAND.tree.x - GRAND.tree.canopyR > GRAND.door.x1 + 6, 'canopy clear of door axis');
  assert.ok(GRAND.tree.x + GRAND.tree.canopyR < GRAND.x1 - 0.5, 'canopy clear of east shelves');
  assert.ok(READING_NOOKS.length >= 10, `${READING_NOOKS.length} reading nooks`);
  for (const nook of READING_NOOKS) {
    assert.ok(inLoft(nook.x, nook.z), `${nook.id} stands on the deep loft`);
    assert.ok(['window', 'alcove'].includes(nook.kind));
  }
  assert.ok(READING_NOOKS.some((n) => n.kind === 'window'), 'window-seat nooks exist');
});

test('visitor walks in the grand doors, climbs the stair, reaches a nook', () => {
  const walk = (v, seconds, groundNear) => {
    let ground = groundNear;
    for (let t = 0; t < seconds; t += 1 / 30) {
      ground = libraryGround(v.x, v.z, ground) ?? ground;
      stepVisitor(v, { forward: 1, strafe: 0, fast: false }, 1 / 30, blockers, ground);
    }
    return ground;
  };
  // up the courtyard walkway from Elm Avenue and in through the
  // doors (heading north)
  const v = createVisitor(134, 63.6, 0);
  walk(v, 5, 0);
  assert.ok(v.z < GRAND.z1, `inside the hall, z=${v.z.toFixed(1)}`); // door-to-stair axis clear of the tree now
  assert.equal(zoneAt(v.x, v.z), 'library');
  // up the ONE wide widening staircase, foot to loft in one flight
  const c = createVisitor(134, 48.5, 0);
  const topGround = walk(c, 5, GRAND.floorY);
  assert.ok(c.z < GRAND.stair.zTop, `reached the deep arrival floor, z=${c.z.toFixed(1)}`);
  assert.ok(Math.abs(topGround - GRAND.loftY) < 0.05, `loft height ${topGround}`);
  assert.ok(Math.abs(stairY(134, 45.45) - 2.02) < 0.1, 'single flight mid-height');
  assert.equal(stairY(134, 48.5), GRAND.floorY, 'foot at floor height');
  // under the loft stays ground floor (no teleport up), on it stays loft
  assert.equal(libraryGround(125.05, 40.6, GRAND.floorY), GRAND.floorY);
  assert.equal(libraryGround(125.05, 40.6, GRAND.loftY), GRAND.loftY);
  assert.ok(underLoft(125.05, 40.6), 'stacks aisle is underneath the loft');
  // walls block except the door gap
  const w = createVisitor(127, 55, 0);
  walk(w, 2, 0);
  assert.ok(w.z > GRAND.z1, `front wall blocks away from doors, z=${w.z.toFixed(1)}`);
});

test('Noodle routes porch -> door -> stair -> nook, and words land on spots', () => {
  const r = route('porch', SPOTS.libNook.node);
  for (const n of ['libWalk', 'libDoorOut', 'libDoorIn', 'libStairBottom', 'libStairMid', 'libStairTop']) {
    assert.ok(r.includes(n), `${n} on route ${r.join(' → ')}`);
  }
  assert.ok(NODES.libStairMid[2] > 1.5 && NODES.libStairTop[2] > 3.5, 'stair nodes carry height');
  assert.equal(mainSpotFor('library', 'reading in a loft nook'), 'libNook');
  assert.equal(mainSpotFor('library', 'warming by the fireplace'), 'libFire');
  assert.equal(mainSpotFor('library', 'browsing the stacks'), 'libShelf');
  assert.equal(mainSpotFor('library', 'looking at the library Christmas tree'), 'libTree');
  for (const name of ['library', 'libTable', 'libShelf', 'libFire', 'libTree', 'libNook', 'libNookW', 'libWindow']) {
    assert.equal(SPOTS[name].group, 'library');
  }
  assert.ok(TELEPORTS.library && TELEPORTS.libraryInside && TELEPORTS.libraryLoft);
  assert.equal(TELEPORTS.libraryLoft.y, GRAND.loftY);
});

test('signpost points to the Public Library; home library untouched in prompt', async () => {
  const blade = SIGNPOSTS.flatMap((p) => p.blades).find((b) => b.text === 'Public Library');
  assert.ok(blade, 'Public Library blade exists');
  const mind = await readFile(new URL('../brain/mind.mjs', import.meta.url), 'utf8');
  assert.match(mind, /little personal library inside it/);
  assert.match(mind, /deep loft — half the building/);
  assert.match(mind, /no tables upstairs/);
  assert.match(mind, /fireplace on the left/);
  const main = await readFile(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /buildGrandLibrary\(scene, anim, snowables, \{ christmas: christmasOn \}\)/);
  assert.match(main, /buildReadingGarden/);
  assert.ok(!main.includes('buildPublicLibrary'), 'old standalone library no longer built');
});

test('east tree blocker exists only in season', () => {
  const plain = grandLibraryBlockers();
  const festive = grandLibraryBlockers({ christmas: true });
  assert.equal(festive.length, plain.length + 1);
  assert.ok(isChristmas({ month: 12, day: 24 }) && !isChristmas({ month: 7, day: 1 }));
});

test('Christmas lights strung across every street in town', () => {
  for (const street of ['Main Street', 'Elm Avenue', 'Market Street', 'Centennial Park']) {
    const n = TOWN_LIGHT_SPANS.filter((s) => s.street === street).length;
    assert.ok(n >= 6, `${street}: ${n} spans`);
  }
  for (const cx of CROSS) {
    const n = TOWN_LIGHT_SPANS.filter((s) => s.street === `Cross Street x=${cx}`).length;
    assert.ok(n >= 3, `cross street x=${cx}: ${n} spans`);
  }
  assert.ok(TOWN_LIGHT_SPANS.length >= 80, `${TOWN_LIGHT_SPANS.length} town spans`);
  assert.ok(LIGHT_STREETS.length >= 13);
  // clearance: lowest sagging point stays above doors, signs, heads
  for (const s of TOWN_LIGHT_SPANS) {
    assert.ok(Math.min(s.a[1], s.b[1]) - s.sag >= 3.9, `span on ${s.street} hangs too low`);
  }
  assert.ok(YARD_TREES.length >= 5, 'lit yard trees');
  const line = christmasLine(newWorld(), { month: 12, day: 24, year: 2026 });
  assert.match(line, /every street in town/);
  assert.match(line, /whole town glows/);
});

test('centre of town, far from home, with a big courtyard and walkway', () => {
  // x=134 is the town's east-west centre; the hall sits between
  // Main Street and Elm Avenue, courtyard opening onto Elm
  assert.equal(GRAND.cx, 134);
  assert.ok(GRAND.z0 > 34.2 && COURTYARD.z1 <= 64.4, 'between Main and Elm');
  const homeDist = Math.hypot(GRAND.cx - 1.7, GRAND.z1 - (-2.2));
  assert.ok(homeDist > 130, `door is ${homeDist.toFixed(0)} m from the porch (was ~31)`);
  const courtArea = (COURTYARD.x1 - COURTYARD.x0) * (COURTYARD.z1 - COURTYARD.z0);
  assert.ok(courtArea >= 350, `courtyard ${courtArea.toFixed(0)} m2`);
  assert.ok(WALKWAY.x1 - WALKWAY.x0 >= 4, 'walkway is wide');
  assert.equal((WALKWAY.x0 + WALKWAY.x1) / 2, GRAND.cx, 'walkway aims at the doors');
  assert.ok(COURTYARD_TREES.length >= 16, `${COURTYARD_TREES.length} smaller courtyard trees`);
  for (const t of COURTYARD_TREES) {
    assert.ok(t.r < 0.85, 'smaller trees, not street giants');
    assert.ok(!onWalkway(t.x, t.z), 'tree off the walkway');
    assert.ok(t.x - t.r > WALKWAY.x1 || t.x + t.r < WALKWAY.x0, 'canopy clear of walkway');
  }
  assert.ok(COURTYARD_LAMPS.length >= 8 && COURTYARD_BENCHES.length >= 6);
  assert.equal(COURTYARD_FOUNTAINS.length, 2);
  // hedges leave the walkway gap open at Elm Avenue
  for (const h of COURTYARD_HEDGES) {
    assert.ok(h.x1 <= WALKWAY.x0 + 0.01 || h.x0 >= WALKWAY.x1 - 0.01 || h.z1 < 60,
      'hedge does not cross the walkway');
  }
  // no road rect crosses the library grounds; x=134 resumes south
  for (const r of roadRects()) {
    const ox = Math.min(LIBRARY_LOT.x1, r.x1) - Math.max(LIBRARY_LOT.x0, r.x0);
    const oz = Math.min(LIBRARY_LOT.z1, r.z1) - Math.max(LIBRARY_LOT.z0, r.z0);
    assert.ok(!(ox > 0.01 && oz > 0.01), 'road through library grounds');
  }
});

test('loft is deep, half the building, not wrap-around; stacks underneath', async () => {
  assert.ok(READING_NOOKS.length >= 14 && READING_NOOKS.length <= 16,
    `${READING_NOOKS.length} reading nooks`);
  assert.ok(totalBooks() >= 13000, `${totalBooks()} books`);
  // deep mezzanine: exactly half the building depth, north half only
  assert.equal(LOFT.depth, (GRAND.z1 - GRAND.z0) / 2);
  assert.equal(LOFT.z1 - GRAND.z0, LOFT.depth);
  for (const [x, z] of [[122.9, 50.85], [134, 50.85], [145.1, 50.85], [122.9, 47], [145.1, 47]]) {
    assert.ok(!inLoft(x, z), `no wrap-around gallery at ${x},${z}`);
  }
  // FULL-WIDTH deep floor: arrival ~6 m deep, wall-to-wall, and
  // no nook sits on a west/east wall (no wrap-around reading)
  assert.ok(LOFT_ARRIVAL_DEPTH >= 5.5, `arrival depth ${LOFT_ARRIVAL_DEPTH.toFixed(1)} m`);
  assert.ok(LOFT.depth / (GRAND.z1 - GRAND.z0) >= 0.45, 'loft >=45% of building depth');
  assert.ok(inLoft(134, 37.9) && inLoft(124, 43.5) && inLoft(144, 43.5));
  assert.ok(inLoft(121, 41) && inLoft(147, 41), 'floor reaches both side walls');
  for (const nook of READING_NOOKS) {
    const lx = nook.x - 112;
    assert.ok(lx > 9.5 && lx < 34.5, `${nook.id} not on a side wall`);
  }
  const walkTo = (v, tx, tz, ground) => {
    for (let t = 0; t < 10; t += 1 / 30) {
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
  // circulation on the deep loft: arrival -> west wing -> edge ->
  // back via north strip -> east wing -> edge, no dead-end squeeze
  const v = createVisitor(130.25, 39.4, 0);
  let ground = GRAND.loftY;
  for (const [tx, tz] of [[126.8, 39.4], [126.8, 37.3], [122.9, 37.3], [122.9, 42.5],
    [122.9, 43.7], [125.8, 43.7], [122.9, 43.7], [122.9, 37.3], [141.2, 37.3],
    [145.1, 37.3], [145.5, 43.3], [142.2, 43.7]]) {
    ground = walkTo(v, tx, tz, ground);
    assert.equal(ground, GRAND.loftY, 'stays at loft height');
  }
  // underneath: enter the stacks through the aisle mouth from the
  // open hall and walk the aisle under the loft
  const u = createVisitor(125.05, 46.5, 0);
  let ug = GRAND.floorY;
  ug = walkTo(u, 125.05, 44.9, ug);
  ug = walkTo(u, 125.05, 40.6, ug);
  ug = walkTo(u, 125.05, 38.2, ug);
  assert.equal(ug, GRAND.floorY, 'under-loft aisle stays ground floor');
  assert.ok(underLoft(u.x, u.z));
  // no tables upstairs: builder source has no loft table, nook
  // side tables are gone (ground-floor reading tables remain);
  // sign on the entablature front, lit; benches slatted with arms;
  // courtyard lamps on the bulb curve
  const builder = await readFile(new URL('../site/js/grandLibrary.js', import.meta.url), 'utf8');
  assert.ok(!builder.includes('side table'), 'no nook side tables');
  assert.match(builder, /no tables upstairs/);
  assert.match(builder, /reading tables with green lamps/);
  assert.match(builder, /entablature's front face/);
  assert.match(builder, /emissiveMap: signTex/);
  assert.match(builder, /seat slats/);
  assert.match(builder, /armrests/);
  assert.match(builder, /bulb curve, not the dim pane curve/);
});

test('grand staircase: one wide widening flight, rails on flared edges, none across', async () => {
  const st = GRAND.stair;
  assert.ok(st.widthBottom >= 7.5 && st.widthTop >= 5, 'one wide flight');
  assert.ok(st.widthBottom > st.widthTop + 2, 'widens toward the foot');
  assert.ok(!st.lower && !st.upperW && !st.upperE && !st.landing, 'no split flights or landing');
  const boxes = grandLibraryBlockers();
  for (let z = st.zTop + 0.3; z < st.zBottom; z += 0.3) {
    const y = stairY(st.cx, z);
    const hit = boxes.some((b) => st.cx > b.x0 && st.cx < b.x1 && z > b.z0 && z < b.z1
      && b.y0 < y + 1.0 && b.y1 > y + 0.3);
    assert.ok(!hit, `rail crosses flight at ${st.cx},${z.toFixed(1)}`);
  }
  // builder slope rails rise north (+slope), not the old -slope bug
  const builder = await readFile(new URL('../site/js/grandLibrary.js', import.meta.url), 'utf8');
  assert.match(builder, /\[slope, side \* flare, 0\]/);
  assert.ok(!builder.includes('[-slope, 0, 0]'), 'old wrong-way rail rotation gone');
  assert.match(builder, /newel\(/);
});

test('entablature sign text fits the board, W and Y unclipped', async () => {
  assert.equal(LIBRARY_SIGN.text, 'WINTERPEG PUBLIC LIBRARY');
  // canvas aspect matches board aspect: no horizontal stretch
  const ca = LIBRARY_SIGN.canvasW / LIBRARY_SIGN.canvasH;
  const ba = LIBRARY_SIGN.boardW / LIBRARY_SIGN.boardH;
  assert.ok(Math.abs(ca - ba) / ba < 0.02, `canvas ${ca.toFixed(2)} vs board ${ba.toFixed(2)}`);
  // Georgia bold caps ~0.72em average advance is a harsh measure;
  // fitted size must keep the full string inside the padded width
  const measure = (px, t) => px * 0.72 * t.length;
  const inner = LIBRARY_SIGN.canvasW - LIBRARY_SIGN.padX * 2;
  const px = fitSignFontSize(measure, LIBRARY_SIGN.text, inner, LIBRARY_SIGN.startPx);
  assert.ok(measure(px, LIBRARY_SIGN.text) <= inner,
    `${measure(px, LIBRARY_SIGN.text).toFixed(0)}px text in ${inner}px inner width at ${px}px font`);
  assert.ok(px >= 64, `fitted font ${px}px still legible from the walkway`);
  // regression: the old fixed size on the old canvas overflowed
  assert.ok(measure(74, LIBRARY_SIGN.text) > 1024 - 28, 'old sign really did clip');
  const builder = await readFile(new URL('../site/js/grandLibrary.js', import.meta.url), 'utf8');
  assert.match(builder, /fitSignFontSize\(\(size, t\)/);
  assert.match(builder, /emissiveMap: signTex/, 'night-lit lettering kept');
});
