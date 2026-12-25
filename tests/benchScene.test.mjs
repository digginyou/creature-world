// The bench scene, end to end through the real decision path: the brain's
// words -> activityPose -> mainSpotFor -> benchWorkFor -> the bench spec's
// own geometry -> contactToHips/workGrip with the real seat transform from
// nav.js, the creature's arm lerp, and its lean settling. Round 2's tests
// aimed the tool at an abstract contact point and passed while the live
// scene failed: the contact floated beside the workpiece and the saw's
// teeth landed 0.28 away from where the math thought the tip was. These
// tests measure the rendered business point against the workpiece surface
// itself, so that class of failure cannot pass again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { activityPose, mainSpotFor, framePose, potterDecision } from '../site/js/poseLogic.js';
import {
  benchWorkFor, benchBirdhouseSpec, benchSignpostSpec, benchLocalToWorld, benchWorldToLocal,
  benchDirToWorld, surfaceDistance, contactFromBounds, contactToHips, hipsToWorld, workGrip,
  raiseAboveBench, rotateZToDir, TOOL_TIP_LOCAL, workCycle, BENCH_Y, BENCH_POS,
} from '../site/js/buildStages.js';
import { SPOTS } from '../site/js/nav.js';

const worldWith = (activity, projects, inventions = []) => ({
  now: { location: 'workbench', activity },
  projects,
  inventions,
});
const SIGNPOST_96 = { name: 'signpost', builds: 'signpost', progress: 96 };
const BIRDHOUSE_38 = { name: 'birdhouse', builds: 'birdhouse', progress: 38 };
const BIRDHOUSE_73 = { name: 'birdhouse', builds: 'birdhouse', progress: 73 };
const STOOL_55 = { name: 'A three-legged stool', kind: 'stool', progress: 55 };

test('bench activities read as tinkering, whatever the wording', () => {
  assert.equal(activityPose('building birdhouse'), 'tinker');
  assert.equal(activityPose('building a birdhouse'), 'tinker');
  assert.equal(activityPose('building a signpost'), 'tinker');
  assert.equal(activityPose('calibrating draft trap'), 'tinker');
  assert.equal(activityPose('making a stool'), null); // wording alone need not say it; the bench override covers it
  assert.equal(activityPose('drafting plans'), 'write');
  assert.equal(activityPose('pottering'), null);
  assert.equal(mainSpotFor('workbench', 'building birdhouse'), 'workbench');
  assert.equal(mainSpotFor('workbench', 'thinking it over'), 'benchPace');
});

test('the bench holds the project the activity names, with its spec', () => {
  const bird = benchWorkFor(worldWith('building birdhouse', [SIGNPOST_96, BIRDHOUSE_38]));
  assert.equal(bird.source, 'project');
  assert.equal(bird.item.name, 'birdhouse');
  assert.equal(bird.tool, 'hammer'); // 38%: framing
  assert.ok(bird.spec, 'staged projects carry a bench spec');
  assert.equal(bird.spec.kind, 'birdhouse');

  const sign = benchWorkFor(worldWith('building a signpost', [SIGNPOST_96, BIRDHOUSE_38]));
  assert.equal(sign.item.name, 'signpost');
  assert.equal(sign.tool, 'brush'); // 96%: finishing
  assert.equal(sign.spec.kind, 'signpost');

  const generic = benchWorkFor(worldWith('pottering', [SIGNPOST_96, BIRDHOUSE_38]));
  assert.equal(generic.item.name, 'signpost', 'unnamed work falls back to furthest along');

  const making = benchWorkFor(worldWith('making a stool', [BIRDHOUSE_38], [STOOL_55]));
  assert.equal(making.source, 'creation');
  assert.equal(making.tool, 'hammer');

  assert.equal(benchWorkFor(worldWith('building birdhouse', [], [])), null);
  assert.equal(benchWorkFor(worldWith('building birdhouse', [{ ...BIRDHOUSE_38, doneAt: 'x' }])), null, 'finished projects leave the bench');
});

