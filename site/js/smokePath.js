// The cottage chimney's smoke: where each puff is, how big, how faint.
// Pure maths shared by the 3D page and the tests. The plume climbs
// steeply and thins fast, so from the Shops camera's portrait pullback
// over the cottage it never hangs across the Seed & Soil sign.

export const PUFFS = 12;
export const CHIMNEY = { x: -4.65, y: 8.6, z: -6.8 };
export const PUFF_R = 0.3;

// age 0..1 through a puff's life; drift 0..1 from the wind
export function puffState(age, drift, i = 0, t = 0) {
  const rise = 7.8 - drift * 1.4;
  return {
    x: CHIMNEY.x + age * age * 1.8 * drift + Math.sin(t + i) * 0.08,
    y: CHIMNEY.y + age * rise,
    z: CHIMNEY.z,
    scale: 0.38 + age * 1.05,
    opacity: 0.12 * (1 - age),
  };
}

export const puffRadius = (age, drift) => PUFF_R * puffState(age, drift).scale;
