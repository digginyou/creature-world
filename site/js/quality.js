// Decides how much of the world a machine should be asked to draw.
// A choice made by hand is remembered; otherwise the hardware is asked directly.

const KEY = 'creature-world-quality';
export const TIERS = ['max', 'optimal', 'low'];

export function gpuName() {
  try {
    const gl = document.createElement('canvas').getContext('webgl');
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return String(name || '');
  } catch {
    return '';
  }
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
  const kind = classifyGpu(env.gpu ?? gpuName());
  if (kind === 'software' || kind === 'modest') return 'low';
  // Dec 24 phone report: HUD up, canvas pure black in Follow. A real
  // phone GPU/memory budget chokes on ~6.2M tris + 37 point lights +
  // HalfFloat composer where the checker renders fine. Coarse-pointer
  // devices cap at Low too (plain renderer, 8 lights, ratio <=0.75,
  // far 340); Optimal/Max remain a session-only manual pick.
  const coarse = env.coarse ?? mq('(pointer: coarse)');
  const small = env.small ?? mq('(max-width: 820px)');
  if (coarse || small) return 'low';
  return null;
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
