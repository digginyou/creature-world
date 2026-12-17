import test from 'node:test';
import assert from 'node:assert/strict';
import { stageReveal, signpostStage, birdhouseStage, toolForProgress, workCycle, workGrip, raiseAboveBench, contactToHips, hipsToWorld, TOOL_TIP_LOCAL, BENCH_Y } from '../site/js/buildStages.js';
import { SPOTS } from '../site/js/nav.js';

test('components reveal in build order as progress grows', () => {
  assert.equal(stageReveal(0, 10), 1);
  assert.equal(stageReveal(0.3, 10), 3);
  assert.equal(stageReveal(0.5, 10), 5);
  assert.equal(stageReveal(0.99, 10), 10);
  assert.equal(stageReveal(1, 10), 10);
  assert.equal(stageReveal(0.5, 0), 0);
  // monotonic: more progress never un-builds anything
  let last = 0;
  for (let f = 0; f <= 1.001; f += 0.05) {
    const n = stageReveal(f, 12);
    assert.ok(n >= last, `reveal went backwards at ${f}`);
    last = n;
  }
});

test('the signpost grows post, arms, then straightens the last one', () => {
  assert.equal(signpostStage(0), 0); // post lying down
  assert.equal(signpostStage(0.2), 1); // post up
  assert.equal(signpostStage(0.4), 2); // first arm
  assert.equal(signpostStage(0.6), 3); // second arm
  assert.equal(signpostStage(0.82), 4); // third arm askew (the live signpost)
  assert.equal(signpostStage(1), 5); // finished
});

test('the birdhouse grows floor, walls, door, roof, tenant', () => {
  assert.equal(birdhouseStage(0), 0);
  assert.equal(birdhouseStage(0.2), 1); // post + floor
  assert.equal(birdhouseStage(0.3), 2); // back + one side (the live birdhouse)
  assert.equal(birdhouseStage(0.5), 3); // front wall with the door hole
  assert.equal(birdhouseStage(0.7), 4); // one roof panel
  assert.equal(birdhouseStage(0.85), 5); // second panel askew
  assert.equal(birdhouseStage(1), 6); // finished
});

test('the tool matches the stage of work', () => {
  assert.equal(toolForProgress(10), 'hammer');
  assert.equal(toolForProgress(39), 'hammer');
  assert.equal(toolForProgress(40), 'saw');
  assert.equal(toolForProgress(77), 'saw');
  assert.equal(toolForProgress(78), 'brush');
  assert.equal(toolForProgress(100), 'brush');
  assert.equal(toolForProgress(30, 'stool'), 'saw');
  assert.equal(toolForProgress(60, 'stool'), 'hammer');
  assert.equal(toolForProgress(90, 'stool'), 'brush');
  assert.equal(toolForProgress(30, 'clock'), 'driver');
  assert.equal(toolForProgress(80, 'clock'), 'brush');
});

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

test('the work cycle bursts, pauses, and the hammer lands', () => {
  let strikes = 0;
  let active = 0;
  let samples = 0;
  for (let t = 0; t < 30; t += 0.02) {
    const c = workCycle(t, 'hammer');
    if (c.strike > 0.9) strikes += 1;
    if (c.active) active += 1;
    samples += 1;
    assert.ok(c.lift >= 0 && c.lift <= 1, `lift out of range at ${t}`);
  }
  assert.ok(strikes > 10, 'hammer should land regularly');
  const frac = active / samples;
  assert.ok(frac > 0.5 && frac < 0.85, `active fraction ${frac} should leave room for pauses`);
  // saw strokes cross zero both ways; driver twist stays bounded
  let sawMin = 0;
  let sawMax = 0;
  for (let t = 0; t < 10; t += 0.02) {
    const s = workCycle(t, 'saw').stroke;
    sawMin = Math.min(sawMin, s);
    sawMax = Math.max(sawMax, s);
    assert.ok(Math.abs(workCycle(t, 'driver').twist) < 0.7);
    assert.ok(Math.abs(workCycle(t, 'brush').sweep) <= 0.13);
  }
  assert.ok(sawMin < -0.09 && sawMax > 0.09, 'saw should stroke back and forth, visibly');
  // the saw bites at stroke extremes, so its strike peaks there
  let sawStrikes = 0;
  let was = false;
  for (let t = 0; t < 10; t += 0.01) {
    const s2 = workCycle(t, 'saw').strike > 0.9;
    if (s2 && !was) sawStrikes += 1;
    was = s2;
  }
  assert.ok(sawStrikes >= 10, `saw should bite regularly (got ${sawStrikes})`);
});

test('the tool business point lands on the contact and hands clear the bench in world space', () => {
  const seat = SPOTS.workbench;
  // a contact up on a workpiece, in world space like the live bench specs
  const contact = [-2.83, BENCH_Y + 0.41, -6.15];
  const hold = [-2.95, BENCH_Y + 0.33, -6.02];
  const c = contactToHips(contact, seat.pos, seat.face);
  const h = contactToHips(hold, seat.pos, seat.face);
  for (const tool of ['hammer', 'saw', 'brush', 'driver']) {
    assert.ok(Math.hypot(...TOOL_TIP_LOCAL[tool]) > 0.2, `${tool} needs a real business point`);
    let closest = Infinity;
    for (let t = 0; t < 20; t += 0.005) {
      const g = workGrip(c, h, tool, t);
      const wristW = hipsToWorld(raiseAboveBench(g.wrist, seat.pos, seat.face, 0.2, BENCH_Y, 0.035), seat.pos, seat.face);
      const holdW = hipsToWorld(raiseAboveBench(g.hold, seat.pos, seat.face, 0.2, BENCH_Y, 0.055), seat.pos, seat.face);
      assert.ok(wristW[1] >= BENCH_Y + 0.03, `${tool} wrist below bench at ${t}: ${wristW[1]}`);
      assert.ok(holdW[1] >= BENCH_Y + 0.05, `${tool} holding hand below bench at ${t}`);
      closest = Math.min(closest, dist(hipsToWorld(g.tipPoint, seat.pos, seat.face), contact));
    }
    assert.ok(closest < 0.02, `${tool} business point never reaches contact (closest ${closest})`);
  }
  // at the strike instant the hammer face is on the contact, not near it
  let struck = false;
  for (let t = 0; t < 5; t += 0.002) {
    const g = workGrip(c, h, 'hammer', t);
    if (g.cycle.strike > 0.99) {
      assert.ok(dist(hipsToWorld(g.tipPoint, seat.pos, seat.face), contact) < 0.01, `strike tip off contact by ${dist(hipsToWorld(g.tipPoint, seat.pos, seat.face), contact)}`);
      struck = true;
    }
  }
  assert.ok(struck, 'no strike instant sampled');
  // raiseAboveBench actually lifts a target that starts below the top
  const low = contactToHips([-2.7, BENCH_Y - 0.2, -6.0], seat.pos, seat.face);
  const raised = raiseAboveBench(low, seat.pos, seat.face, 0.2, BENCH_Y, 0.05);
  assert.ok(hipsToWorld(raised, seat.pos, seat.face)[1] >= BENCH_Y + 0.049, 'raiseAboveBench must clear the benchtop');
});
