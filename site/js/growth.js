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
  { label: 'Drawing the blueprints for a bigger house', detail: 'graph paper, a ruler he keeps losing, a plan for five rooms: library, bedroom, workshop, kitchen and bathroom' },
  { label: 'Marking out the new walls and laying the bottom plates', detail: 'chalk lines, a tape measure he does not trust, lumber carried in, plates screwed to the floor' },
  { label: 'Framing the wall between the library and the bedroom', detail: 'studs every so often, a doorway with a header, a level that says "ish"' },
  { label: 'Framing the wall between the bedroom and the workshop', detail: 'more studs, another doorway, measuring twice and then once more' },
  { label: 'Laying the foundation and floor of the new kitchen and bathroom', detail: 'stone piers on the left side of the house, floor beams, floorboards' },
  { label: 'Framing the walls of the kitchen and bathroom', detail: 'an outer wall, a back wall and a wall between the kitchen and the bathroom, with a window or two' },
  { label: 'Putting the roof and outside walls on the extension', detail: 'rafters, roof boards, shingles, siding' },
  { label: 'Hanging drywall on all the new walls', detail: 'big flat panels, screws, a lot of dust' },
  { label: 'Hanging doors, windows and trim, and knocking through to the kitchen', detail: 'door frames, hinges, window glass, casing, a doorway through the old library wall' },
  { label: 'Fitting out the kitchen and bathroom', detail: 'fridge, stove, sink and counter, a table, a bathtub, a toilet and a basin with a mirror' },
  { label: 'Painting and finishing the five rooms', detail: 'green for the library, cream for the bedroom, grey-blue for the workshop, yellow for the kitchen, white tile-blue for the bathroom, baseboards, name plates' },
];
export const RENO_STAGES = RENO.length - 1;
