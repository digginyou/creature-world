// How a build grows: which components exist at a given progress, and which
// tool the work calls for. Pure logic shared by the renderers and the tests,
// so a half-built signpost and a half-built birdhouse grow the same way the
// brain says they do.

export const clamp01 = (f) => Math.min(1, Math.max(0, Number(f) || 0));

// Reveal the first N of `count` components built in order (post before roof).
export function stageReveal(fraction, count) {
  if (count <= 0) return 0;
  return Math.min(count, Math.max(1, Math.ceil(clamp01(fraction) * count)));
}

// Signpost stages: 0 post lying down, 1 post up, 2 first arm, 3 second arm,
// 4 third arm mounted but askew, 5 finished.
export function signpostStage(f) {
  const x = clamp01(f);
  if (x < 0.15) return 0;
  if (x < 0.35) return 1;
  if (x < 0.55) return 2;
  if (x < 0.75) return 3;
  if (x < 0.92) return 4;
  return 5;
}

// Birdhouse stages: 0 post lying down, 1 post + floor, 2 back + one side,
// 3 front wall with the door hole, 4 one roof panel, 5 second panel askew,
// 6 finished (finial, tenant).
export function birdhouseStage(f) {
  const x = clamp01(f);
  if (x < 0.12) return 0;
  if (x < 0.28) return 1;
  if (x < 0.45) return 2;
  if (x < 0.62) return 3;
  if (x < 0.78) return 4;
  if (x < 0.92) return 5;
  return 6;
}

// The tool the stage of work calls for: hammer the frame, saw the boards,
// brush the finish. Inventions are clockwork: driver, then a soft brush.
export function toolForProgress(progress, kind = 'project') {
  const p = Math.min(100, Math.max(0, Number(progress) || 0));
  // creations are carpentry and craft: saw to cut, hammer to join, brush to
  // finish; a clock keeps the driver for its small screws
  if (kind === 'clock') return p < 75 ? 'driver' : 'brush';
  if (kind !== 'project') return p < 40 ? 'saw' : p < 78 ? 'hammer' : 'brush';
  if (p < 40) return 'hammer';
  if (p < 78) return 'saw';
  return 'brush';
}

// ------------------------------------------------------------ the work cycle
// How the tool moves while he works: bursts of work with short inspecting
// pauses, so the bench scene reads as labour, not a metronome. Pure math on
// plain arrays, shared by the creature, the bench effects and the tests.

// The tool's business point in tool-local space at render scale (the tool
// geometry in creature.js is scaled 1.45): the hammer's face, the saw's
// teeth mid-blade, the brush's bristle tip, the driver's point. The grip
// math places THIS point on the workpiece, not an abstract tip length —
// the saw's teeth sit below its axis, and aiming by length alone left them
// sawing air in front of the bench edge.
export const TOOL_TIP_LOCAL = {
  hammer: [0, 0.007, 0.384],
  saw: [0, -0.1015, 0.2538],
  brush: [0, 0, 0.268],
  driver: [0, 0, 0.348],
  chisel: [0, 0, 0.34],
};
// kept for older callers: the business point's distance along the tool axis
export const TOOL_TIP = { hammer: 0.384, saw: 0.274, brush: 0.268, driver: 0.348, chisel: 0.34 };

