// where visitors' gifts live (Dec 24: easier to find — prominent
// eye-level spots in the cottage first, each with a name label, so a
// visitor walking in can spot whose gift is whose). Names ride along
// for the diary Guests tab.
export const GIFT_SPOTS = [
  { pos: [-5.9, 0, -2.5], place: 'on the bedroom rug' },
  { pos: [-11.0, 0.98, -4.35], place: 'on his library table' },
  { pos: [-4.85, 0.92, -6.35], place: 'on the nightstand' },
  { pos: [-6.5, 1.78, -7.6], place: 'on the bedroom windowsill' },
  { pos: [-4.35, 0.6, -4.9], place: 'on the scrap crate' },
  { pos: [-8.15, 0, -1.35], place: 'by the bedroom door' },
  { pos: [6.15, 0, -1.15], place: 'in the garden' },
  { pos: [17.55, 0.6, -2.45], place: 'on the park bench' },
];
export const giftPlace = (index) => GIFT_SPOTS[index % GIFT_SPOTS.length].place;

// Gift name-card sizing (Dec 24 live fix: cards were parent-scaled to
// 1.15 m wide and filled/clipped the view at close range). Pure maths
// shared by belongings.js and tests. World width is capped both
// absolutely and as a fraction of distance, so the card never spans
// more than ~28% of a portrait frame's width (FOV 62) nor ~4% of its
// height at ANY range; it fades out when the camera is close enough
// to see the gift itself, and far away where it would be clutter.
export const GIFT_LABEL = {
  baseW: 0.62, // world metres at normal reading distance (2-4 m)
  aspect: 256 / 72,
  maxFrac: 0.155, // width <= 0.155 * distance (FOV 62 cap)
  fadeNear0: 0.7, fadeNear1: 1.4, // opacity 0 -> 1
  fadeFar0: 9, fadeFar1: 12, // opacity 1 -> 0
};
export function giftLabelSize(distance) {
  const d = Math.max(0, distance || 0);
  const w = Math.min(GIFT_LABEL.baseW, GIFT_LABEL.maxFrac * d);
  const ramp = (a, b) => Math.max(0, Math.min(1, (d - a) / (b - a)));
  const opacity = ramp(GIFT_LABEL.fadeNear0, GIFT_LABEL.fadeNear1)
    * (1 - ramp(GIFT_LABEL.fadeFar0, GIFT_LABEL.fadeFar1));
  return { w, h: w / GIFT_LABEL.aspect, opacity };
}
// screen fractions at FOV 62 for a given aspect (w/h of viewport)
export function giftLabelScreenFrac(distance, aspect) {
  const { w, h } = giftLabelSize(distance);
  const tanV = Math.tan((62 * Math.PI / 180) / 2);
  return {
    width: w / (2 * distance * tanV * aspect),
    height: h / (2 * distance * tanV),
  };
}

// gift objects are solid (Dec 25 runtime collision): a box per
// display spot, sized for the 1.35x gift objects, so Noodle
// walks around his gifts instead of through them
export const giftBlockers = () => GIFT_SPOTS.map((spot) => ({
  name: 'gift',
  x0: spot.pos[0] - 0.34, x1: spot.pos[0] + 0.34,
  y0: spot.pos[1], y1: spot.pos[1] + 0.85,
  z0: spot.pos[2] - 0.34, z1: spot.pos[2] + 0.34,
}));
