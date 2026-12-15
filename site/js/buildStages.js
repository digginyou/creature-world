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
export const TOOL_TIP = { hammer: 0.33, saw: 0.39, brush: 0.25, driver: 0.31 };

// the direction the tool points in hips space: forward and down onto the work
const WORK_DIR = (() => {
  const v = [0.08, -0.42, 0.905];
  const l = Math.hypot(...v);
  return v.map((x) => x / l);
})();

const BURST = 7.3; // seconds per burst of work plus its pause
const ACTIVE_END = 5.6;

export function workCycle(t, tool) {
  const phase = ((t % BURST) + BURST) % BURST;
  const env = phase >= ACTIVE_END ? 0 : clamp01(Math.min(phase * 2.5, (ACTIVE_END - phase) * 2.5));
  const out = { active: env > 0.05, env, lift: 0, stroke: 0, sweep: 0, twist: 0, strike: 0 };
  if (tool === 'hammer') {
    const p = (t * 1.15) % 1; // one tap every ~0.87s, landing at p = 0
    out.lift = Math.pow(Math.sin(p * Math.PI), 1.4) * env + 0.45 * (1 - env);
    out.strike = env * Math.max(0, 1 - Math.min(p, 1 - p) * 9);
  } else if (tool === 'saw') {
    out.stroke = Math.sin(t * 4.6) * 0.055 * env;
  } else if (tool === 'brush') {
    out.sweep = Math.sin(t * 2.6) * 0.065 * env;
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
    wrist[1] += cycle.lift * 0.1;
    wrist[0] -= dir[0] * cycle.lift * 0.03;
    wrist[2] -= dir[2] * cycle.lift * 0.03;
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