// the direction the tool points in hips space: forward and down onto the work
const WORK_DIR = (() => {
  const v = [0.08, -0.42, 0.905];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();

// the shortest-arc rotation taking +z onto WORK_DIR, as axis + angle; the
// creature builds its tool quaternion from this so renderer and tests share
// one orientation
export function workToolOrientation() {
  const axis = [-WORK_DIR[1], WORK_DIR[0], 0];
  const l = Math.hypot(...axis);
  return { axis: axis.map((x) => x / l), angle: Math.acos(Math.min(1, Math.max(-1, WORK_DIR[2]))) };
}

export function rotateZToDir(v) {
  const { axis: a, angle } = workToolOrientation();
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dot = a[0] * v[0] + a[1] * v[1] + a[2] * v[2];
  const cr = [a[1] * v[2] - a[2] * v[1], a[2] * v[0] - a[0] * v[2], a[0] * v[1] - a[1] * v[0]];
  return v.map((x, i) => x * cos + cr[i] * sin + a[i] * dot * (1 - cos));
}

const BURST = 4.6; // seconds per burst of work plus its pause
const ACTIVE_END = 3.4;

export function workCycle(t, tool) {
  const phase = ((t % BURST) + BURST) % BURST;
  const env = phase >= ACTIVE_END ? 0 : clamp01(Math.min(phase * 4, (ACTIVE_END - phase) * 4));
  const out = { active: env > 0.05, env, lift: 0, stroke: 0, sweep: 0, twist: 0, strike: 0 };
  if (tool === 'hammer') {
    const p = (t * 1.25) % 1; // one tap every 0.8s, landing at p = 0
    out.lift = Math.pow(Math.sin(p * Math.PI), 1.3) * env + 0.35 * (1 - env);
    out.strike = env * Math.max(0, 1 - Math.min(p, 1 - p) * 7);
  } else if (tool === 'saw') {
    const th = t * 5.2;
    out.stroke = Math.sin(th) * 0.11 * env;
    // the teeth bite hardest at the ends of the stroke: that is the saw's
    // strike, and the sawdust puff keys off it
    out.strike = env * Math.pow(Math.abs(Math.sin(th)), 6);
  } else if (tool === 'brush') {
    out.sweep = Math.sin(t * 3.1) * 0.12 * env;
    out.strike = env * 0.6;
  } else if (tool === 'chisel') {
    // short pushes along the grain, biting at the end of each push
    const th = t * 4.6;
    out.stroke = Math.sin(th) * 0.045 * env;
    out.strike = env * Math.pow(Math.max(0, Math.sin(th)), 3);
  } else {
    out.twist = (Math.sin(t * 7) * 0.6 + Math.sin(t * 13.7) * 0.1) * env;
    out.strike = env * 0.3;
  }
  return out;
}

// Where the hands go, in hips space: the working wrist sits so the tool's
// business point lands exactly on the contact point, and the holding hand
// rests on the workpiece at the hold point the bench selection supplied.
// Bench clearance is enforced separately, in world space (raiseAboveBench),
// because a hips-space clamp mixes height with depth under the lean.
// strokeDir: the hips-space direction the saw/brush travels — tangent to
// the work surface at the contact (along a wall top, across a roof panel's
// contour), supplied by the bench selection, so the teeth stay on the
// piece through the whole stroke instead of sliding off its edge.
export function workGrip(contact, hold, tool, t, strokeDir = null, strokeAmp = null) {
  const dir = WORK_DIR;
  const cycle = workCycle(t, tool);
  // a narrow work surface (a lamp pole top, a shade rim) cannot take a
  // full ±0.11 saw stroke: the bench selection measures the surface
  // half-width at the contact and the stroke shrinks to fit it, so the
  // teeth stay on the piece instead of stroking air beside it
  if (strokeAmp !== null && strokeAmp !== undefined) {
    const amp = Math.min(0.11, Math.max(0.02, strokeAmp));
    cycle.stroke *= amp / 0.11;
    cycle.sweep *= amp / 0.12;
  }
  const tipOff = rotateZToDir(TOOL_TIP_LOCAL[tool] ?? [0, 0, 0.3]);
  const wrist = [
    contact[0] - tipOff[0],
    contact[1] - tipOff[1],
    contact[2] - tipOff[2],
  ];
  const sd = strokeDir ?? (() => { const f = [dir[0], 0, dir[2]]; const l = Math.hypot(...f); return f.map((x) => x / l); })();
  if (tool === 'hammer') {
    wrist[1] += cycle.lift * 0.2;
    wrist[0] -= dir[0] * cycle.lift * 0.1;
    wrist[2] -= dir[2] * cycle.lift * 0.1;
  } else if (tool === 'saw') {
    wrist[0] += sd[0] * cycle.stroke;
    wrist[1] += sd[1] * cycle.stroke + (1 - cycle.env) * 0.05;
    wrist[2] += sd[2] * cycle.stroke;
  } else if (tool === 'brush') {
    wrist[0] += sd[0] * cycle.sweep;
    wrist[1] += sd[1] * cycle.sweep + (1 - cycle.env) * 0.04;
    wrist[2] += sd[2] * cycle.sweep;
  } else if (tool === 'chisel') {
    wrist[0] += sd[0] * cycle.stroke;
    wrist[1] += sd[1] * cycle.stroke + (1 - cycle.env) * 0.05;
    wrist[2] += sd[2] * cycle.stroke;
  } else {
    wrist[1] += Math.sin(t * 11) * 0.006 * cycle.env + (1 - cycle.env) * 0.04;
  }
  const tipPoint = [wrist[0] + tipOff[0], wrist[1] + tipOff[1], wrist[2] + tipOff[2]];
  return { wrist, hold: [...hold], dir, tipPoint, cycle };
}

// ------------------------------------------------------------ the bench itself
// Where the bench work happens, and which piece of work is on it. Pure
// selection logic shared by the renderer and the tests, so "building
// birdhouse" puts the birdhouse on the bench, not whatever is furthest along.

// bench top, just in front of his seat, set back so the workpiece clears
// the bench's front edge (z = -5.825) with room to spare
export const BENCH_POS = [-2.72, 1.21, -6.36];
export const BENCH_Y = BENCH_POS[1];
export const BENCH_RY = 0.62; // the workpiece holder's yaw, front toward him

// ------------------------------------------------- the reno sawhorse
// The renovation's work stand: a sawhorse in the bedroom front
// (renovation.js props) with a timber across it. While the reno
// runs, hands-on work at home happens here, with the same
// contact/hold/stroke contract as the bench — the tool lands on
// the timber, the other hand holds it. Pure spec, shared by the
// renderer and the tests.
export const RENO_STAND = {
  pos: [-6.9, 0.815, -0.7], // timber centre, resting on the horse
  size: [0.95, 0.09, 0.15], // the timber across the horse
  topY: 0.86, // the timber's top face, where the tool lands
  contact: [-6.6, 0.86, -0.7],
  hold: [-7.15, 0.86, -0.7],
  strokeDir: [1, 0, 0], // along the grain
};

// the tool the reno work calls for: his words first, the stage as
// the fallback (frame it, fix it, finish it)
export function toolForReno(activity, stage = 1) {
  const a = (activity ?? '').toLowerCase();
  if (/chisel|chisell|plane|planing|carve|whittle/.test(a)) return 'chisel';
  if (/saw|cut/.test(a)) return 'saw';
  if (/paint|brush|varnish|stain/.test(a)) return 'brush';
  if (/screw|drill|driver/.test(a)) return 'driver';
  if (/hammer|nail|knock|frame|framing|stud/.test(a)) return 'hammer';
  if (stage <= 2) return 'saw';
  if (stage <= 4) return 'hammer';
  if (stage === 5) return 'driver';
  if (stage === 6) return 'hammer';
  return 'brush';
}

// ------------------------------------------------- bench workpiece specs
// Bench-scale pieces he actually works on: the house part of the birdhouse
// assembled on the bench (its post waits at the site), a signpost section
// in a base block. Each spec lists renderable parts plus the contact point
// (where the tool lands) and hold point (where his other hand rests), both
// ON the geometry by construction — the renderer draws exactly these
// parts, so the tool can never aim at a point the mesh does not occupy.

const rotZ = (p, a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c - p[1] * s, p[0] * s + p[1] * c, p[2]];
};
const rotY = (p, a) => {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
};
const add3 = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

function partBounds(parts) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const p of parts) {
    const half = p.shape === 'box'
      ? [p.size[0] / 2, p.size[1] / 2, p.size[2] / 2]
      : p.shape === 'cyl'
        ? [p.size[0], p.size[1] / 2, p.size[0]]
        : [p.size[0], p.size[0], p.size[0]];
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
      let corner = [sx * half[0], sy * half[1], sz * half[2]];
      if (p.rot) {
        if (p.rot[2]) corner = rotZ(corner, p.rot[2]);
        if (p.rot[1]) corner = rotY(corner, p.rot[1]);
        if (p.rot[0]) {
          const c = Math.cos(p.rot[0]);
          const s = Math.sin(p.rot[0]);
          corner = [corner[0], corner[1] * c - corner[2] * s, corner[1] * s + corner[2] * c];
        }
      }
      const w = add3(corner, p.pos);
      for (let i = 0; i < 3; i += 1) {
        min[i] = Math.min(min[i], w[i]);
        max[i] = Math.max(max[i], w[i]);
      }
    }
  }
  return { min, max };
}

