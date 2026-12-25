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

export function guessTier() {
  const gpu = gpuName().toLowerCase();
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = matchMedia('(max-width: 820px)').matches;
  const cores = navigator.hardwareConcurrency || 2;
  const memory = navigator.deviceMemory || 4;

  const software = /swiftshader|llvmpipe|software|basic render/.test(gpu);
  const modest = /intel|hd graphics|uhd graphics|iris|mali-[t4]|adreno [345]|powervr|videocore/.test(gpu);
  const strong = /rtx|gtx|geforce|radeon rx|radeon pro|apple m\d|adreno [67]|mali-g[78]/.test(gpu) || /apple m\d/.test(gpu);

  // Dec 24 dark-canvas report: integrated/software GPUs got the full
  // composer + 38-light scene and drew a dark gradient. They start Low:
  // plain renderer, no bloom/shadows, fewer pixels. Manual choice wins.
  if (software || modest) return 'low';
  // a phone or tablet: keep every pixel it draws, but expect to shed some
  if (coarse || small) return 'optimal';
  if (strong && cores >= 8 && memory >= 8) return 'max';
  if (cores <= 4 || memory <= 4) return 'optimal';
  return 'optimal';
}

export function resolveTier(param) {
  const asked = String(param || '').toLowerCase();
  if (asked === 'high') return 'optimal';
  if (TIERS.includes(asked)) return asked;
  let saved = '';
  try {
    saved = localStorage.getItem(KEY) || '';
  } catch {
    saved = '';
  }
  if (TIERS.includes(saved)) return saved;
  return guessTier();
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
