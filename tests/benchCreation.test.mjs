// Bench round 4: the creation workpiece path. Live on 2026-12-17 the
// toolbox sat untouched while Button "built" it: the contact came from
// the union bounds' front-top corner, which is air whenever the piece
// has a handle arch above its lid and a contact-shade plane widening
// its bounds — the hammer struck 0.075 off the surface and the holding
// hand hovered. Creations now pick contact/hold from the piece's own
// surface boxes (surfaceContactFromBoxes), the same on-the-geometry
// contract the staged project specs always had. These tests drive that
// selection plus the creature's frame math against box-surface
// distance, so the floating-corner class of failure cannot pass again.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  benchWorkFor, surfaceContactFromBoxes, contactFromBounds, benchLocalToWorld,
  benchWorldToLocal, benchDirToWorld, contactToHips, hipsToWorld, workGrip,
  raiseAboveBench, rotateZToDir, TOOL_TIP_LOCAL, workCycle, BENCH_Y,
} from '../site/js/buildStages.js';
import { SPOTS } from '../site/js/nav.js';

// the live toolbox as belongings measures it: parts + identity layer at
// bench scale 0.55, holder-local boxes, plus the contact-shade plane
// (a thin box the surface picker must ignore) and NO fitting latch
// (excluded by the caller, as in belongings)
const TOOLBOX_BOXES = [
  { min: [-0.165, 0.0055, -0.0825], max: [0.165, 0.2255, 0.0825] }, // parts body
  { min: [-0.165, 0.2255, -0.0825], max: [0.165, 0.253, 0.0825] }, // parts lid
  { min: [-0.0275, 0.253, -0.055], max: [0.0275, 0.308, 0.055] }, // parts handle
  { min: [-0.165, 0.0055, -0.0957], max: [0.165, 0.1771, 0.0957] }, // identity body
  { min: [-0.1716, 0.1769, -0.1023], max: [0.1716, 0.2016, 0.1023] }, // identity lid
  { min: [-0.0792, 0.1474, -0.0066], max: [0.0792, 0.3058, 0.0066] }, // handle arch (torus bbox)
  { min: [-0.0781, 0.19, -0.0055], max: [-0.0671, 0.218, 0.0055] }, // handle post
  { min: [0.0671, 0.19, -0.0055], max: [0.0781, 0.218, 0.0055] }, // handle post
  { min: [-0.0138, 0.155, 0.0957], max: [0.0138, 0.188, 0.1023] }, // identity latch
  { min: [-0.1925, 0.002, -0.1925], max: [0.1925, 0.003, 0.1925] }, // contact shade plane
];

function boxSurfaceDistance(boxes, p) {
  let best = Infinity;
  for (const b of boxes) {
    const dx = Math.max(b.min[0] - p[0], 0, p[0] - b.max[0]);
    const dy = Math.max(b.min[1] - p[1], 0, p[1] - b.max[1]);
    const dz = Math.max(b.min[2] - p[2], 0, p[2] - b.max[2]);
    const outside = Math.hypot(dx, dy, dz);
    const d = outside > 0 ? outside : Math.min(p[0] - b.min[0], b.max[0] - p[0], p[1] - b.min[1], b.max[1] - p[1], p[2] - b.min[2], b.max[2] - p[2]);
    best = Math.min(best, d);
  }
  return best;
}

test('the toolbox contact lands on the lid, not the bounds corner in the air', () => {
  const picked = surfaceContactFromBoxes(TOOLBOX_BOXES);
  assert.ok(picked, 'a surface contact should be found');
  const { contact, hold } = picked;
  // on the parts lid top (y 0.253), within its footprint — not up at
  // handle height (0.29+) and not in front of the front face (z 0.16)
  assert.ok(Math.abs(contact[1] - 0.253) <= 0.02, `contact y ${contact[1].toFixed(3)} should be the lid top`);
  assert.ok(contact[2] <= 0.1023 && contact[2] >= -0.0825, `contact z ${contact[2].toFixed(3)} should be over the lid`);
  assert.ok(boxSurfaceDistance(TOOLBOX_BOXES, contact) <= 0.02, `contact floats ${boxSurfaceDistance(TOOLBOX_BOXES, contact).toFixed(3)} off the piece`);
  assert.ok(boxSurfaceDistance(TOOLBOX_BOXES, hold) <= 0.02, `hold floats ${boxSurfaceDistance(TOOLBOX_BOXES, hold).toFixed(3)} off the piece`);
  // the old bounds-corner pick, for contrast: it floated off the piece
  const bounds = { min: [-0.1925, 0.002, -0.1925], max: [0.1925, 0.308, 0.1925] };
  const old = contactFromBounds(bounds);
  assert.ok(boxSurfaceDistance(TOOLBOX_BOXES, old.contact) > 0.05, 'the old corner pick really was in the air');
});

test('benchWorkFor picks the toolbox creation with the hammer at 70%', () => {
  const world = {
    now: { location: 'workbench', activity: 'building a wooden toolbox' },
    projects: [
      { name: 'birdhouse', builds: 'birdhouse', progress: 100, doneAt: 'x' },
      { name: 'Trail Lamppost', builds: 'lamppost', progress: 4 },
    ],
    inventions: [{ name: 'Small wooden toolbox', kind: 'toolbox', progress: 70 }],
  };
  const chosen = benchWorkFor(world);
  assert.equal(chosen.source, 'creation');
  assert.equal(chosen.tool, 'hammer');
});