test('seated at the bench with work waiting, the pose is tinker', () => {
  const seat = SPOTS.workbench;
  for (const activity of ['building birdhouse', 'building a signpost', 'calibrating draft trap', 'pottering', 'drafting plans', 'making a stool']) {
    const pose = framePose({
      walking: false, target: 'workbench', main: mainSpotFor('workbench', activity),
      spotPose: seat.pose, actPose: activityPose(activity), benchActive: true,
    });
    assert.equal(pose, 'tinker', `"${activity}" at the bench should tinker, got ${pose}`);
  }
  assert.equal(framePose({ walking: true, target: 'workbench', main: 'workbench', spotPose: 'tinker', actPose: 'tinker', benchActive: true }), 'walk');
  assert.equal(framePose({ walking: false, target: 'workbench', main: 'workbench', spotPose: 'tinker', actPose: 'tinker', benchActive: true, timerPose: 'hop' }), 'hop');
  assert.equal(framePose({ walking: false, target: 'benchPace', main: 'workbench', spotPose: 'think', actPose: 'tinker', benchActive: true }), 'think');
});

test('bench work keeps him at the bench; pacing breaks are short', () => {
  let seed = 7;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let atBench = 0;
  let total = 0;
  let target = 'workbench';
  let until = 0;
  for (let t = 0; t < 3600; t += 1) {
    if (target === 'workbench') atBench += 1;
    total += 1;
    until -= 1;
    if (until <= 0) {
      const d = potterDecision({ target, main: 'workbench', group: ['workbench', 'benchPace'], benchActive: true, rand });
      if (d.go) target = d.go;
      until = d.until;
      if (target === 'benchPace') assert.ok(d.until <= 14, `pace break too long: ${d.until}`);
    }
  }
  assert.ok(atBench / total > 0.8, `bench work should keep him at the bench, was ${(100 * atBench / total).toFixed(0)}%`);
  const seq = [0.1, 0.5]; const drift = potterDecision({ target: 'workbench', main: 'workbench', group: ['workbench', 'benchPace'], benchActive: false, rand: () => seq.shift() ?? 0.5 });
  assert.equal(drift.go, 'benchPace');
});

test('the bench birdhouse reads as a birdhouse at 30/65/90%, contact on its surface', () => {
  for (const f of [0.3, 0.65, 0.9]) {
    const spec = benchBirdhouseSpec(f);
    const names = spec.parts.map((p) => p.name);
    assert.ok(names.includes('wall'), `${f}: walls should exist (parts: ${names.join(',')})`);
    assert.ok(names.includes('floor'), `${f}: floor should exist`);
    if (f >= 0.65) assert.ok(names.includes('roof'), `${f}: a roof panel should exist`);
    // big enough to read at Low quality from the bench camera
    const h = spec.bounds.max[1] - spec.bounds.min[1];
    const w = spec.bounds.max[0] - spec.bounds.min[0];
    assert.ok(h >= 0.3 && w >= 0.4, `${f}: bench birdhouse too small to read (${w.toFixed(2)} x ${h.toFixed(2)})`);
    // contact and hold sit ON the geometry, not beside it
    assert.ok(spec.bounds.min[1] >= -0.005, `${f}: workpiece geometry sinks below the benchtop (${spec.bounds.min[1].toFixed(3)})`);
    assert.ok(surfaceDistance(spec, spec.contact) <= 0.02, `${f}: contact floats ${surfaceDistance(spec, spec.contact).toFixed(3)} off the piece`);
    assert.ok(surfaceDistance(spec, spec.hold) <= 0.02, `${f}: hold point floats ${surfaceDistance(spec, spec.hold).toFixed(3)} off the piece`);
    // the piece stands on the bench top, clear of its front edge
    const cw = benchLocalToWorld(spec.contact);
    assert.ok(cw[2] < -5.9, `${f}: contact too close to the bench front edge (z=${cw[2].toFixed(2)})`);
    assert.ok(cw[0] > -4.3 && cw[0] < -0.8, `${f}: contact off the bench top (x=${cw[0].toFixed(2)})`);
    assert.ok(cw[1] > BENCH_Y + 0.2, `${f}: contact should be up on the piece, not at bench level`);
  }
});

test('the bench signpost spec puts contact and hold on the wood', () => {
  for (const f of [0.1, 0.4, 0.82, 0.96]) {
    const spec = benchSignpostSpec(f);
    assert.ok(surfaceDistance(spec, spec.contact) <= 0.02, `${f}: contact off the wood by ${surfaceDistance(spec, spec.contact).toFixed(3)}`);
    assert.ok(surfaceDistance(spec, spec.hold) <= 0.02, `${f}: hold off the wood by ${surfaceDistance(spec, spec.hold).toFixed(3)}`);
  }
});

