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
  if (kind === 'invention') return p < 55 ? 'driver' : 'brush';
  if (p < 40) return 'hammer';
  if (p < 78) return 'saw';
  return 'brush';
}
