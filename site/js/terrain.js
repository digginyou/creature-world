// The shape of the land: flat where he lives and builds, rolling hills
// further out. Pure maths (no THREE), shared by the 3D page and the tests,
// like growth.js and shopData.js.

// how far past the flat a point stands; the flat is a rectangle around the
// cottage, the park and the shops clearing, joined to the town's flat
// rectangle east of the park so Main Street runs level
export const hillOut = (x, z) => Math.min(
  Math.max(0, x - 33, -52 - x, -z - 22, z - 36),
  // Winterpeg's flat, quadrupled Dec 23: east to the lookout and
  // south past Market Street, so every new street runs level
  Math.max(0, x - 268, 12 - x, 10 - z, z - 126),
);

// the hills ease in instead of creasing along the flat's straight edges:
// the slope starts at nothing and builds over the first few units out
export const hillEase = (out) => (out * out) / (out + 2.2);

// the ground's height: flat (a touch below zero) where he lives, easing up
// into rolling hills further out
export function groundHeight(x, z) {
  return hillEase(hillOut(x, z)) * (0.12 + 0.07 * Math.sin(x * 0.11) * Math.cos(z * 0.13)) - 0.02;
}

// the ground plane's footprint, so views can be checked against its edge
export const GROUND_BOUNDS = { x0: -172, x1: 320, z0: -170, z1: 300 };

// where the grass tufts grow thick: the home meadow and the southern
// meadow the trail crosses. Beyond them the grass thins out gradually
// instead of ending at a straight edge.
export const TUFT_CORES = [
  { x0: -50, x1: 34, z0: -22, z1: 14 },
  { x0: -20, x1: 12, z0: 14, z1: 33 },
];
const rectDist = (x, z, r) => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));

// 1 inside the meadows, feathering to 0 about twenty units beyond them
export function meadowDensity(x, z) {
  const d = Math.min(...TUFT_CORES.map((r) => rectDist(x, z, r)));
  if (d <= 0) return 1;
  const t = Math.min(1, d / 20);
  return 1 - t * t * (3 - 2 * t);
}

// the snow blend for the ground shader: snow keeps the ground texture's
// light and dark instead of replacing it with one flat colour, so a
// snow-covered meadow still reads as ground after dark
export const SNOW_BLEND_GLSL = `
      float snowLuma = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      vec3 snowCol = vec3(0.64, 0.68, 0.76) * (0.7 + snowLuma * 0.6);
      diffuseColor.rgb = mix(diffuseColor.rgb, snowCol, uSnow);`;