export function benchBirdhouseSpec(fraction) {
  const stage = birdhouseStage(fraction);
  const parts = [];
  const box = (name, size, pos, mat, rot) => parts.push({ shape: 'box', name, size, pos, mat, rot });
  const cyl = (name, r, h, pos, mat, rot) => parts.push({ shape: 'cyl', name, size: [r, h], pos, mat, rot });
  let contact;
  let hold;
  let strokeDir = [1, 0, 0];
  if (stage === 0) {
    // panels still stacked, waiting to become a house
    for (let i = 0; i < 3; i += 1) box('panel', [0.44, 0.025, 0.38], [0, 0.013 + i * 0.027, 0], 'wall', [0, i * 0.1, 0]);
    contact = [0.05, 0.081, 0.05];
    hold = [-0.09, 0.081, 0.02];
  } else {
    box('floor', [0.44, 0.03, 0.38], [0, 0.015, 0], 'roof');
    for (const [x, z] of [[-0.2, -0.17], [0.2, -0.17], [-0.2, 0.17], [0.2, 0.17]]) cyl('post', 0.016, 0.3, [x, 0.18, z], 'roof');
    contact = [0.1, 0.03, 0.08];
    hold = [-0.1, 0.03, 0.06];
    if (stage >= 2) {
      box('wall', [0.44, 0.3, 0.025], [0, 0.18, -0.1775], 'wall'); // back
      box('wall', [0.025, 0.3, 0.38], [-0.2075, 0.18, 0], 'wall'); // left
      contact = [-0.2075, 0.33, 0.04];
      hold = [-0.2075, 0.33, -0.1];
      strokeDir = [0, 0, 1]; // along the left wall's top edge
    }
    if (stage >= 3) {
      box('wall', [0.025, 0.3, 0.38], [0.2075, 0.18, 0], 'wall'); // right
      box('wall', [0.44, 0.3, 0.025], [0, 0.18, 0.1775], 'wall'); // front
      cyl('door', 0.055, 0.012, [0, 0.2, 0.192], 'dark', [Math.PI / 2, 0, 0]);
      parts.push({ shape: 'torus', name: 'ring', size: [0.06, 0.008], pos: [0, 0.2, 0.196], mat: 'brass' });
      contact = [0.09, 0.33, 0.1775];
      hold = [-0.09, 0.33, 0.1775];
    }
    if (stage >= 4) {
      cyl('perch', 0.008, 0.1, [0, 0.1, 0.23], 'wood', [Math.PI / 2, 0, 0]);
      const panel = { center: [-0.179, 0.39, 0], rot: 0.55 };
      box('roof', [0.42, 0.025, 0.46], panel.center, 'roof', [0, 0, panel.rot]);
      contact = add3(panel.center, rotZ([0.02, 0.0125, 0.04], panel.rot)); // z kept back so the full saw stroke stays on the panel
      hold = add3(panel.center, rotZ([-0.14, 0.0125, 0.1], panel.rot));
      strokeDir = [0, 0, 1]; // across the panel's contour, front to back
    }
    if (stage >= 5) {
      const panel = { center: [0.179, 0.39, 0], rot: stage >= 6 ? -0.55 : -0.42 };
      box('roof', [0.42, 0.025, 0.46], panel.center, 'roof', [0, 0, panel.rot]);
      contact = add3(panel.center, rotZ([-0.02, 0.0125, 0.04], panel.rot));
      hold = add3([-0.179, 0.39, 0], rotZ([-0.02, 0.0125, 0.08], 0.55));
    }
    if (stage >= 6) parts.push({ shape: 'ball', name: 'finial', size: [0.03], pos: [0, 0.515, 0], mat: 'brass' });
    // the next panel, leaning or stacked beside the house until its turn
    if (stage === 2) box('next-panel', [0.44, 0.3, 0.025], [0.31, 0.22, 0.1], 'wall', [0.35, 0.3, 0]);
    if (stage === 3) for (let i = 0; i < 2; i += 1) box('next-panel', [0.42, 0.025, 0.46], [0.34, 0.013 + i * 0.027, 0.05], 'roof', [0, i * 0.12, 0]);
    if (stage === 4) box('next-panel', [0.42, 0.025, 0.46], [0.34, 0.2, 0.02], 'roof', [0.3, 0.2, -0.35]);
  }
  return { kind: 'birdhouse', stage, parts, contact, hold, strokeDir, bounds: partBounds(parts) };
}

