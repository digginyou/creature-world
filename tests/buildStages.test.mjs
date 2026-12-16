import test from 'node:test';
import assert from 'node:assert/strict';
import { stageReveal, signpostStage, birdhouseStage, toolForProgress, workCycle, workGrip, TOOL_TIP } from '../site/js/buildStages.js';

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
    assert.ok(Math.abs(workCycle(t, 'brush').sweep) <= 0.11);
  }
  assert.ok(sawMin < -0.07 && sawMax > 0.07, 'saw should stroke back and forth, visibly');
});

test('the tool tip lands on the contact point and hands stay above the bench', () => {
  const benchY = 0.35; // hips-space benchtop height, roughly the live scene
  const contact = [0.05, benchY + 0.25, 0.82];
  for (const tool of ['hammer', 'saw', 'brush', 'driver']) {
    assert.ok(TOOL_TIP[tool] > 0.2, `${tool} needs a real tip length`);
    let closest = Infinity;
    for (let t = 0; t < 20; t += 0.02) {
      const g = workGrip(contact, tool, t, benchY);
      assert.ok(g.wrist[1] >= benchY + 0.03, `${tool} wrist below bench at ${t}: ${g.wrist[1]}`);
      assert.ok(g.hold[1] >= benchY + 0.01, `${tool} holding hand below bench at ${t}`);
      closest = Math.min(closest, dist(g.tipPoint, contact));
    }
    // hammer and driver touch exactly; saw and brush cross the contact
    const tol = tool === 'hammer' || tool === 'driver' ? 0.02 : 0.08;
    assert.ok(closest < tol, `${tool} tip never reaches contact (closest ${closest})`);
  }
  // at the strike instant the hammer tip is on the contact, not near it
  let struck = false;
  for (let t = 0; t < 5; t += 0.005) {
    const g = workGrip(contact, 'hammer', t, benchY);
    if (g.cycle.strike > 0.99) {
      assert.ok(dist(g.tipPoint, contact) < 0.01, `strike tip off contact by ${dist(g.tipPoint, contact)}`);
      struck = true;
    }
  }
  assert.ok(struck, 'no strike instant sampled');
});
