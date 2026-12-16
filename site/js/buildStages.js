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

// distance from the grip (hand) to the tool's business end, at render scale
// (tool geometry below is scaled 1.45 in creature.js)
export const TOOL_TIP = { hammer: 0.37, saw: 0.44, brush: 0.28, driver: 0.35 };

// the direction the tool points in hips space: forward and down onto the work
const WORK_DIR = (() => {
  const v = [0.08, -0.42, 0.905];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();

const BURST = 5.3; // seconds per burst of work plus its pause
const ACTIVE_END = 3.5;

export function workCycle(t, tool) {
  const phase = ((t % BURST) + BURST) % BURST;
  const env = phase >= ACTIVE_END ? 0 : clamp01(Math.min(phase * 2.5, (ACTIVE_END - phase) * 2.5));
  const out = { active: env > 0.05, env, lift: 0, stroke: 0, sweep: 0, twist: 0, strike: 0 };
  if (tool === 'hammer') {
    const p = (t * 1.15) % 1; // one tap every ~0.87s, landing at p = 0
    out.lift = Math.pow(Math.sin(p * Math.PI), 1.4) * env + 0.45 * (1 - env);
    out.strike = env * Math.max(0, 1 - Math.min(p, 1 - p) * 9);
  } else if (tool === 'saw') {
    out.stroke = Math.sin(t * 4.6) * 0.09 * env;
  } else if (tool === 'brush') {
    out.sweep = Math.sin(t * 2.6) * 0.1 * env;
  } else {
    out.twist = (Math.sin(t * 6.5) * 0.55 + Math.sin(t * 13) * 0.08) * env;
  }
  return out;
}

// Where the hands go, in hips space, so the tool's tip lands on the contact
// point and neither hand ever sinks below the benchtop (benchY, same space).
export function workGrip(contact, tool, t, benchY = -Infinity) {
  const dir = WORK_DIR;
  const tip = TOOL_TIP[tool] ?? 0.3;
  const cycle = workCycle(t, tool);
  const wrist = [
    contact[0] - dir[0] * tip,
    contact[1] - dir[1] * tip,
    contact[2] - dir[2] * tip,
  ];
  if (tool === 'hammer') {
    wrist[1] += cycle.lift * 0.16;
    wrist[0] -= dir[0] * cycle.lift * 0.05;
    wrist[2] -= dir[2] * cycle.lift * 0.05;
  } else if (tool === 'saw') {
    wrist[0] += dir[0] * cycle.stroke;
    wrist[1] += dir[1] * cycle.stroke + (1 - cycle.env) * 0.05;
    wrist[2] += dir[2] * cycle.stroke;
  } else if (tool === 'brush') {
    // sweep across the contact, along the bench rather than into it
    const right = [-dir[2], 0, dir[0]];
    const rl = Math.hypot(...right);
    wrist[0] += (right[0] / rl) * cycle.sweep;
    wrist[2] += (right[2] / rl) * cycle.sweep;
    wrist[1] += (1 - cycle.env) * 0.04;
  } else {
    wrist[1] += Math.sin(t * 11) * 0.006 * cycle.env + (1 - cycle.env) * 0.04;
  }
  wrist[1] = Math.max(wrist[1], benchY + 0.04);
  const hold = [
    contact[0] - 0.17,
    Math.max(contact[1] + 0.015, benchY + 0.015),
    contact[2] - 0.04,
  ];
  const tipPoint = [wrist[0] + dir[0] * tip, wrist[1] + dir[1] * tip, wrist[2] + dir[2] * tip];
  return { wrist, hold, dir, tip, tipPoint, cycle };
}

// ------------------------------------------------------------ the bench itself
// Where the bench work happens, and which piece of work is on it. Pure
// selection logic shared by the renderer and the tests, so "building
// birdhouse" puts the birdhouse on the bench, not whatever is furthest along.

// bench top, just in front of his seat
export const BENCH_POS = [-2.7, 1.21, -6.05];
export const BENCH_Y = BENCH_POS[1];

// where the tool lands on a bench copy of a project: front-top of the piece,
// facing him and the bench camera
export function contactForProject() {
  return [BENCH_POS[0] + 0.05, BENCH_POS[1] + 0.24, BENCH_POS[2] + 0.15];
}

// where the tool lands on a creation being fitted together on the bench
export function contactForCreation(top) {
  return [BENCH_POS[0] + 0.06, BENCH_POS[1] + Math.max(top ?? 0, 0.12) * 0.8, BENCH_POS[2] + 0.16];
}

// The piece of work on his bench: the project his activity names, else the
// creation he is fitting together, else the project furthest along. Null
// when there is nothing to work on.
export function benchWorkFor(world) {
  const activity = (world?.now?.activity ?? '').toLowerCase();
  const projects = (world?.projects ?? []).filter((p) => !p.doneAt);
  const named = projects.find((p) => {
    const key = String(p.builds ?? p.name ?? '').toLowerCase();
    return key && activity.includes(key);
  });
  if (named) return { source: 'project', item: named, tool: toolForProgress(named.progress, 'project'), contact: contactForProject() };
  const creation = (world?.inventions ?? []).find((i) => i.progress < 100);
  if (creation) return { source: 'creation', item: creation, tool: toolForProgress(creation.progress, creation.kind ?? 'creation'), contact: null };
  const project = [...projects].sort((a, b) => (b.progress ?? 0) - (a.progress ?? 0))[0];
  if (project) return { source: 'project', item: project, tool: toolForProgress(project.progress, 'project'), contact: contactForProject() };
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