// One full bench session through the creature's real frame math: lean
// settling, contact/hold conversion, workGrip, the world-space bench
// clamp, and the arm lerp at jittered (sometimes very low) frame rates.
function simulateBench({ contact, hold, strokeDir, tool, surfaceOf, seconds = 300, dtMax = 0.25, strikeAt = 0.75 }) {
  const seat = SPOTS.workbench;
  let seed = 11;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let lean = 0;
  let wrist = [0.46, -0.16, 0.14];
  let holdS = [-0.46, -0.16, 0.14];
  let t = 0;
  let frames = 0;
  let strikeFrames = 0;
  let worstStrike = 0;
  let lastStrike = -Infinity;
  let worstGap = 0;
  let clampFrames = 0;
  const tipOff = rotateZToDir(TOOL_TIP_LOCAL[tool]);
  while (t < seconds) {
    const dt = 0.008 + rand() * (dtMax - 0.008);
    t += dt;
    frames += 1;
    lean += (0.2 - lean) * (1 - Math.exp(-dt * 8));
    const c = contactToHips(contact, seat.pos, seat.face, lean);
    const h = contactToHips(hold, seat.pos, seat.face, lean);
    let sd = null;
    if (strokeDir) {
      const tip = contactToHips([contact[0] + strokeDir[0], contact[1] + strokeDir[1], contact[2] + strokeDir[2]], seat.pos, seat.face, lean);
      const d = [tip[0] - c[0], tip[1] - c[1], tip[2] - c[2]];
      const l = Math.hypot(...d) || 1;
      sd = d.map((x) => x / l);
    }
    const g = workGrip(c, h, tool, t, sd);
    const wT = raiseAboveBench(g.wrist, seat.pos, seat.face, lean, BENCH_Y, 0.035);
    const hT = raiseAboveBench(g.hold, seat.pos, seat.face, lean, BENCH_Y, 0.055);
    if (Math.abs(wT[1] - g.wrist[1]) > 0.001 || Math.abs(hT[1] - g.hold[1]) > 0.001) clampFrames += 1;
    const k = frames === 1 ? 1 : Math.min(1, dt * 30);
    wrist = wrist.map((v, j) => v + (wT[j] - v) * k);
    holdS = holdS.map((v, j) => v + (hT[j] - v) * k);
    const wW = hipsToWorld(wrist, seat.pos, seat.face, lean);
    const hW = hipsToWorld(holdS, seat.pos, seat.face, lean);
    assert.ok(wW[1] >= BENCH_Y + 0.03, `${tool}: working wrist below benchtop at t=${t.toFixed(1)} (${wW[1].toFixed(3)})`);
    assert.ok(hW[1] >= BENCH_Y + 0.045, `${tool}: holding hand below benchtop at t=${t.toFixed(1)} (${hW[1].toFixed(3)})`);
    if (g.cycle.strike > strikeAt) {
      strikeFrames += 1;
      if (lastStrike > -Infinity) worstGap = Math.max(worstGap, t - lastStrike);
      lastStrike = t;
      // the rendered business point: lerped wrist + the tool's own tip
      // offset (the hammer's rotateX swing is ~0 at strike instants)
      let off = tipOff;
      if (tool === 'hammer') {
        const a = -g.cycle.lift * 0.45;
        const tl = TOOL_TIP_LOCAL.hammer;
        const y = tl[1] * Math.cos(a) - tl[2] * Math.sin(a);
        const z = tl[1] * Math.sin(a) + tl[2] * Math.cos(a);
        off = rotateZToDir([tl[0], y, z]);
      }
      const tipH = wrist.map((v, j) => v + off[j]);
      const tipW = hipsToWorld(tipH, seat.pos, seat.face, lean);
      worstStrike = Math.max(worstStrike, surfaceOf(tipW));
    }
  }
  return { frames, strikeFrames, worstStrike, worstGap, clampFrames };
}

// strike cadence as a property of the cycle itself, fine-sampled so frame
// jitter cannot hide strikes: the longest silence between strike events
function strikeCadence(tool) {
  let last = -Infinity;
  let worst = 0;
  let was = false;
  for (let t = 0; t < 120; t += 0.002) {
    const s = workCycle(t, tool).strike > 0.9;
    if (s && !was) {
      if (last > -Infinity) worst = Math.max(worst, t - last);
      last = t;
    }
    was = s;
  }
  return worst;
}