export function benchSignpostSpec(fraction) {
  const stage = signpostStage(fraction);
  const parts = [];
  const box = (name, size, pos, mat, rot) => parts.push({ shape: 'box', name, size, pos, mat, rot });
  const cyl = (name, r, h, pos, mat, rot) => parts.push({ shape: 'cyl', name, size: [r, h], pos, mat, rot });
  let contact;
  let hold;
  let strokeDir = [1, 0, 0];
  if (stage === 0) {
    cyl('post', 0.035, 0.6, [0, 0.035, 0], 'wood', [0, 0, Math.PI / 2]);
    for (let i = 0; i < 3; i += 1) box('arm', [0.52, 0.02, 0.11], [0.05, 0.012 + i * 0.024, 0.24], 'armwood', [0, i * 0.08, 0]);
    contact = [0.08, 0.07, 0];
    hold = [-0.05, 0.06, 0.24];
  } else {
    box('base', [0.18, 0.05, 0.18], [0, 0.025, 0], 'dark');
    cyl('post', 0.032, 0.58, [0, 0.34, 0], 'wood');
    contact = [0.01, 0.63, 0.01];
    hold = [-0.032, 0.34, 0.005];
    const arms = [
      { dir: 1, ry: 0.4, y: 0.52 },
      { dir: -1, ry: -0.2, y: 0.4 },
      { dir: 1, ry: 0.7, y: 0.28 },
    ];
    arms.forEach((arm, i) => {
      if (stage < 2 + i) return;
      const center = add3([0, arm.y, 0], rotY([arm.dir * 0.2, 0, 0], arm.ry));
      box('arm', [0.52, 0.11, 0.02], center, 'armwood', [0, arm.ry, stage === 4 && i === 2 ? 0.14 : 0]);
      contact = add3(center, rotY([arm.dir * 0.1, 0.055, 0], arm.ry)); // inset so the stroke stays on the arm
      hold = [-0.032, 0.34, 0.005];
      strokeDir = rotY([arm.dir, 0, 0], arm.ry); // along the arm
    });
    if (stage >= 5) {
      const center = add3([0, 0.52, 0], rotY([0.2, 0, 0], 0.4));
      contact = add3(center, rotY([0.08, 0.055, 0.005], 0.4));
    }
  }
  return { kind: 'signpost', stage, parts, contact, hold, strokeDir, bounds: partBounds(parts) };
}

