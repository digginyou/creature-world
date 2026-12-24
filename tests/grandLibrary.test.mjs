// Grand library + town-wide Christmas lights (Dec 24): the big
// library moved into Winterpeg, reading nooks upstairs, fireplace
// left, centre tree in season, and lights across every street.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  GRAND, LIBRARY_LOT, onLibraryLot, libraryGround, inLoft, stairY,
  READING_NOOKS, totalBooks, grandFootprint, grandVolume, oldVolume,
  grandLibraryBlockers,
} from '../site/js/grandLibraryData.js';
import { townLayout, townTrees, SIGNPOSTS, CROSS } from '../site/js/townLayout.js';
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
  // no generic building or street tree on the lot; Winterpeg Books gone
  for (const s of townLayout()) {
    assert.ok(!onLibraryLot(s.cx, s.cz, s.w, s.d), `building ${s.sign ?? ''} on library lot`);
    assert.notEqual(s.sign, 'WINTERPEG BOOKS');
  }
  for (const t of townTrees()) {
    assert.ok(!(t.x > LIBRARY_LOT.x0 - t.r && t.x < LIBRARY_LOT.x1 + t.r
      && t.z > LIBRARY_LOT.z0 - t.r && t.z < LIBRARY_LOT.z1 + t.r), 'tree on library lot');
  }
  assert.ok(totalBooks() >= 4000, `${totalBooks()} books on the runs`);
});

test('fireplace is left on entry, tree is centre, nooks are upstairs alcoves', () => {
  // entering through the south doors heading north, left is west
  assert.ok(GRAND.fireplace.x < GRAND.cx - 10, 'fireplace on the west (left) wall');
  assert.equal(GRAND.tree.x, GRAND.cx);
  assert.ok(Math.abs(GRAND.tree.z - 14.5) < 0.6, 'tree in the centre of the hall');
  assert.ok(READING_NOOKS.length >= 10, `${READING_NOOKS.length} reading nooks`);
  for (const nook of READING_NOOKS) {
    assert.ok(inLoft(nook.x, nook.z), `${nook.id} stands in a loft gallery`);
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
  // in through the doors (heading north)
  const v = createVisitor(22, 26.2, 0);
  walk(v, 3, 0);
  assert.ok(v.z < 22.5 && v.z > 15, `inside the hall, z=${v.z.toFixed(1)}`); // stopped by the tree ring
  assert.equal(zoneAt(v.x, v.z), 'library');
  // up the grand staircase from its foot
  const c = createVisitor(22, 12.8, 0);
  const topGround = walk(c, 4.5, GRAND.floorY);
  assert.ok(c.z < 8.2, `reached the north gallery, z=${c.z.toFixed(1)}`);
  assert.ok(Math.abs(topGround - GRAND.loftY) < 0.05, `loft height ${topGround}`);
  assert.ok(Math.abs(stairY(9.25) - 2.02) < 0.05, 'stair ramp mid-height');
  // under a gallery stays ground floor (no teleport up)
  assert.equal(libraryGround(9.1, 15.2, GRAND.floorY), GRAND.floorY);
  assert.equal(libraryGround(9.1, 15.2, GRAND.loftY), GRAND.loftY);
  // walls block except the door gap
  const w = createVisitor(15, 24.5, 0);
  walk(w, 2, 0);
  assert.ok(w.z > 22.5, `front wall blocks away from doors, z=${w.z.toFixed(1)}`);
});

test('Noodle routes porch -> door -> stair -> nook, and words land on spots', () => {
  const r = route('porch', SPOTS.libNook.node);
  for (const n of ['libDoorOut', 'libDoorIn', 'libStairBottom', 'libStairMid', 'libStairTop']) {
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
  assert.match(mind, /reading nook in the loft/);
  assert.match(mind, /fireplace on the left/);
  const main = await readFile(new URL('../site/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /buildGrandLibrary\(scene, anim, snowables, \{ christmas: christmasOn \}\)/);
  assert.match(main, /buildReadingGarden/);
  assert.ok(!main.includes('buildPublicLibrary'), 'old standalone library no longer built');
});

test('centre tree blocker exists only in season', () => {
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
