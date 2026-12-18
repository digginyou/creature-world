// Bench round 5: the lamp. Live on 2026-12-17 Button "built a floor
// lamp" with a thin rod aimed at the bench tray and no contact: the
// contact picker trusted bounding boxes, and the lamp's identity shade
// is a cone — its box top is a ring, so the contact sat in air above
// the shade's slope and the saw stroked beside the lamp. The overlay
// also had no work line left to read (deleted in d7114d9), so the
// failure could not name itself. Round 5: contacts come from raycast
// surface hits (on the mesh by construction), a broad fitting part
// gets hammered home, the stroke shrinks to the surface, a failed
// build falls back to part-list contact math instead of vanishing,
// and the work gate reports its refusal reason to the overlay.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  benchWorkFor, surfaceContactFromBoxes, pickSurfaceContact, pickFittingContact,
  creationPartBoxes, benchLocalToWorld, benchWorldToLocal, benchDirToWorld,
  contactToHips, hipsToWorld, workGrip, raiseAboveBench, rotateZToDir,
  TOOL_TIP_LOCAL, workCycle, BENCH_Y,
} from '../site/js/buildStages.js';
import { activityPose, framePose, mainSpotFor, potterDecision, workGate } from '../site/js/poseLogic.js';
import { SPOTS } from '../site/js/nav.js';

// the live lamp as belongings measured it (bench scale 0.55,
// holder-local): base disc, pole, identity base + stem, the identity
// shade cone's bounding box, the bulb dome. The fitting shade disc is
// excluded, as in belongings.
const LAMP_BOXES = [
  { min: [-0.055, -0.0083, -0.055], max: [0.055, 0.0193, 0.055] },
  { min: [-0.0138, 0.0055, -0.0138], max: [0.0138, 0.4455, 0.0138] },
  { min: [-0.1496, 0.0058, -0.1496], max: [0.1496, 0.0195, 0.1496] },
  { min: [-0.0084, 0.0143, -0.0088], max: [0.0084, 0.3135, 0.0088] },
  { min: [-0.1936, 0.3003, -0.1936], max: [0.1936, 0.4499, 0.1936] },
  { min: [-0.0176, 0.3311, -0.0176], max: [0.0176, 0.3663, 0.0176] },
];
const FITTING_DISC_BOX = { min: [-0.0825, 0.4648, -0.0825], max: [0.0825, 0.4812, 0.0825] };

// analytic distance from a point to the lamp's real surfaces: the
// shade cone (r 0.03 at y 0.4499 sloping to r 0.1936 at y 0.3003),
// the pole top disc, the base discs
function lampSurfaceDistance(p) {
  const r = Math.hypot(p[0], p[2]);
  let best = Infinity;
  const coneY = 0.4499 - Math.max(0, r - 0.03) * (0.1496 / 0.1636);
  if (r <= 0.1936) best = Math.min(best, Math.abs(p[1] - coneY));
  if (r <= 0.0138) best = Math.min(best, Math.abs(p[1] - 0.4455));
  if (r <= 0.1496) best = Math.min(best, Math.abs(p[1] - 0.0195));
  if (r <= 0.0825) best = Math.min(best, Math.abs(p[1] - 0.4812)); // fitting disc top
  return best;
}

// raycast-style hits over the lamp: grid points on the real surfaces
function lampHits() {
  const hits = [];
  const disc = (R, y, step = 0.02) => {
    for (let x = -R; x <= R; x += step) for (let z = -R; z <= R; z += step) {
      if (Math.hypot(x, z) <= R) hits.push({ x, y, z });
    }
  };
  disc(0.1496, 0.0195);
  disc(0.0138, 0.4455, 0.01);
  for (let r = 0.03; r <= 0.1936; r += 0.016) {
    const y = 0.4499 - (r - 0.03) * (0.1496 / 0.1636);
    for (let a = 0; a < Math.PI * 2; a += 0.5) hits.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r });
  }
  return hits;
}

function fittingHits() {
  const hits = [];
  for (let x = -0.08; x <= 0.08; x += 0.02) for (let z = -0.08; z <= 0.08; z += 0.02) {
    if (Math.hypot(x, z) <= 0.0825) hits.push({ x, y: 0.4812, z });
  }
  return hits;
}