export function benchProjectSpec(kind, fraction) {
  if (kind === 'birdhouse') return benchBirdhouseSpec(fraction);
  if (kind === 'signpost') return benchSignpostSpec(fraction);
  return null;
}

// holder-local -> world for a bench spec point (holder sits at BENCH_POS,
// yawed BENCH_RY so the piece's front faces him)
export function benchLocalToWorld(p) {
  const r = rotY(p, BENCH_RY);
  return [BENCH_POS[0] + r[0], BENCH_POS[1] + r[1], BENCH_POS[2] + r[2]];
}
export function benchWorldToLocal(p) {
  return rotY([p[0] - BENCH_POS[0], p[1] - BENCH_POS[1], p[2] - BENCH_POS[2]], -BENCH_RY);
}
export function benchDirToWorld(d) {
  return rotY(d, BENCH_RY);
}

// distance from a holder-local point to the nearest spec part surface
export function surfaceDistance(spec, p) {
  let best = Infinity;
  for (const part of spec.parts) {
    let q = [p[0] - part.pos[0], p[1] - part.pos[1], p[2] - part.pos[2]];
    if (part.rot) {
      if (part.rot[0]) {
        const c = Math.cos(-part.rot[0]);
        const s = Math.sin(-part.rot[0]);
        q = [q[0], q[1] * c - q[2] * s, q[1] * s + q[2] * c];
      }
      if (part.rot[1]) q = rotY(q, -part.rot[1]);
      if (part.rot[2]) q = rotZ(q, -part.rot[2]);
    }
    let d;
    if (part.shape === 'box') {
      const h = [part.size[0] / 2, part.size[1] / 2, part.size[2] / 2];
      const dx = Math.abs(q[0]) - h[0];
      const dy = Math.abs(q[1]) - h[1];
      const dz = Math.abs(q[2]) - h[2];
      const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0));
      // outside: euclidean gap; inside: depth to the nearest face
      d = outside > 0 ? outside : Math.min(h[0] - Math.abs(q[0]), h[1] - Math.abs(q[1]), h[2] - Math.abs(q[2]));
    } else if (part.shape === 'cyl') {
      const r = part.size[0];
      const hh = part.size[1] / 2;
      const radial = Math.hypot(q[0], q[2]) - r;
      const axial = Math.abs(q[1]) - hh;
      d = Math.hypot(Math.max(radial, 0), Math.max(axial, 0));
      if (radial < 0 && axial < 0) d = Math.min(-radial, -axial);
    } else if (part.shape === 'ball') {
      d = Math.abs(Math.hypot(...q) - part.size[0]);
    } else {
      continue; // torus ring: decoration, not a work surface
    }
    best = Math.min(best, d);
  }
  return best;
}

