// One snow treatment for the whole world: the cottage meadow, the
// shops, the paths and Winterpeg's streets/roofs/trees all read the
// same cover fraction from the same snowpack depth, so weather can
// never be snowy in one place and bare in another. Pure maths, so
// the tests pin the ordinary-winter case: a ~3 cm pack (0.03 m)
// already reads as a clearly snowy 0.4 cover, not the ~0.11 the
// town used to show before the Dec 21 steepening.

export const clamp01 = (v) => Math.max(0, Math.min(1, v));

// depth is metres of snowpack; a blizzard adds fresh fall on top
export function snowCover(snowDepth, sky = 'clear') {
  return clamp01((snowDepth ?? 0) / 0.075 + (sky === 'blizzard' ? 0.35 : 0));
}

// snow caps (roofs, trees, cars, benches, awnings) appear once the
// pack is deep enough to settle on things: cover 0.12 is ~1 cm
export const CAPS_AT = 0.12;
export const capsVisible = (snowDepth, sky = 'clear') => snowCover(snowDepth, sky) > CAPS_AT;
