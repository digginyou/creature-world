// Decides how much of the world a machine should be asked to draw.
// A choice made by hand is remembered; otherwise the hardware is asked directly.

const KEY = 'creature-world-quality';
export const TIERS = ['max', 'optimal', 'low'];

// H10: probing the GPU creates a throwaway WebGL context. The answer
// cannot change during a visit, so probe once and cache it — the menu
// diagnostic used to re-probe (twice, via hardwareCap) every 30 frames
// with the menu closed, janking exactly the weak machines Low exists for.
let cachedGpuName; // undefined = not probed yet
let cachedHardwareCap; // undefined = not computed yet (no-env call only)

export function gpuName() {
  if (cachedGpuName !== undefined) return cachedGpuName;
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    cachedGpuName = String(name || '');
  } catch {
    cachedGpuName = '';
  }
  return cachedGpuName;
}

// Test seam only: lets a test stub `document` and count context probes.
export function resetGpuCacheForTests() {
  cachedGpuName = undefined;
  cachedHardwareCap = undefined;
}

export function classifyGpu(name) {
  const gpu = String(name || '').toLowerCase();
  if (/swiftshader|llvmpipe|software|basic render/.test(gpu)) return 'software';
  if (/intel|hd graphics|uhd graphics|iris|mali-[t4]|adreno [345]|powervr|videocore/.test(gpu)) return 'modest';
  if (/rtx|gtx|geforce|radeon rx|radeon pro|apple m\d|adreno [67]|mali-g[78]/.test(gpu)) return 'strong';
  return 'unknown';
}

const mq = (query) => typeof matchMedia === 'function' && matchMedia(query).matches;

export function hardwareTier(env = {}) {
  const gpu = env.gpu ?? gpuName();
  const coarse = env.coarse ?? mq('(pointer: coarse)');
  const small = env.small ?? mq('(max-width: 820px)');
  const cores = env.cores ?? (typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 2 : 2);
  const memory = env.memory ?? (typeof navigator !== 'undefined' ? navigator.deviceMemory || 4 : 4);
  const kind = classifyGpu(gpu);
  const software = kind === 'software';
  const modest = kind === 'modest';
  const strong = kind === 'strong';

  // Dec 24 dark-canvas report: integrated/software GPUs got the full
  // composer + 38-light scene and drew a dark gradient. They start Low:
  // plain renderer, no bloom/shadows, fewer pixels. Stored choice no longer wins (see hardwareCap).
  if (software || modest) return 'low';
  // a phone or tablet: keep every pixel it draws, but expect to shed some
  if (coarse || small) return 'low';
  if (strong && cores >= 8 && memory >= 8) return 'max';
  if (cores <= 4 || memory <= 4) return 'optimal';
  return 'optimal';
}

export function guessTier(env) { return hardwareTier(env); }

// Integrated/software GPUs cap at Low no matter what was saved earlier:
// a stored 'optimal' from before the dark-canvas fix (or picked once on
// a better day) silently bypassed the modest->Low auto-detect, so the
// fix never reached that machine (Dec 24 'still not working'). An
// explicit ?quality= in the URL still wins for that visit only; picking
// above the cap in the menu is likewise session-only (not remembered).
export function hardwareCap(env = {}) {
  // The no-env answer is a property of the machine, not the moment:
  // cache it so per-frame/diagnostic callers never re-probe. Calls
  // with explicit env overrides (tests) always compute fresh.
  const hasEnv = env && (env.gpu !== undefined || env.coarse !== undefined || env.small !== undefined);
  if (!hasEnv && cachedHardwareCap !== undefined) return cachedHardwareCap;
  const kind = classifyGpu(env.gpu ?? gpuName());
  let cap = null;
  if (kind === 'software' || kind === 'modest') cap = 'low';
  else {
    // Dec 24 phone report: HUD up, canvas pure black in Follow. A real
    // phone GPU/memory budget chokes on ~6.2M tris + 37 point lights +
    // HalfFloat composer where the checker renders fine. Coarse-pointer
    // devices cap at Low too (plain renderer, 8 lights, ratio <=0.75,
    // far 340); Optimal/Max remain a session-only manual pick.
    const coarse = env.coarse ?? mq('(pointer: coarse)');
    const small = env.small ?? mq('(max-width: 820px)');
    if (coarse || small) cap = 'low';
  }
  if (!hasEnv) cachedHardwareCap = cap;
  return cap;
}

export function savedTier() {
  try { return localStorage.getItem(KEY) || ''; } catch { return ''; }
}

export function resolveTier(param, env = {}) {
  const asked = String(param || '').toLowerCase();
  if (asked === 'high') return 'optimal';
  if (TIERS.includes(asked)) return asked;
  if (hardwareCap(env)) return 'low';
  const saved = env.saved ?? savedTier();
  if (TIERS.includes(saved)) return saved;
  return hardwareTier(env);
}

export function rememberTier(tier) {
  if (!TIERS.includes(tier)) return;
  try {
    localStorage.setItem(KEY, tier);
  } catch {
    // private browsing, nothing to remember
  }
}

// The postprocessing chain (HalfFloat target + bloom + grade) is the
// first thing weak GPUs choke on; Low never builds it.
export function useComposer(tier) {
  return tier !== 'low';
}

// One frame-time verdict for the auto-tuner. A frame over half a second
// is not a hidden tab to ignore (the old rule) — on a struggling GPU it
// is the whole problem, so it steps detail down immediately.
export function detailVerdict(medianSeconds) {
  if (medianSeconds > 0.5) return 'severe';
  if (medianSeconds > 0.034) return 'step-down';
  if (medianSeconds < 0.026) return 'settled';
  return 'hold';
}