test('live path: birdhouse at 73% — saw teeth stay on the roof panel, hands above the bench', () => {
  const chosen = benchWorkFor(worldWith('building the birdhouse', [BIRDHOUSE_73]));
  assert.equal(chosen.tool, 'saw');
  const r = simulateBench({
    contact: benchLocalToWorld(chosen.spec.contact),
    hold: benchLocalToWorld(chosen.spec.hold),
    strokeDir: benchDirToWorld(chosen.spec.strokeDir),
    tool: 'saw',
    surfaceOf: (w) => surfaceDistance(chosen.spec, benchWorldToLocal(w)),
  });
  assert.ok(r.strikeFrames > 50, `too few strike frames sampled (${r.strikeFrames})`);
  assert.ok(r.worstStrike <= 0.02, `saw teeth leave the panel at strike by ${r.worstStrike.toFixed(3)}`);
  assert.ok(strikeCadence('saw') <= 4, 'saw strikes must land at least every ~4s');
  assert.equal(r.clampFrames, 0, 'bench clamp should never need to rescue this geometry');
});

test('live path: birdhouse at 38% — hammer lands on the wall top', () => {
  const chosen = benchWorkFor(worldWith('building birdhouse', [BIRDHOUSE_38]));
  assert.equal(chosen.tool, 'hammer');
  const contact = benchLocalToWorld(chosen.spec.contact);
  const r = simulateBench({
    contact,
    hold: benchLocalToWorld(chosen.spec.hold),
    strokeDir: benchDirToWorld(chosen.spec.strokeDir),
    tool: 'hammer',
    surfaceOf: (w) => surfaceDistance(chosen.spec, benchWorldToLocal(w)),
    // the hammer's strike instant is brief; sample it at frame rates that
    // can see it (the saw's broader bite is sampled at low fps above)
    dtMax: 0.02,
    strikeAt: 0.9,
  });
  assert.ok(r.worstStrike <= 0.02, `hammer face off the wall top at strike by ${r.worstStrike.toFixed(3)}`);
  assert.ok(strikeCadence('hammer') <= 4, 'hammer strikes must land at least every ~4s');
});

test('live path: signpost at 96% — brush stays on the arm', () => {
  const chosen = benchWorkFor(worldWith('building a signpost', [SIGNPOST_96]));
  assert.equal(chosen.tool, 'brush');
  const r = simulateBench({
    contact: benchLocalToWorld(chosen.spec.contact),
    hold: benchLocalToWorld(chosen.spec.hold),
    strokeDir: benchDirToWorld(chosen.spec.strokeDir),
    tool: 'brush',
    surfaceOf: (w) => surfaceDistance(chosen.spec, benchWorldToLocal(w)),
  });
  assert.ok(r.worstStrike <= 0.02, `brush leaves the arm by ${r.worstStrike.toFixed(3)}`);
});

test('live path: a creation measured from bounds — hammer lands on its top edge', () => {
  // a stool-sized creation as belongings would measure it
  const bounds = { min: [-0.2, 0, -0.18], max: [0.2, 0.34, 0.18] };
  const { contact, hold, strokeDir } = contactFromBounds(bounds);
  const spec = { parts: [{ shape: 'box', name: 'piece', size: [0.4, 0.34, 0.36], pos: [0, 0.17, 0] }] };
  const r = simulateBench({
    contact: benchLocalToWorld(contact),
    hold: benchLocalToWorld(hold),
    strokeDir: benchDirToWorld(strokeDir),
    tool: 'hammer',
    surfaceOf: (w) => surfaceDistance(spec, benchWorldToLocal(w)),
    dtMax: 0.02,
    strikeAt: 0.9,
  });
  assert.ok(r.worstStrike <= 0.02, `hammer off the creation's edge by ${r.worstStrike.toFixed(3)}`);
  assert.equal(r.clampFrames, 0);
});

test('the workpiece stands clear of the bench front edge and the static dressing', () => {
  // bench top: centre [-2.55, -6.55], 3.7 x 1.45 (house.js); front edge z=-5.825
  for (const f of [0.3, 0.65, 0.9]) {
    const spec = benchBirdhouseSpec(f);
    for (const x of [spec.bounds.min[0], spec.bounds.max[0]]) {
      for (const z of [spec.bounds.min[2], spec.bounds.max[2]]) {
        const w = benchLocalToWorld([x, 0, z]);
        assert.ok(w[2] < -5.85, `${f}: workpiece corner overhangs the bench front edge (z=${w[2].toFixed(2)})`);
        assert.ok(w[2] > -7.25 && w[0] > -4.35 && w[0] < -0.75, `${f}: workpiece corner off the bench top (${w.map((v) => v.toFixed(2))})`);
      }
    }
  }
  assert.equal(BENCH_POS[1], BENCH_Y);
});
