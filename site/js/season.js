// What the year looks like in Winnipeg, by calendar day. Evergreens ignore all of this.
import { THREE } from './kit.js?v=20261224e';

const clamp = (v) => Math.max(0, Math.min(1, v));
const ramp = (d, a, b) => clamp((d - a) / (b - a));
const C = (hex) => new THREE.Color(hex);

export function dayOfYear({ month, day = 15 }) {
  return Math.round((Date.UTC(2001, month - 1, day) - Date.UTC(2001, 0, 1)) / 864e5) + 1;
}

// leaf-out (buds from mid April, full by mid June), autumn colour from late September, bare by early November
function canopyLook(d) {
  if (d < 200) {
    return {
      amount: ramp(d, 104, 134),
      size: 0.18 + 0.82 * ramp(d, 112, 165),
      color: C(0xb9df5e),
      tint: 0.9 * (1 - ramp(d, 125, 185)),
    };
  }
  const turn = ramp(d, 272, 300);
  return {
    amount: 1 - ramp(d, 284, 318),
    size: 1,
    color: C(0xe0b43a).lerp(C(0xbf4f26), turn),
    tint: ramp(d, 262, 282),
  };
}

const keyframes = (d, frames) => {
  for (let i = 1; i < frames.length; i += 1) {
    const [d1, c1] = frames[i];
    if (d <= d1) {
      const [d0, c0] = frames[i - 1];
      return C(c0).lerp(C(c1), ramp(d, d0, d1));
    }
  }
  return C(frames.at(-1)[1]);
};

export function seasonOf(clock) {
  const d = dayOfYear(clock);
  const canopy = canopyLook(d);
  const winter = d < 96 || d > 320;
  const shrub = winter || canopy.amount < 0.2
    ? { amount: 0.2, size: 0.78, color: C(0x7a6244), tint: 0.9 }
    : canopy;
  const dormant = d < 110 || d > 300;
  const fern = {
    amount: d < 150 ? 0.3 + 0.7 * ramp(d, 100, 150) : 1 - 0.65 * ramp(d, 285, 320),
    size: 1,
    color: dormant ? C(0x8a6e44) : C(0xc89a3c),
    tint: dormant ? 0.85 : ramp(d, 262, 296) * 0.8,
  };
  const dorm = d < 100 || d > 305 ? 1 : d < 135 ? 1 - ramp(d, 100, 135) : d <= 270 ? 0 : ramp(d, 270, 305);
  const grass = {
    amount: 1 - 0.75 * dorm,
    size: 1,
    color: d > 140 && d < 262 ? C(0xa8d060) : d > 262 ? C(0xb89a5a) : d < 120 ? C(0x8c7852) : C(0xa8d060),
    tint: d < 100 ? 0.9 : d < 140 ? 0.55 * (1 - ramp(d, 100, 140)) + 0.0 : d < 262 ? 0 : d < 300 ? 0.7 * ramp(d, 262, 300) : 0.9,
  };
  return {
    day: d,
    canopy, shrub, fern, grass,
    // multiplies the green ground texture
    ground: keyframes(d, [[0, 0xffffff], [95, 0xffffff], [125, 0xe2f5a8], [165, 0xffffff], [255, 0xffffff], [290, 0xf2d488], [325, 0xffffff], [366, 0xffffff]]),
    dormant: dorm,
    blooms: d >= 122 && d <= 278,
    litter: d < 150 || d > 265,
  };
}
