// where visitors' gifts live (Dec 24: easier to find — prominent
// eye-level spots in the cottage first, each with a name label, so a
// visitor walking in can spot whose gift is whose). Names ride along
// for the diary Guests tab.
export const GIFT_SPOTS = [
  { pos: [-5.9, 0, -2.5], place: 'on the bedroom rug' },
  { pos: [-11.0, 0.98, -4.35], place: 'on his library table' },
  { pos: [-4.85, 0.92, -6.35], place: 'on the nightstand' },
  { pos: [-6.5, 1.78, -7.6], place: 'on the bedroom windowsill' },
  { pos: [-2.7, 0, -2.95], place: 'by the workbench' },
  { pos: [-6.9, 0, -1.5], place: 'in the bedroom doorway' },
  { pos: [5.4, 0, -1.9], place: 'in the garden' },
  { pos: [16.9, 0.6, -2.45], place: 'on the park bench' },
];
export const giftPlace = (index) => GIFT_SPOTS[index % GIFT_SPOTS.length].place;
