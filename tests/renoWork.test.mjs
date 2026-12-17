// The reno sawhorse scene, through the real decision path: the
// brain's words -> activityPose -> mainSpotFor -> the stand spec's
// own geometry -> contactToHips/workGrip with the real standing
// transform from nav.js. Live on 2026-12-16 Button "chiseling
// window frame timber" stood at the stand with empty hands — the
// activity read as browsing and no workpiece contract existed away
// from the bench. These tests pin the whole chain so construction
// shows him working wherever he works.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activityPose, baseForHome, mainSpotFor, framePose, potterDecision } from '../site/js/poseLogic.js';
import {
  RENO_STAND, toolForReno, contactToHips, hipsToWorld, workGrip,
  raiseAboveBench, rotateZToDir, TOOL_TIP_LOCAL, workCycle,
} from '../site/js/buildStages.js';
import { SPOTS } from '../site/js/nav.js';

const RENO = { stage: 3, progress: 40 };

test('reno activities read as tinkering, whatever the wording', () => {
  assert.equal(activityPose('chiseling window frame timber'), 'tinker');
  assert.equal(activityPose('sawing studs for the kitchen wall'), 'tinker');
  assert.equal(activityPose('renovating the bathroom'), 'tinker');
  assert.equal(activityPose('planing a door frame'), 'tinker');
  assert.equal(activityPose('grouting the new tiles'), 'tinker');
  assert.equal(activityPose('knocking through the pantry wall'), 'tinker');
  // study is not studs
  assert.notEqual(activityPose('studying the old blueprints'), 'tinker');
});

// the seam that broke live on 2026-12-16 evening: main.js routed
// any home activity containing "window" to the window spot before
// mainSpotFor ever saw it, so chiseling window frame timber left
// him idle by the rug. The base decision is pinned here now.
test('a window frame is work, a window view is the window', () => {
  assert.equal(baseForHome('chiseling window frame timber'), 'home');
  assert.equal(baseForHome('fitting the new window frame'), 'home');
  assert.equal(baseForHome('looking out the window at the snow'), 'homeWindow');
  assert.equal(baseForHome('watching birds through the window'), 'homeWindow');
  assert.equal(baseForHome('reading by the fire'), 'home');
  // the full chain main.js runs: base -> spot
  assert.equal(mainSpotFor(baseForHome('chiseling window frame timber'), 'chiseling window frame timber', null, RENO), 'renoStand');
});

test('hands-on work at home goes to the stand while the reno runs', () => {
  assert.equal(mainSpotFor('home', 'chiseling window frame timber', null, RENO), 'renoStand');
  assert.equal(mainSpotFor('home', 'chiseling window frame timber', null, null), 'home');
  assert.equal(mainSpotFor('home', 'chiseling window frame timber', null, { stage: 8, doneAt: 'x' }), 'home');
  assert.equal(mainSpotFor('home', 'reading the seed catalogue', null, RENO), 'homeTable');
  // bench work still belongs at the bench
  assert.equal(mainSpotFor('workbench', 'building the birdhouse', null, RENO), 'workbench');
});

test('at the stand with timber waiting, the frame pose is work', () => {
  // the live failure: actPose said browse (window!) and won
  const pose = framePose({
    walking: false, target: 'renoStand', main: 'renoStand',
    spotPose: SPOTS.renoStand.pose, actPose: 'browse',
    benchActive: false, renoActive: true,
  });
  assert.equal(pose, 'tinker');
  // no timber, no forced work pose
  const idle = framePose({
    walking: false, target: 'renoStand', main: 'renoStand',
    spotPose: 'idle', actPose: 'idle', benchActive: false, renoActive: false,
  });
  assert.equal(idle, 'idle');
});

test('pottering keeps him at the stand while stand work is active', () => {
  const stay = potterDecision({ target: 'renoStand', main: 'renoStand', group: [], workSpot: 'renoStand', rand: () => 0.5 });
  assert.equal(stay.go, null);
  assert.ok(stay.until >= 40);
  const back = potterDecision({ target: 'home', main: 'renoStand', group: [], workSpot: 'renoStand', rand: () => 0.5 });
  assert.equal(back.go, 'renoStand');
});