test('the round-4 box pick floated over the lamp shade (the live failure)', () => {
  const old = surfaceContactFromBoxes(LAMP_BOXES);
  assert.ok(old, 'box picker finds a contact');
  assert.ok(lampSurfaceDistance(old.contact) > 0.05,
    `old contact ${old.contact.map((v) => v.toFixed(3))} floats ${lampSurfaceDistance(old.contact).toFixed(3)} off the shade`);
});

test('surface hits put the lamp contact on real geometry', () => {
  const picked = pickSurfaceContact(lampHits());
  assert.ok(picked, 'a surface contact should be found');
  assert.ok(lampSurfaceDistance(picked.contact) <= 0.005,
    `contact ${picked.contact.map((v) => v.toFixed(3))} is ${lampSurfaceDistance(picked.contact).toFixed(3)} off the surface`);
  assert.ok(lampSurfaceDistance(picked.hold) <= 0.005, 'hold rests on the piece');
  assert.ok(picked.strokeAmp >= 0.03 && picked.strokeAmp <= 0.11, `strokeAmp ${picked.strokeAmp}`);
  // the whole stroke stays on the surface band it was measured from
  const [cx, cy, cz] = picked.contact;
  for (const s of [-picked.strokeAmp, picked.strokeAmp]) {
    assert.ok(lampSurfaceDistance([cx + s, cy, cz]) <= 0.05, `stroke end ${s.toFixed(2)} leaves the piece`);
  }
});

test('the fitting shade disc gets hammered home', () => {
  const picked = pickFittingContact(fittingHits(), lampHits());
  assert.ok(picked, 'fitting pick should land');
  assert.equal(picked.tool, 'hammer');
  assert.ok(Math.abs(picked.contact[1] - 0.4812) <= 0.005, `contact on the disc top, got y ${picked.contact[1]}`);
  assert.ok(lampSurfaceDistance(picked.hold) <= 0.005, 'holding hand on the piece below');
  // a narrow fitting part is not hammered: the surface pick takes over
  assert.equal(pickFittingContact([{ x: 0, y: 0.5, z: 0 }], lampHits()), null);
});

test('benchWorkFor picks the lamp creation; the part-list fallback lands on a part', () => {
  const world = {
    now: { location: 'workbench', activity: 'building a floor lamp' },
    projects: [{ name: 'Trail Lamppost', builds: 'lamppost', progress: 15 }],
    inventions: [{
      name: 'A standing floor lamp', kind: 'lamp', progress: 25,
      parts: [
        { shape: 'cylinder', size: [0.2, 0.05, 0.2], pos: [0, 0, 0], rot: [0, 0, 0] },
        { shape: 'cylinder', size: [0.05, 0.8, 0.05], pos: [0, 0.4, 0], rot: [0, 0, 0] },
        { shape: 'cylinder', size: [0.3, 0.03, 0.3], pos: [0, 0.8, 0], rot: [0, 0, 0] },
        { shape: 'sphere', size: [0.1, 0.1, 0.1], pos: [0, 0.9, 0], rot: [0, 0, 0] },
        { shape: 'box', size: [0.2, 0.2, 0.03], pos: [0, 0.95, 0.15], rot: [0, 0, 0] },
      ],
    }],
  };
  const chosen = benchWorkFor(world);
  assert.equal(chosen.source, 'creation');
  assert.equal(chosen.tool, 'saw');
  const boxes = creationPartBoxes(chosen.item);
  assert.equal(boxes.length, 2, 'only the shown parts (base + pole) are work surfaces');
  const picked = surfaceContactFromBoxes(boxes);
  assert.ok(picked, 'fallback contact exists even if the renderer dies');
  const onPart = boxes.some((b) => picked.contact[0] >= b.min[0] - 0.001 && picked.contact[0] <= b.max[0] + 0.001
    && picked.contact[2] >= b.min[2] - 0.001 && picked.contact[2] <= b.max[2] + 0.001
    && Math.abs(picked.contact[1] - b.max[1]) <= 0.02);
  assert.ok(onPart, 'fallback contact sits on a shown part');
});