// contact + hold from the piece's own surface boxes (creations and
// generic projects): sample a grid over the piece, take the top face
// under each sample, and work on the highest broad top surface — the
// lid, not the handle arch above it, and never the front-top corner of
// the union bounds, which is air whenever the piece has a handle, an
// arch, or a shade plane widening its bounds (bench round 4: the
// toolbox contact floated 0.11 in front-above the lid, so the hammer
// struck air and the holding hand hovered). boxes: holder-local
// {min, max} per workpiece mesh, shade/fitting already excluded by the
// caller. Returns null when no sample lands on a surface.
export function surfaceContactFromBoxes(boxes) {
  const solid = (boxes ?? []).filter((b) => b.max[1] - b.min[1] > 0.004);
  if (!solid.length) return null;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const b of solid) for (let i = 0; i < 3; i += 1) {
    min[i] = Math.min(min[i], b.min[i]);
    max[i] = Math.max(max[i], b.max[i]);
  }
  const cx = (min[0] + max[0]) / 2;
  // keep the contact far enough from the side edges that a full saw
  // stroke (±0.11 along x) never leaves the piece
  const lo = min[0] + 0.13;
  const hi = max[0] - 0.13;
  const xs = [];
  if (hi >= lo) for (let i = 0; i < 7; i += 1) xs.push(lo + ((hi - lo) * i) / 6);
  else xs.push(cx);
  const zs = [];
  for (let i = 0; i < 7; i += 1) zs.push(max[2] - 0.02 - ((max[2] - min[2] - 0.06) * i) / 6);
  const hits = [];
  for (const x of xs) for (const z of zs) {
    let top = null;
    for (const b of solid) {
      if (x < b.min[0] || x > b.max[0] || z < b.min[2] || z > b.max[2]) continue;
      if (!top || b.max[1] > top.max[1]) top = b;
    }
    if (!top) continue;
    const footprint = (top.max[0] - top.min[0]) * (top.max[2] - top.min[2]);
    hits.push({ x, y: top.max[1], z, broad: footprint >= 0.012 });
  }
  if (!hits.length) return null;
  const pool = hits.some((h) => h.broad) ? hits.filter((h) => h.broad) : hits;
  pool.sort((a, b) => (b.y - a.y) || (b.z - a.z) || (Math.abs(a.x - (cx + 0.03)) - Math.abs(b.x - (cx + 0.03))));
  const c = pool[0];
  const contact = [c.x, c.y, c.z];
  // the holding hand rests on the same surface, a hand's width to the left
  const holdPool = hits.filter((h) => Math.abs(h.y - c.y) <= 0.05 && h.x <= c.x - 0.09);
  holdPool.sort((a, b) => (Math.abs(a.x - (c.x - 0.14)) + Math.abs(a.z - c.z)) - (Math.abs(b.x - (c.x - 0.14)) + Math.abs(b.z - c.z)));
  const hold = holdPool.length ? [holdPool[0].x, holdPool[0].y, holdPool[0].z] : [Math.max(min[0] + 0.02, c.x - 0.14), c.y, c.z];
  return { contact, hold, strokeDir: [1, 0, 0] };
}