// one bench session through the creature's frame math (lean settling,
// contact conversion, workGrip, bench clamp, arm lerp at jittered
// rates), measuring the rendered business point against the piece's
// box surfaces and the tip's travel over rolling 3s windows
function simulateCreation({ tool, seconds = 300, dtMax = 0.248, strikeAt = 0.75 }) {
  const picked = surfaceContactFromBoxes(TOOLBOX_BOXES);
  const contact = benchLocalToWorld(picked.contact);
  const hold = benchLocalToWorld(picked.hold);
  const strokeDir = benchDirToWorld(picked.strokeDir);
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
  let tipWindowMin = Infinity;
  const tipHist = [];
  const tipOff = rotateZToDir(TOOL_TIP_LOCAL[tool]);
  while (t < seconds) {
    const dt = 0.008 + rand() * (dtMax - 0.008);
    t += dt;
    frames += 1;
    lean += (0.2 - lean) * (1 - Math.exp(-dt * 8));
    const c = contactToHips(contact, seat.pos, seat.face, lean);
    const h = contactToHips(hold, seat.pos, seat.face, lean);
    const tip = contactToHips([contact[0] + strokeDir[0], contact[1] + strokeDir[1], contact[2] + strokeDir[2]], seat.pos, seat.face, lean);
    const d = [tip[0] - c[0], tip[1] - c[1], tip[2] - c[2]];
    const l = Math.hypot(...d) || 1;
    const g = workGrip(c, h, tool, t, d.map((x) => x / l));
    const wT = raiseAboveBench(g.wrist, seat.pos, seat.face, lean, BENCH_Y, 0.035);
    const hT = raiseAboveBench(g.hold, seat.pos, seat.face, lean, BENCH_Y, 0.055);
    const k = frames === 1 ? 1 : Math.min(1, dt * 30);
    wrist = wrist.map((v, j) => v + (wT[j] - v) * k);
    holdS = holdS.map((v, j) => v + (hT[j] - v) * k);
    const wW = hipsToWorld(wrist, seat.pos, seat.face, lean);
    const hW = hipsToWorld(holdS, seat.pos, seat.face, lean);
    assert.ok(wW[1] >= BENCH_Y + 0.03, `${tool}: working wrist below benchtop at t=${t.toFixed(1)}`);
    assert.ok(hW[1] >= BENCH_Y + 0.045, `${tool}: holding hand below benchtop at t=${t.toFixed(1)}`);
    if (t > 5) {
      const holdDist = Math.hypot(hW[0] - hold[0], hW[1] - hold[1], hW[2] - hold[2]);
      assert.ok(holdDist <= 0.08, `${tool}: holding hand off the piece by ${holdDist.toFixed(3)} at t=${t.toFixed(1)}`);
    }
    let off = tipOff;
    if (tool === 'hammer') {
      const a = -g.cycle.lift * 0.45;
      const tl = TOOL_TIP_LOCAL.hammer;
      off = rotateZToDir([tl[0], tl[1] * Math.cos(a) - tl[2] * Math.sin(a), tl[1] * Math.sin(a) + tl[2] * Math.cos(a)]);
    }
    const tipW = hipsToWorld(wrist.map((v, j) => v + off[j]), seat.pos, seat.face, lean);
    tipHist.push([t, tipW]);
    while (tipHist.length && tipHist[0][0] < t - 3) tipHist.shift();
    if (t >= 3 && tipHist.length > 5) {
      // full 3s window only: partial windows at sim start measure the
      // ramp-up, not the cycle
      const lo = [Infinity, Infinity, Infinity];
      const hi = [-Infinity, -Infinity, -Infinity];
      for (const [, p] of tipHist) for (let j = 0; j < 3; j += 1) { lo[j] = Math.min(lo[j], p[j]); hi[j] = Math.max(hi[j], p[j]); }
      tipWindowMin = Math.min(tipWindowMin, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]));
    }
    const striking = tool === 'brush' || tool === 'driver' ? g.cycle.env > 0.9 : g.cycle.strike > strikeAt;
    if (striking) {
      strikeFrames += 1;
      worstStrike = Math.max(worstStrike, boxSurfaceDistance(TOOLBOX_BOXES, benchWorldToLocal(tipW)));
    }
  }
  return { strikeFrames, worstStrike, tipWindowMin };
}

for (const tool of ['hammer', 'saw', 'brush']) {
  test(`live path: toolbox with the ${tool} — tip lands on the lid, cycle reads`, () => {
    // the hammer's strike instant is brief; sample it at frame rates
    // that can see it (the saw's broader bite is sampled at low fps)
    const r = tool === 'hammer'
      ? simulateCreation({ tool, dtMax: 0.02, strikeAt: 0.9 })
      : simulateCreation({ tool });
    assert.ok(r.strikeFrames > 50, `too few strike frames sampled (${r.strikeFrames})`);
    assert.ok(r.worstStrike <= 0.02, `${tool} tip leaves the lid at strike by ${r.worstStrike.toFixed(3)}`);
    assert.ok(r.tipWindowMin >= 0.05, `${tool} tip barely moves in some 3s window (${r.tipWindowMin.toFixed(3)})`);
    assert.ok(workCycle(1, tool), 'cycle exists');
  });
}