test('the tool follows his words, then the stage', () => {
  assert.equal(toolForReno('chiseling window frame timber', 3), 'chisel');
  assert.equal(toolForReno('sawing studs', 3), 'saw');
  assert.equal(toolForReno('hammering the frame together', 3), 'hammer');
  assert.equal(toolForReno('painting the new wall', 3), 'brush');
  assert.equal(toolForReno('working on the reno', 1), 'saw');
  assert.equal(toolForReno('working on the reno', 7), 'brush');
});

test('contact and hold sit on the timber itself', () => {
  const [px, py, pz] = RENO_STAND.pos;
  const [sx, sy, sz] = RENO_STAND.size;
  for (const p of [RENO_STAND.contact, RENO_STAND.hold]) {
    assert.ok(Math.abs(p[0] - px) <= sx / 2, 'on the timber span');
    assert.ok(Math.abs(p[1] - (py + sy / 2)) < 0.02, 'on the top face');
    assert.ok(Math.abs(p[2] - pz) <= sz / 2, 'on the timber depth');
  }
});

test('the chisel lands on the timber and both hands stay above it', () => {
  const spot = SPOTS.renoStand;
  const seatPos = spot.pos; // standing: root at the spot
  const face = spot.face;
  const lean = 0.12;
  const c = contactToHips(RENO_STAND.contact, seatPos, face, lean);
  const h = contactToHips(RENO_STAND.hold, seatPos, face, lean);
  // stroke direction in hips space, the way creature.js derives it
  const tip = contactToHips(
    [RENO_STAND.contact[0] + RENO_STAND.strokeDir[0], RENO_STAND.contact[1], RENO_STAND.contact[2]],
    seatPos, face, lean,
  );
  const sd = [tip[0] - c[0], tip[1] - c[1], tip[2] - c[2]];
  const sdl = Math.hypot(...sd) || 1;
  const strokeDir = sd.map((v) => v / sdl);
  let strikes = 0;
  for (let t = 0; t < 30; t += 1 / 30) {
    const cyc = workCycle(t, 'chisel');
    const g = workGrip(c, h, 'chisel', t, strokeDir);
    const wristW = hipsToWorld(raiseAboveBench(g.wrist, seatPos, face, lean, RENO_STAND.topY, 0.035), seatPos, face, lean);
    const holdW = hipsToWorld(raiseAboveBench(g.hold, seatPos, face, lean, RENO_STAND.topY, 0.055), seatPos, face, lean);
    assert.ok(wristW[1] >= RENO_STAND.topY + 0.03, `working wrist above the timber at t=${t.toFixed(2)}: ${wristW[1].toFixed(3)}`);
    assert.ok(holdW[1] >= RENO_STAND.topY + 0.05, `holding wrist above the timber at t=${t.toFixed(2)}: ${holdW[1].toFixed(3)}`);
    if (cyc.strike > 0.85) {
      strikes++;
      // the rendered business point: wrist + the tool's own tip offset
      // (rotateZToDir onto WORK_DIR, the same composition creature.js
      // renders through workToolOrientation)
      const rotated = rotateZToDir(TOOL_TIP_LOCAL.chisel);
      const tipHips = [g.wrist[0] + rotated[0], g.wrist[1] + rotated[1], g.wrist[2] + rotated[2]];
      const tipW = hipsToWorld(tipHips, seatPos, face, lean);
      const dist = Math.hypot(tipW[0] - RENO_STAND.contact[0], tipW[1] - RENO_STAND.contact[1], tipW[2] - RENO_STAND.contact[2]);
      assert.ok(dist <= 0.06, `chisel tip on the contact at t=${t.toFixed(2)}: ${dist.toFixed(3)}`);
    }
  }
  assert.ok(strikes > 10, `chisel bites regularly: ${strikes}`);
});