// contact + hold from real surface hits (bench round 5): the caller
// raycasts straight down over the workpiece and hands over the points
// where rays actually struck top-facing geometry. A bounding box's top
// face is only a surface when the mesh is a box — the lamp's identity
// shade is a cone, so its box top is a ring and the box picker put the
// contact in air above the shade's slope (live 2026-12-17: the saw
// stroked air beside the lamp while every box test passed). Hits are
// on the rendered surface by construction. The contact is the highest
// broad cluster of hits (a lid, a rim, a disc — somewhere a tool can
// work), the hold another hit a hand's width away, and strokeAmp the
// cluster's half-width at the contact so the stroke fits the surface.
export function pickSurfaceContact(hits) {
  const pts = (hits ?? []).filter((h) => h && Number.isFinite(h.x) && Number.isFinite(h.y) && Number.isFinite(h.z));
  if (!pts.length) return null;
  const sorted = [...pts].sort((a, b) => b.y - a.y);
  // highest cluster (hits within 0.03 of its top) with a workable spread
  let cluster = null;
  for (const top of sorted) {
    const band = sorted.filter((h) => top.y - h.y <= 0.03);
    const xs = band.map((h) => h.x);
    const zs = band.map((h) => h.z);
    const spreadX = Math.max(...xs) - Math.min(...xs);
    const spreadZ = Math.max(...zs) - Math.min(...zs);
    if (spreadX >= 0.08 || spreadZ >= 0.08) { cluster = band; break; }
    if (!cluster) cluster = band;
  }
  const cx = cluster.reduce((s, h) => s + h.x, 0) / cluster.length;
  const maxZ = Math.max(...cluster.map((h) => h.z));
  const contactHit = [...cluster].sort((a, b) =>
    (Math.abs(a.x - (cx + 0.02)) + (maxZ - a.z) * 0.5) - (Math.abs(b.x - (cx + 0.02)) + (maxZ - b.z) * 0.5))[0];
  const contact = [contactHit.x, contactHit.y, contactHit.z];
  const minX = Math.min(...cluster.map((h) => h.x));
  const maxX = Math.max(...cluster.map((h) => h.x));
  const halfWidth = Math.min(contact[0] - minX, maxX - contact[0]);
  const strokeAmp = Math.min(0.11, Math.max(0.03, halfWidth * 0.85));
  const holdPool = pts
    .filter((h) => h !== contactHit && h.x <= contact[0] - 0.05)
    .sort((a, b) => (Math.abs(a.x - (contact[0] - 0.14)) + Math.abs(a.z - contact[2]) + Math.abs(a.y - contact[1]) * 0.5)
      - (Math.abs(b.x - (contact[0] - 0.14)) + Math.abs(b.z - contact[2]) + Math.abs(b.y - contact[1]) * 0.5));
  const holdHit = holdPool[0] ?? contactHit;
  return { contact, hold: [holdHit.x, holdHit.y, holdHit.z], strokeDir: [1, 0, 0], strokeAmp };
}

// the part being fitted hovers a breath above its seat: hammering it
// home is the work that reads. When the fitting part has a broad top
// (the lamp's shade disc), the contact is its top, the tool is the
// hammer, and the holding hand rests on the piece below it.
export function pickFittingContact(fittingHits, pieceHits) {
  const f = (fittingHits ?? []).filter((h) => h && Number.isFinite(h.x) && Number.isFinite(h.y) && Number.isFinite(h.z));
  if (!f.length) return null;
  const xs = f.map((h) => h.x);
  const zs = f.map((h) => h.z);
  if (Math.max(...xs) - Math.min(...xs) < 0.08 && Math.max(...zs) - Math.min(...zs) < 0.08) return null;
  const cx = f.reduce((s, h) => s + h.x, 0) / f.length;
  const cz = f.reduce((s, h) => s + h.z, 0) / f.length;
  const top = [...f].sort((a, b) => (Math.hypot(a.x - cx, a.z - cz) - Math.hypot(b.x - cx, b.z - cz)))[0];
  const contact = [top.x, top.y, top.z];
  const holdPool = (pieceHits ?? [])
    .filter((h) => h && Number.isFinite(h.x))
    .sort((a, b) => (Math.abs(a.x - (contact[0] - 0.1)) + Math.abs(a.z - contact[2]) + Math.max(0, contact[1] - a.y) * 0.3)
      - (Math.abs(b.x - (contact[0] - 0.1)) + Math.abs(b.z - contact[2]) + Math.max(0, contact[1] - b.y) * 0.3));
  const holdHit = holdPool[0] ?? top;
  return { contact, hold: [holdHit.x, holdHit.y, holdHit.z], strokeDir: [1, 0, 0], strokeAmp: 0.11, tool: 'hammer' };
}

// holder-local boxes for a creation's shown parts, from the brain's
// part list alone (no renderer): the fallback contact source when the
// rendered build or raycast fails, so a workpiece on the bench always
// yields work instead of silently vanishing (bench round 5)
export function creationPartBoxes(item, scale = 0.55) {
  const parts = item?.parts ?? [];
  const shown = Math.max(1, Math.ceil((parts.length * (item?.progress ?? 0)) / 100));
  const boxes = [];
  parts.slice(0, shown).forEach((part) => {
    const rot = (part.rot ?? [0, 0, 0]).map((d) => (d * Math.PI) / 180);
    const [sx, sy, sz] = part.size.map((n) => n * scale);
    // AABB of the rotated box, per-axis extents
    const ex = Math.abs(Math.cos(rot[1])) * sx + Math.abs(Math.sin(rot[1])) * sz;
    const ez = Math.abs(Math.sin(rot[1])) * sx + Math.abs(Math.cos(rot[1])) * sz;
    const ey = sy * Math.abs(Math.cos(rot[0])) + ez * Math.abs(Math.sin(rot[0]));
    const [px, py, pz] = part.pos.map((n) => n * scale);
    boxes.push({ min: [px - ex / 2, py + 0.01 - ey / 2, pz - ez / 2], max: [px + ex / 2, py + 0.01 + ey / 2, pz + ez / 2] });
  });
  return boxes;
}