test('the work gate names its refusal', () => {
  const benchInfo = { kind: 'bench', tool: 'hammer' };
  const base = { walking: false, target: 'workbench', pose: 'tinker', benchInfo, renoInfo: null, benchState: { hasWork: true, error: null } };
  assert.equal(workGate(base).work, benchInfo);
  assert.equal(workGate({ ...base, pose: 'think' }).reason, 'pose:think');
  assert.equal(workGate({ ...base, walking: true }).reason, 'walking');
  assert.equal(workGate({ ...base, benchInfo: null }).reason, 'no-workpiece');
  assert.equal(workGate({ ...base, benchInfo: null, benchState: { hasWork: false, error: 'boom' } }).reason, 'set-error:boom');
  assert.equal(workGate({ ...base, target: 'benchPace' }).reason, 'target:benchPace');
  assert.equal(workGate({ ...base, target: 'renoStand', benchInfo: null }).reason, 'no-reno-timber');
  assert.equal(workGate({ ...base, target: 'renoStand', benchInfo: null, renoInfo: { kind: 'reno' } }).work.kind, 'reno');
});

// one bench session through the creature's frame math with the lamp's
// fitting-disc contact and the hammer: tip on the disc at strikes,
// readable cycle, hands above the benchtop
function simulateLamp({ seconds = 300, dtMax = 0.02 } = {}) {
  const picked = pickFittingContact(fittingHits(), lampHits());
  const contact = benchLocalToWorld(picked.contact);
  const hold = benchLocalToWorld(picked.hold);
  const strokeDir = benchDirToWorld(picked.strokeDir);
  const seat = SPOTS.workbench;
  let seed = 23;
  const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  let lean = 0;
  let wrist = [0.46, -0.16, 0.14];
  let holdS = [-0.46, -0.16, 0.14];
  let t = 0;
  let frames = 0;
  let strikeFrames = 0;
  let worstStrike = 0;
  let puffFrames = 0;
  let tipWindowMin = Infinity;
  const tipHist = [];
  const discDist = (p) => {
    const dx = Math.max(FITTING_DISC_BOX.min[0] - p[0], 0, p[0] - FITTING_DISC_BOX.max[0]);
    const dy = Math.max(FITTING_DISC_BOX.min[1] - p[1], 0, p[1] - FITTING_DISC_BOX.max[1]);
    const dz = Math.max(FITTING_DISC_BOX.min[2] - p[2], 0, p[2] - FITTING_DISC_BOX.max[2]);
    const outside = Math.hypot(dx, dy, dz);
    return outside > 0 ? outside : Math.min(p[0] - FITTING_DISC_BOX.min[0], FITTING_DISC_BOX.max[0] - p[0], p[1] - FITTING_DISC_BOX.min[1], FITTING_DISC_BOX.max[1] - p[1], p[2] - FITTING_DISC_BOX.min[2], FITTING_DISC_BOX.max[2] - p[2]);
  };
  while (t < seconds) {
    const dt = 0.004 + rand() * (dtMax - 0.004);
    t += dt;
    frames += 1;
    lean += (0.2 - lean) * (1 - Math.exp(-dt * 8));
    const c = contactToHips(contact, seat.pos, seat.face, lean);
    const h = contactToHips(hold, seat.pos, seat.face, lean);
    const tip = contactToHips([contact[0] + strokeDir[0], contact[1] + strokeDir[1], contact[2] + strokeDir[2]], seat.pos, seat.face, lean);
    const d = [tip[0] - c[0], tip[1] - c[1], tip[2] - c[2]];
    const l = Math.hypot(...d) || 1;
    const g = workGrip(c, h, 'hammer', t, d.map((x) => x / l), picked.strokeAmp);
    const wT = raiseAboveBench(g.wrist, seat.pos, seat.face, lean, BENCH_Y, 0.035);
    const hT = raiseAboveBench(g.hold, seat.pos, seat.face, lean, BENCH_Y, 0.055);
    const k = frames === 1 ? 1 : Math.min(1, dt * 30);
    wrist = wrist.map((v, j) => v + (wT[j] - v) * k);
    holdS = holdS.map((v, j) => v + (hT[j] - v) * k);
    const wW = hipsToWorld(wrist, seat.pos, seat.face, lean);
    const hW = hipsToWorld(holdS, seat.pos, seat.face, lean);
    assert.ok(wW[1] >= BENCH_Y + 0.03, `working wrist below benchtop at t=${t.toFixed(1)}`);
    assert.ok(hW[1] >= BENCH_Y + 0.045, `holding hand below benchtop at t=${t.toFixed(1)}`);
    const a = -g.cycle.lift * 0.45;
    const tl = TOOL_TIP_LOCAL.hammer;
    const off = rotateZToDir([tl[0], tl[1] * Math.cos(a) - tl[2] * Math.sin(a), tl[1] * Math.sin(a) + tl[2] * Math.cos(a)]);
    const tipW = hipsToWorld(wrist.map((v, j) => v + off[j]), seat.pos, seat.face, lean);
    tipHist.push([t, tipW]);
    while (tipHist.length && tipHist[0][0] < t - 3) tipHist.shift();
    if (t >= 3 && tipHist.length > 5) {
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (const [, p] of tipHist) for (let j = 0; j < 3; j += 1) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); }
      tipWindowMin = Math.min(tipWindowMin, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
    }
    if (g.cycle.strike > 0.9) {
      strikeFrames += 1;
      worstStrike = Math.max(worstStrike, discDist(benchWorldToLocal(tipW)));
    }
    if (workCycle(t, 'hammer').strike > 0.5) puffFrames += 1;
  }
  return { strikeFrames, worstStrike, tipWindowMin, puffFrames };
}

