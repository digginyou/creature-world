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