// Severe frames only count after warmup. On phones the first seconds are
// shader compilation: several >0.5s frames are normal startup, not a
// struggling GPU, and counting them cascaded detail down and popped the
// render notice over the touch joystick (Dec 24 mobile report). A desktop
// that is genuinely drawing a frame every few seconds is still severe
// after warmup, so the dark-canvas rescue still fires there.
export function severeFrameCounts(elapsedSeconds, frameNo) {
  return elapsedSeconds > 6 && frameNo > 20;
}

// Point lights are the scene's hidden weight: ~37 of them, and every
// lit material pays for every visible one. Low (and Optimal once it
// sheds detail) keeps only the nearest lit few on; the count stays
// constant so shaders do not recompile as lights swap.
export function lightBudget(tier, detailStep = 0) {
  if (tier === 'low') return 8;
  if (tier === 'optimal') return detailStep >= 2 ? 8 : 14;
  return Infinity;
}

// lights: [{x,y,z,intensity}]; returns indices to keep visible,
// nearest-and-lit first. Pure, so the culling rule is testable.
export function selectLights(lights, cam, budget) {
  if (!Number.isFinite(budget) || budget >= lights.length) return lights.map((_, i) => i);
  return lights
    .map((l, i) => {
      const d = Math.hypot(l.x - cam.x, l.y - cam.y, l.z - cam.z);
      return { i, score: (0.25 + Math.max(0, l.intensity || 0)) / (1 + d * 0.12) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, budget)
    .map((s) => s.i);
}

// H10: the diagnostic line only matters while the menu is open, and
// even then twice a second is plenty for a screenshot. Pure, so the
// throttle rule is testable without a DOM.
export function diagDue({ menuOpen, now, lastAt = 0, force = false, intervalMs = 500 } = {}) {
  if (!menuOpen) return false;
  return Boolean(force) || now - lastAt >= intervalMs;
}

// ---- H5 load guards -------------------------------------------------
// Pure frame/load resilience helpers live here because this is the one
// browser-free module main already imports, so they stay unit-testable
// in Node (main.js itself touches the DOM at import time).

const isPlainObject = (v) => typeof v === 'object' && v !== null && !Array.isArray(v);

// Shape-check a fetched world.json before it replaces the last good
// state. Core fields main dereferences unguarded (now.location/activity,
// ticks, updatedAt, books, structures) reject the whole payload, so a
// truncated/poisoned save keeps the last good world on screen instead
// of crashing every frame. Optional collections with the wrong type
// are normalised to empty rather than rejecting an otherwise good save.
export function validateWorld(next) {
  if (!isPlainObject(next)) return { ok: false, reason: 'world is not an object' };
  if (!isPlainObject(next.now)) return { ok: false, reason: 'world.now is missing' };
  if (typeof next.now.location !== 'string' || !next.now.location) return { ok: false, reason: 'world.now.location is missing' };
  if (typeof next.now.activity !== 'string' || !next.now.activity) return { ok: false, reason: 'world.now.activity is missing' };
  if (!Number.isFinite(next.ticks) || next.ticks < 0) return { ok: false, reason: 'world.ticks is not a count' };
  if (typeof next.updatedAt !== 'string' || !Number.isFinite(Date.parse(next.updatedAt))) return { ok: false, reason: 'world.updatedAt is not a date' };
  if (!Array.isArray(next.books)) return { ok: false, reason: 'world.books is not a list' };
  if (!Array.isArray(next.structures)) return { ok: false, reason: 'world.structures is not a list' };
  if (next.weather !== undefined && next.weather !== null && !isPlainObject(next.weather)) return { ok: false, reason: 'world.weather is not an object' };
  const list = (v) => (Array.isArray(v) ? v : []);
  const world = {
    ...next,
    now: {
      ...next.now,
      thought: typeof next.now.thought === 'string' ? next.now.thought : '',
      say: typeof next.now.say === 'string' ? next.now.say : '',
    },
    guestbook: list(next.guestbook),
    gifts: list(next.gifts),
    inventions: list(next.inventions),
    finds: list(next.finds),
    plants: list(next.plants),
    projects: list(next.projects),
    quips: list(next.quips),
    journal: list(next.journal),
  };
  if (next.needs !== undefined && !isPlainObject(next.needs)) delete world.needs;
  return { ok: true, world };
}

// A poll that resolves late must never overwrite newer state with
// older: ticks and updatedAt only move forward in a live world.
// Equal values are fine (weather can drift inside one decision).
export function isStateRegression(prev, next) {
  if (!prev || !next) return false;
  const prevAt = Date.parse(prev.updatedAt);
  const nextAt = Date.parse(next.updatedAt);
  if (Number.isFinite(prevAt) && Number.isFinite(nextAt) && nextAt < prevAt) return true;
  if (Number.isFinite(prev.ticks) && Number.isFinite(next.ticks) && next.ticks < prev.ticks) return true;
  return false;
}

// Fetch JSON with a hard timeout: abort the request and reject even
// if the underlying fetch ignores the signal, so a hung world.json
// can never wedge the poll loop (or hold the in-flight guard) forever.
export async function fetchJsonWithTimeout(fetchFn, url, timeoutMs = 10_000) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => {
      try { controller?.abort(); } catch { /* already settled */ }
      reject(new Error(`timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });
  try {
    const res = await Promise.race([
      fetchFn(url, { cache: 'no-store', signal: controller?.signal }),
      timedOut,
    ]);
    if (!res.ok) throw new Error(`${res.status}`);
    return await Promise.race([res.json(), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}