test('live path: lamp disc hammered home — tip lands on the disc, cycle reads', () => {
  const r = simulateLamp();
  assert.ok(r.strikeFrames > 50, `too few strike frames sampled (${r.strikeFrames})`);
  assert.ok(r.worstStrike <= 0.02, `hammer tip leaves the disc at strike by ${r.worstStrike.toFixed(3)}`);
  assert.ok(r.tipWindowMin >= 0.05, `tip barely moves in some 3s window (${r.tipWindowMin.toFixed(3)})`);
  assert.ok(r.puffFrames > 100, 'dust puffs key off the strikes');
});

// the whole gate path over a bench session: pottering, poses, and the
// gate — work must be engaged in nearly every seated tinker frame and
// he must mostly stay at the bench
test('gate path: lamp session keeps work engaged and Button at the bench', () => {
  const activity = 'building a floor lamp';
  const main = mainSpotFor('workbench', activity, null, null);
  assert.equal(main, 'workbench');
  assert.equal(activityPose(activity), 'tinker');
  let seatedTinker = 0;
  let workOn = 0;
  let benchFrames = 0;
  let frames = 0;
  for (let seed = 1; seed <= 5; seed += 1) {
    let s = seed * 7919;
    const rand = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
    let target = 'workbench';
    let walking = false;
    let walkLeft = 0;
    let potterUntil = 6;
    let t = 0;
    while (t < 300) {
      const dt = 0.008 + rand() * 0.24;
      t += dt;
      frames += 1;
      if (walking) { walkLeft -= dt; if (walkLeft <= 0) walking = false; }
      const benchInfo = !walking && target === 'workbench' ? { kind: 'bench', tool: 'hammer' } : null;
      const pose = framePose({ walking, target, main, spotPose: SPOTS[target].pose, actPose: activityPose(activity), benchActive: Boolean(benchInfo), renoActive: false, timerPose: null });
      const gate = workGate({ walking, target, pose, benchInfo, renoInfo: null, benchState: { hasWork: true, error: null } });
      if (target === 'workbench') benchFrames += 1;
      if (pose === 'tinker' && target === 'workbench' && !walking) {
        seatedTinker += 1;
        if (gate.work) workOn += 1;
        else assert.fail(`seated tinker frame refused work: ${gate.reason}`);
      }
      potterUntil -= dt;
      if (!walking && potterUntil <= 0) {
        const dec = potterDecision({ target, main, group: ['workbench', 'benchPace'], benchActive: true, workSpot: 'workbench', rand });
        if (dec.go && dec.go !== target) { target = dec.go; walking = true; walkLeft = 2; }
        potterUntil = dec.until;
      }
    }
  }
  assert.ok(workOn / seatedTinker >= 0.95, `work engaged in ${(100 * workOn / seatedTinker).toFixed(1)}% of seated tinker frames`);
  assert.ok(benchFrames / frames >= 0.8, `bench occupancy ${(100 * benchFrames / frames).toFixed(1)}%`);
});
