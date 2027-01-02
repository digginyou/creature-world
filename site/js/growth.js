// Things he can build to change his world. Shared by the brain (Node) and the 3D page.
// Each has one fixed spot, picked so it never lands on a path, the pond, the bed or his invention stands.
export const STRUCTURES = {
  scarecrow: { zone: 'garden', label: 'Scarecrow', pos: [5.4, 0, -5.0], ry: 0.3, idea: 'a scarecrow to guard the garden' },
  birdhouse: { zone: 'garden', label: 'Birdhouse', pos: [1.5, 0, 2.0], ry: 0.6, idea: 'a birdhouse on a post' },
  sundial: { zone: 'garden', label: 'Sundial', pos: [0.4, 0, 3.7], ry: 0, idea: 'a sundial, so time can be wrong in a new way' },
  pinwheel: { zone: 'garden', label: 'Pinwheel', pos: [9.2, 0, -5.0], ry: -0.4, idea: 'a pinwheel to measure the wind' },
  signpost: { zone: 'park', label: 'Signpost', pos: [10.8, 0, -1.8], ry: 0.5, idea: 'a signpost so the park knows where things are' },
  cairn: { zone: 'park', label: 'Cairn', pos: [10.2, 0, -7.6], ry: 0, idea: 'a stack of stones, balanced on purpose' },
  feeder: { zone: 'park', label: 'Bird feeder', pos: [15.4, 0, -0.4], ry: 0.3, idea: 'a bird feeder, to make friends by bribery' },
  lamppost: { zone: 'park', label: 'Lamp post', pos: [19.8, 0, -1.6], ry: 0, idea: 'a little lamp for the trail' },
  picnic: { zone: 'park', label: 'Picnic spot', pos: [15.2, 0, 3.4], ry: 0.4, idea: 'a picnic blanket, because nobody has ever been sad on one' },
  firepit: { zone: 'park', label: 'Fire ring', pos: [20.8, 0, 3.3], ry: 0, idea: 'a ring of stones and log seats for a very small fire' },
  // Phase 2 home projects: realistic, staged, finished thing used
  'garden-bed': { zone: 'garden', label: 'Raised garden bed', pos: [7.6, 0, -1.2], ry: 0.1, idea: 'a raised garden bed in the sunny corner' },
  bookshelf: { zone: 'home', label: 'Bookshelf', pos: [-9.8, 0, -6.4], ry: 0, idea: 'a bookshelf for the cottage wall' },
  quilt: { zone: 'home', label: 'Patchwork quilt', pos: [-7.25, 0.95, -5.6], ry: 0, idea: 'a patchwork quilt for the bed' },
  'pantry-shelves': { zone: 'home', label: 'Pantry shelves', pos: [-11.6, 0, -4.6], ry: Math.PI / 2, idea: 'pantry shelves with labelled jars' },
  'porch-repair': { zone: 'home', label: 'Porch repair', pos: [-5.2, 0, 1.8], ry: 0, idea: 'repairing the loose porch boards' },
  // Shop stall near the front of the house — click opens the shop page
  'shop-stall': { zone: 'town', label: "Noodle's Gift Shop", pos: [8, 0, 49], ry: Math.PI / 2, idea: 'a little gift shop on the empty lot west of the cross street' },
};

export const STRUCTURE_KINDS = Object.keys(STRUCTURES);

export const activeProjects = (state) => (state.projects ?? []).filter((p) => !p.doneAt);

// kinds he has neither built nor already started
export function buildable(state) {
  const taken = new Set([...(state.structures ?? []).map((s) => s.kind), ...activeProjects(state).map((p) => p.builds)]);
  return STRUCTURE_KINDS.filter((k) => !taken.has(k));
}

// The big project: turning one big room into a library, a bedroom and a workshop, and then
// adding a kitchen and a bathroom on the left, over about a month. Stage 0 is today's blueprints.
export const RENO = [
  { label: 'Drawing the blueprints for a bigger house', detail: 'graph paper, a ruler he keeps losing, a plan that adds a kitchen and a bathroom on the left of the cottage' },
  { label: 'Laying the foundation and floor of the new kitchen and bathroom', detail: 'stone piers on the left side of the house, floor beams, floorboards, a tape measure he does not trust' },
  { label: 'Framing the outer walls', detail: 'bottom plates screwed down, studs every so often, a window opening or two, a level that says "ish"' },
  { label: 'Framing the wall between the kitchen and the bathroom', detail: 'more studs, a doorway with a header, measuring twice and then once more' },
  { label: 'Putting the roof on the extension', detail: 'rafters, roof boards, shingles, a lot of ladder work' },
  { label: 'Siding and windows', detail: 'clapboard on the outside, window glass, casing, caulk in places that did not need it' },
  { label: 'Hanging drywall and knocking through the old wall', detail: 'big flat panels, screws, dust everywhere, a doorway cut through the cottage wall into the kitchen' },
  { label: 'Fitting out the kitchen and bathroom', detail: 'fridge, stove, sink and counter, a table with stools, a bathtub, a toilet and a basin with a mirror' },
  { label: 'Painting and finishing the new rooms', detail: 'yellow for the kitchen, sea-blue for the bathroom, baseboards, a name plate or two' },
];
export const RENO_STAGES = RENO.length - 1;

// The grove behind the cottage: spruces he fells for lumber, each replaced by a seedling on the spot.
export const GROVE = [[-12, -12.2], [-9.6, -13.2], [-7, -12.0], [-4.3, -13.4], [-1.8, -12.2], [0.8, -13.6], [3.2, -12.0], [5.5, -13.0], [7.6, -11.8], [9.4, -12.2], [-10.8, -10.9], [-2.8, -10.8]];
export const WOOD_PER_TREE = 30; // planks from one tree
export const WOOD_PER_POINT = 0.5; // planks used per point of building progress
export const GROW_DAYS = 30; // a seedling is a full tree again after about a month
// 1 for a standing tree, otherwise how far the seedling has grown
export function groveSize(forest, i, now = Date.now()) {
  const slot = forest?.slots?.[i];
  if (!slot) return 1;
  const age = (now - Date.parse(slot.plantedAt || slot.felledAt)) / 86400000;
  return Math.min(1, 0.1 + 0.9 * Math.max(0, age) / GROW_DAYS);
}