// contact + hold from a measured bounds box (fallback when no surface
// sample lands): the tool lands on the front-top edge, the other hand
// rests beside it on the same edge
export function contactFromBounds(bounds) {
  const cx = (bounds.min[0] + bounds.max[0]) / 2;
  // keep the contact far enough from the side edges that a full saw stroke
  // (±0.11 along x) never leaves the piece
  const lo = bounds.min[0] + 0.13;
  const hi = bounds.max[0] - 0.13;
  const contactX = hi >= lo ? Math.min(hi, Math.max(lo, cx + 0.03)) : cx;
  const contact = [contactX, bounds.max[1] - 0.015, bounds.max[2] - 0.03];
  const hold = [
    Math.max(bounds.min[0] + 0.02, cx - 0.12),
    bounds.max[1] - 0.015,
    Math.max(bounds.min[2] + 0.02, bounds.max[2] - 0.08),
  ];
  return { contact, hold, strokeDir: [1, 0, 0] };
}

// The piece of work on his bench: the project his activity names, else the
// creation he is fitting together, else the project furthest along. Null
// when there is nothing to work on. Projects carry their bench spec (or
// null for kinds the renderer measures from bounds).
export function benchWorkFor(world) {
  const activity = (world?.now?.activity ?? '').toLowerCase();
  const projects = (world?.projects ?? []).filter((p) => !p.doneAt);
  const named = projects.find((p) => {
    const key = String(p.builds ?? p.name ?? '').toLowerCase();
    return key && activity.includes(key);
  });
  if (named) return { source: 'project', item: named, tool: toolForProgress(named.progress, 'project'), spec: benchProjectSpec(named.builds, (named.progress ?? 0) / 100) };
  const creation = (world?.inventions ?? []).find((i) => i.progress < 100);
  if (creation) return { source: 'creation', item: creation, tool: toolForProgress(creation.progress, creation.kind ?? 'creation'), spec: null };
  const project = [...projects].sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0))[0];
  if (project) return { source: 'project', item: project, tool: toolForProgress(project.progress, 'project'), spec: benchProjectSpec(project.builds, (project.progress ?? 0) / 100) };
  return null;
}

// ------------------------------------------------- world <-> hips conversion
// His hips sit 0.34 above his root; the root yaws by the seat's face and the
// hips pitch forward by the lean. These convert between world space and the
// hips space workGrip works in, with no renderer involved, so the creature
// and the tests share one transform.
export const HIPS_Y = 0.34;

export function contactToHips(contact, seatPos, face, lean = 0.2) {
  const ox = contact[0] - seatPos[0];
  const oy = contact[1] - (seatPos[1] + HIPS_Y);
  const oz = contact[2] - seatPos[2];
  const cf = Math.cos(face);
  const sf = Math.sin(face);
  const x = ox * cf - oz * sf;
  const z0 = ox * sf + oz * cf;
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  return [x, oy * cl + z0 * sl, -oy * sl + z0 * cl];
}

export function hipsToWorld(local, seatPos, face, lean = 0.2) {
  const cl = Math.cos(lean);
  const sl = Math.sin(lean);
  const y = local[1] * cl - local[2] * sl;
  const z0 = local[1] * sl + local[2] * cl;
  const cf = Math.cos(face);
  const sf = Math.sin(face);
  return [
    seatPos[0] + local[0] * cf + z0 * sf,
    seatPos[1] + HIPS_Y + y,
    seatPos[2] - local[0] * sf + z0 * cf,
  ];
}

// Lift a hips-space hand target so its WORLD height clears the benchtop by
// `clearance` (room for the fingers hanging below the wrist). Done in
// world space because the lean makes hips-space height depth-dependent.
export function raiseAboveBench(point, seatPos, face, lean, benchY, clearance) {
  const w = hipsToWorld(point, seatPos, face, lean);
  if (w[1] >= benchY + clearance) return point;
  w[1] = benchY + clearance;
  return contactToHips(w, seatPos, face, lean);
}
