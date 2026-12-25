// Where he goes and how he walks there, indoors and out.
import { shopSpotPos, shopSpotFace, shopDoor } from './shopData.js?v=20261225e';
import { VENUE_SPOTS, venueDoor } from './townLifeData.js?v=20261225e';

// inside a shop: browse mid-room facing the back shelves, counter
// facing the till. The node is the door, so routes walk him in
// through the real opening.
const shopSpot = (id, kind, pose) => {
  const [x, z] = shopSpotPos(id, kind);
  return {
    pos: [x, 0.22, z], face: shopSpotFace(id, kind),
    node: id === 'hardware' ? 'timberIn' : id === 'garden' ? 'seedIn' : 'inkIn',
    pose, group: 'town', view: 'town',
  };
};
const doorNode = (id) => shopDoor(id).outside;
const insideNode = (id) => shopDoor(id).inside;

export const SPOTS = {
  // where his root sits for each activity, and which way he faces (radians, 0 = toward the viewer)
  sleep: { pos: [-7.25, 0.86, -5.98], face: 0, node: 'bedApproach', group: 'home', view: 'home' }, // head centre lands on the pillow, clear of the headboard (Dec 24)
  home: { pos: [-6.6, 0, -3.5], face: 0.25, node: 'bedside', pose: 'idle', group: 'home' },
  homeWindow: { pos: [-6.5, 0, -4.55], face: Math.PI, node: 'bedside', pose: 'look', group: 'home', view: 'home', via: 'window' }, // south of the bed, not in it
  homeTable: { pos: [-11.25, 0, -3.3], face: Math.PI, node: 'homeTableN', pose: 'write', group: 'home', view: 'home' },
  homeShelf: { pos: [-7.6, 0, -4.55], face: Math.PI - 0.3, node: 'bedside', pose: 'browse', group: 'home', view: 'shelves' }, // browsing the cabinet from the rug
  // at the renovation sawhorse in the bedroom front, facing the timber
  renoStand: { pos: [-6.85, 0, -0.05], face: Math.PI, node: 'bedside', pose: 'tinker', group: 'home', view: 'home' },
  // the grand library in the centre of Winterpeg (Dec 24): reading tables, stacks,
  // fireside (left as you enter), the east-side tree, and upstairs
  // reading nooks on the deep half-building loft, stacks underneath
  // it. His little personal library
  // at home is homeShelf/homeTable, untouched.
  library: { pos: [141.85, 0.72, 48.1], face: Math.PI, node: 'libEastTable', pose: 'read', seated: true, group: 'library', view: 'library' },
  libTable: { pos: [126.15, 0.72, 48.1], face: Math.PI, node: 'libHallW', pose: 'read', seated: true, group: 'library', view: 'library' },
  libShelf: { pos: [125.05, 0.22, 40.6], face: -Math.PI / 2, node: 'libStacks', pose: 'browse', group: 'library', view: 'library' },
  libFire: { pos: [124.6, 0.72, 48.5], face: -Math.PI / 2, node: 'libFireN', pose: 'think', seated: true, group: 'library', view: 'library' },
  libTree: { pos: [143.2, 0.22, 50.2], face: 2.41, node: 'libTreeN', pose: 'look', group: 'library', view: 'library' }, // SW of the east tree, facing it
  libNook: { pos: [126.8, 4.32, 37.4], face: 0.25, node: 'libLoftN', pose: 'read', seated: true, group: 'library', view: 'library' },
  libNookW: { pos: [122.5, 4.32, 43.3], face: 0, node: 'libLoftW', pose: 'read', seated: true, group: 'library', view: 'library' },
  libWindow: { pos: [145.5, 4.32, 43.3], face: 0, node: 'libLoftE', pose: 'look', seated: true, group: 'library', view: 'library' },
  libNookEdge: { pos: [125.8, 4.32, 43.4], face: 0, node: 'libLoftEdgeW', pose: 'read', seated: true, group: 'library', view: 'library' },
  workbench: { pos: [-2.2, 0.52, -5.38], face: Math.PI + 0.62, node: 'benchFloor', pose: 'tinker', seated: true, group: 'workbench' },
  benchPace: { pos: [-3.4, 0, -3.1], face: 2.9, node: 'benchFloor', pose: 'think', group: 'workbench' },
  garden: { pos: [6.6, -0.02, -4.25], face: 0.12, node: 'gardenBack', pose: 'garden', group: 'garden' },
  gardenMid: { pos: [5.2, 0, -2.6], face: 0.6, node: 'gardenMid', pose: 'look', group: 'garden' },
  gardenFront: { pos: [4.6, 0, -1.6], face: -0.3, node: 'gardenGate', pose: 'garden', group: 'garden' },
  park: { pos: [16.45, 0.3, -2.32], face: -2.39, node: 'parkBench', pose: 'sit', seated: true, group: 'park' },
  parkGate: { pos: [15.5, 0, 1.0], face: -1.2, node: 'parkEntry', pose: 'look', group: 'park' },
  parkPath: { pos: [11.5, 0, 2.8], face: 1.4, node: 'pathC', pose: 'look', group: 'park' },
  // the old clearing is a meadow garden now; the shops themselves
  // stand scattered across Winterpeg, entered through their doors
  plaza: { pos: [-4, 0, 23.4], face: 0.15, node: 'plaza', pose: 'look', group: 'park', view: 'park' },
  hardwareBrowse: shopSpot('hardware', 'browse', 'browse'),
  hardwareCounter: shopSpot('hardware', 'counter', 'examine'),
  gardenBrowse: shopSpot('garden', 'browse', 'browse'),
  gardenCounter: shopSpot('garden', 'counter', 'examine'),
  bookBrowse: shopSpot('books', 'browse', 'browse'),
  bookCounter: shopSpot('books', 'counter', 'examine'),
  // Winterpeg, the town down the road east of the shops: Main Street,
  // its shop windows, the fountain plaza and the clock tower
  townGate: { pos: [12, 0, 30], face: Math.PI / 2, node: 'roadW', pose: 'look', group: 'town', view: 'town' },
  mainStroll: { pos: [26, 0, 30], face: 1.2, node: 'mainA', pose: 'look', group: 'town', view: 'town' },
  cafeWindow: { pos: [44, 0, 24.2], face: Math.PI, node: 'cafeN', pose: 'browse', group: 'town', view: 'town' },
  bakeryWindow: { pos: [56, 0, 24.2], face: Math.PI, node: 'bakeryN', pose: 'browse', group: 'town', view: 'town' },
  // inside Mabel's Café / The Daily Crumb (Phase 1): order at the
  // counter, sit at a table, window seat, browse the case, sweep
  ...Object.fromEntries(Object.entries(VENUE_SPOTS).map(([name, spot]) => [name, { ...spot, group: 'town', view: 'town' }])),
  cinemaFront: { pos: [48, 0, 35.6], face: 0, node: 'cinemaN', pose: 'look', group: 'town', view: 'town' },
  townFountain: { pos: [74, 0, 40.2], face: 0, node: 'plazaN', pose: 'look', group: 'town', view: 'town' },
  townBench: { pos: [70, 0.3, 47.5], face: Math.PI, node: 'benchN', pose: 'sit', seated: true, group: 'town', view: 'town' },
  clockTower: { pos: [80, 0, 36.8], face: 0.5, node: 'clockN', pose: 'look', group: 'town', view: 'town' },
  postOffice: { pos: [94, 0, 35.8], face: 0, node: 'postN', pose: 'examine', group: 'town', view: 'town' },
  mainStroll2: { pos: [102, 0, 30], face: -1.2, node: 'mainD', pose: 'look', group: 'town', view: 'town' },
  townPlaza: { pos: [68, 0, 42], face: 0.4, node: 'plazaC', pose: 'look', group: 'town', view: 'town' },
  // east of the plaza Christmas tree, facing it (Dec 24; the spot
  // exists year-round, the brain only sends him in season)
  christmasTree: { pos: [72.2, 0, 50.5], face: -Math.PI / 2, node: 'treeN', pose: 'look', group: 'town', view: 'town' },
  // the Dec 23 expansion: east Main Street, Elm Avenue, Market
  // Street, Centennial Park and the lookout. Window spots face the
  // named front across its sidewalk, like the old core's.
  dinerWindow: { pos: [142, 0, 24.2], face: Math.PI, node: 'dinerN', pose: 'browse', group: 'town', view: 'town' },
  groceryWindow: { pos: [170, 0, 35.8], face: 0, node: 'groceryN', pose: 'browse', group: 'town', view: 'town' },
  apartmentsFront: { pos: [218, 0, 35.8], face: 0, node: 'apartmentsN', pose: 'look', group: 'town', view: 'town' },
  chapelFront: { pos: [220, 0, 24.2], face: Math.PI, node: 'chapelN', pose: 'think', group: 'town', view: 'town' },
  mainStrollEast: { pos: [202, 0, 30], face: 1.2, node: 'm206', pose: 'look', group: 'town', view: 'town' },
  elmStroll: { pos: [150, 0, 68], face: -1.2, node: 'e158', pose: 'look', group: 'town', view: 'town' },
  schoolFront: { pos: [52, 0, 90.4], face: Math.PI, node: 'schoolN', pose: 'look', group: 'town', view: 'town' },
  communityHall: { pos: [74, 0, 101.6], face: 0, node: 'hallN', pose: 'look', group: 'town', view: 'town' },
  arenaFront: { pos: [121, 0, 101.6], face: 0, node: 'arenaN', pose: 'examine', group: 'town', view: 'town' },
  marketStroll: { pos: [96, 0, 96], face: 1.2, node: 'k86', pose: 'browse', group: 'town', view: 'town' },
  parkSquare: { pos: [212.5, 0, 81], face: Math.PI / 2, node: 'parkGate2', pose: 'look', group: 'town', view: 'town' },
  parkPond: { pos: [223, 0.3, 74.8], face: 0, node: 'pondN', pose: 'sit', seated: true, group: 'town', view: 'town' },
  lookoutSpot: { pos: [238.8, 0, 108], face: Math.PI / 2, node: 'lookoutN', pose: 'look', group: 'town', view: 'town' },
};

export const NODES = {
  libraryFloor: [-10.4, -2.4], hallW: [-9.0, -1.7], bedside: [-6.7, -3.4], bedApproach: [-6.9, -4.55], hallM: [-5.2, -1.8], homeTableN: [-11.2, -3.0],
  benchFloor: [-2.5, -3.9], hallE: [-2.2, -2.25], door: [0.2, -2.25], porch: [1.7, -2.2],
  gardenGate: [2.7, -0.8], gardenMid: [5.2, -2.6], gardenBack: [3.0, -4.35], pathA: [4.0, 1.4], pathB: [7, 3.0], pathC: [11.5, 2.8], parkEntry: [15.5, 1.0], parkBench: [16.8, -1.1],
  // the trail south: from the front of the house, across the library path,
  // over the meadow through the old clearing garden
  frontYard: [-4, 1.7], trailX: [-4, 4.95], trailMid: [-4.05, 11], trailEnd: [-4, 17.5], plaza: [-4, 22.8],
  timberDoor: doorNode('hardware'), seedDoor: doorNode('garden'), inkDoor: doorNode('books'),
  timberIn: insideNode('hardware'), seedIn: insideNode('garden'), inkIn: insideNode('books'),
  // the road east from the clearing garden into Winterpeg
  roadN: [10.6, 24.2], roadW: [11, 30], mainA: [26, 30], mainB: [50, 30], mainC: [74, 30], mainD: [102, 30], mainE: [116, 30],
  cafeN: [44, 24.2], bakeryN: [56, 24.2],
  cafeDoor: venueDoor('cafe').outside, cafeIn: venueDoor('cafe').inside,
  bakeryDoor: venueDoor('bakery').outside, bakeryIn: venueDoor('bakery').inside, cinemaN: [48, 35.6], postN: [94, 35.8],
  plazaN: [74, 37.5], plazaC: [69, 44], benchN: [70, 47.5], clockN: [80, 36.8], treeN: [72.2, 50.5], // plazaC west of fountain (Dec 24 audit) benchN: [70, 47.5], clockN: [80, 36.8], treeN: [72.2, 50.5],
  // every cross street's intersections with Main, Elm and Market, so
  // routes follow the streets instead of cutting through blocks.
  // (x=230 stops at the park: no Elm-Market leg on that street.)
  m38: [36.8, 30], m62: [62, 30], m86: [87.5, 30], m110: [108, 30], m134: [134, 30],
  m158: [160.5, 30], m182: [182, 30], m206: [206, 30], m230: [230, 30], mainEnd: [250, 30],
  e38: [36.8, 68], e62: [62, 68], e86: [87.5, 68], e110: [108, 68], e134: [134, 68],
  e158: [160.5, 68], e182: [182, 68], e206: [206, 68], e230: [230, 68], elmW: [20, 68], elmE: [248, 68],
  k38: [38, 96], k62: [62, 96], k86: [86, 96], k110: [110, 96], k134: [134, 96],
  k158: [158, 96], k182: [182, 96], k206: [206, 96], k230: [230, 96], marketW: [20, 96], marketE: [248, 96],
  dinerN: [142, 24.2], groceryN: [170, 35.8],
  apartmentsN: [218, 35.8], chapelN: [220, 24.2],
  schoolN: [52, 90.4], hallN: [74, 101.6], arenaN: [121, 101.6],
  parkGate2: [212.5, 81], pondN: [223, 73.9], lookoutN: [238.8, 108],
  wA: [2.4, 2.6], wB: [-1, 5.0], wC: [-8, 4.8], wD: [-16, 4.7], wE: [-24, 3.8], readingGarden: [-29.0, 1.8],
  // grand library, centre of town: courtyard walkway from Elm Avenue,
  // door, hall, fireside, stacks, the grand stair
  // (nodes carry their height up the ramp) and the loft nooks
  libWalk: [134, 63.6], libDoorOut: [134, 56.4], libDoorIn: [134, 51.5],
  // Dec 25 circulation: generous entry hall, a wide aisle down EACH
  // side of the set-back stair — west to fireplace/stacks, east to
  // tree/table/stacks; desk + catalogue tucked in the front corners
  libEntryW: [128.9, 50.4], libWestAisle: [129.1, 46.1],
  libEntryE: [139.1, 50.4], libEastAisle: [139.2, 48.4], libEastAisleN: [139.2, 46.3],
  libTreeN: [143.2, 50.2], libEastTable: [144.0, 47.9],
  libEastStacksIn: [142.95, 44.9], libEastStacks: [142.95, 40.6],
  libHallW: [124.0, 50.3], libStacks: [125.05, 40.6], libStacksIn: [125.05, 44.9], libFireN: [123.5, 48.5],
  libStairBottom: [134, 48.5], libStairMid: [134, 45.45, 2.02],
  libStairTop: [134, 42.4, 3.82],
  libLoftN: [126.8, 39.4, 3.82], libLoftNW: [122.9, 37.3, 3.82], libLoftW: [122.5, 43.3, 3.82],
  libLoftNE: [145.1, 37.3, 3.82], libLoftE: [145.5, 43.3, 3.82],
  libLoftEdgeW: [125.8, 43.7, 3.82], libLoftEdgeE: [142.2, 43.7, 3.82],
  libLoftSW: [122.9, 43.7, 3.82], libLoftSE: [145.1, 43.7, 3.82],
  libLoftMid: [126.8, 37.3, 3.82], inkApproach: [144, 70], pondW: [211, 73.8], pondGateW: [209, 78],
};
export const EDGES = [
  ['libraryFloor', 'hallW'], ['hallW', 'bedside'], ['bedside', 'bedApproach'], ['hallW', 'hallM'], ['bedside', 'hallM'], ['hallM', 'hallE'], ['hallM', 'benchFloor'],
  ['libraryFloor', 'homeTableN'],
  ['benchFloor', 'hallE'], ['hallE', 'door'], ['door', 'porch'], ['porch', 'gardenGate'], ['gardenGate', 'gardenBack'], ['gardenGate', 'pathA'], ['porch', 'pathA'],
  ['gardenGate', 'gardenMid'], ['gardenMid', 'gardenBack'],
  ['pathA', 'pathB'], ['pathB', 'pathC'], ['pathC', 'parkEntry'], ['parkEntry', 'parkBench'],
  ['wB', 'frontYard'], ['frontYard', 'trailX'], ['trailX', 'wC'], ['trailX', 'trailMid'], ['trailMid', 'trailEnd'], ['trailEnd', 'plaza'],
  ['plaza', 'roadN'], ['roadN', 'roadW'], ['roadW', 'mainA'], ['mainA', 'mainB'], ['mainB', 'mainC'], ['mainC', 'mainD'], ['mainD', 'mainE'],
  ['mainB', 'cafeN'], ['mainB', 'bakeryN'],
  ['cafeN', 'cafeDoor'], ['cafeDoor', 'cafeIn'], ['bakeryN', 'bakeryDoor'], ['bakeryDoor', 'bakeryIn'], ['mainB', 'cinemaN'], ['mainD', 'postN'],
  ['mainC', 'plazaN'], ['plazaN', 'plazaC'], ['plazaC', 'benchN'], ['plazaN', 'clockN'], 
  ['benchN', 'treeN'],
  // the expansion grid: Main Street east, Elm Avenue, Market Street
  ['mainA', 'm38'], ['m38', 'mainB'], ['mainB', 'm62'], ['m62', 'mainC'], ['mainC', 'm86'],
  ['m86', 'mainD'], ['mainD', 'm110'], ['m110', 'mainE'], ['mainE', 'm134'], ['m134', 'm158'],
  ['m158', 'm182'], ['m182', 'm206'], ['m206', 'm230'], ['m230', 'mainEnd'],
  ['elmW', 'e38'], ['e38', 'e62'], ['e62', 'e86'], ['e86', 'e110'], ['e110', 'e134'],
  ['e134', 'e158'], ['e158', 'e182'], ['e182', 'e206'], ['e206', 'e230'], ['e230', 'elmE'],
  ['marketW', 'k38'], ['k38', 'k62'], ['k62', 'k86'], ['k86', 'k110'], ['k110', 'k134'],
  ['k134', 'k158'], ['k158', 'k182'], ['k182', 'k206'], ['k206', 'k230'], ['k230', 'marketE'],
  ['m38', 'e38'], ['m62', 'e62'], ['m86', 'e86'], ['m110', 'e110'],
  ['m158', 'e158'], ['m182', 'e182'], ['m206', 'e206'], ['m230', 'e230'], // no m134-e134: library grounds
  ['e38', 'k38'], ['e62', 'k62'], ['e86', 'k86'], ['e110', 'k110'], ['e134', 'k134'],
  ['e158', 'k158'], ['e182', 'k182'], ['e206', 'k206'],
  ['m134', 'dinerN'], ['m158', 'groceryN'], ['m182', 'timberDoor'], ['m206', 'timberDoor'],
  ['k86', 'seedDoor'], ['k110', 'seedDoor'], ['e134', 'inkApproach'], ['inkApproach', 'inkDoor'], ['e158', 'inkDoor'],
  ['timberDoor', 'timberIn'], ['seedDoor', 'seedIn'], ['inkDoor', 'inkIn'],
  ['m206', 'apartmentsN'], ['m230', 'chapelN'],
  ['k62', 'schoolN'], ['k62', 'hallN'], ['k110', 'arenaN'],
  ['e206', 'parkGate2'], ['parkGate2', 'pondGateW'], ['pondGateW', 'pondW'], ['pondW', 'pondN'], ['e230', 'pondN'],
  ['marketE', 'lookoutN'],
  ['gardenGate', 'wA'], ['wA', 'wB'], ['wB', 'wC'], ['wC', 'wD'], ['wD', 'wE'], ['wE', 'readingGarden'],
  ['e134', 'libWalk'], ['libWalk', 'libDoorOut'], ['libDoorOut', 'libDoorIn'],
  ['libDoorIn', 'libEntryW'], ['libEntryW', 'libWestAisle'], ['libWestAisle', 'libStacksIn'],
  ['libEntryW', 'libHallW'], ['libHallW', 'libFireN'], ['libFireN', 'libStacksIn'],
  ['libStacksIn', 'libStacks'],
  ['libDoorIn', 'libEntryE'], ['libEntryE', 'libEastAisle'], ['libEastAisle', 'libEastAisleN'],
  ['libEastAisleN', 'libEastStacksIn'], ['libEastStacksIn', 'libEastStacks'],
  ['libEntryE', 'libTreeN'], ['libTreeN', 'libEastTable'],
  ['libDoorIn', 'libStairBottom'], ['libEntryW', 'libStairBottom'], ['libEntryE', 'libStairBottom'],
  ['libStairBottom', 'libStairMid'], ['libStairMid', 'libStairTop'],
  ['libStairTop', 'libLoftN'], ['libLoftN', 'libLoftMid'], ['libLoftMid', 'libLoftNW'], ['libLoftNW', 'libLoftW'], ['libLoftW', 'libLoftSW'], ['libLoftSW', 'libLoftEdgeW'],
  ['libLoftMid', 'libLoftNE'], ['libLoftNE', 'libLoftE'], ['libLoftE', 'libLoftSE'], ['libLoftSE', 'libLoftEdgeE'],
];

export function route(from, to) {
  const queue = [[from]];
  const seen = new Set([from]);
  while (queue.length) {
    const trail = queue.shift();
    const at = trail.at(-1);
    if (at === to) return trail;
    for (const [a, b] of EDGES) {
      const next = a === at ? b : b === at ? a : null;
      if (next && !seen.has(next)) {
        seen.add(next);
        queue.push([...trail, next]);
      }
    }
  }
  return [from, to];
}

export function makeWalker(creature) {
  let current = null;
  let target = null;
  let queue = [];
  const speed = 2.3;

  function settle() {
    const spot = SPOTS[current];
    creature.root.position.set(...spot.pos);
    creature.root.rotation.set(0, spot.face, 0);
    if (current === 'sleep') creature.root.rotation.set(-1.12, 0, -Math.PI / 2 + 0.12, 'YXZ');
  }

  function teleport(name) {
    current = target = name;
    queue = [];
    settle();
  }

  function go(name) {
    if (!SPOTS[name] || name === target) return;
    if (!current) { teleport(name); return; }
    const from = SPOTS[queue.length ? target : current].node;
    const nodes = route(from, SPOTS[name].node);
    const here = creature.root.position;
    queue = nodes.map((n) => [NODES[n][0], NODES[n][2] ?? 0, NODES[n][1]]);
    // hop down from beds, stools and benches first
    if (!queue.length || here.y > 0.1) queue.unshift([here.x, 0, here.z + (here.y > 0.1 ? 1.55 : 0)]); // hop down south, clear of the bed frame
    queue.push([SPOTS[name].pos[0], SPOTS[name].pos[1] ?? 0, SPOTS[name].pos[2]]);
    target = name;
    creature.root.rotation.set(0, creature.root.rotation.y, 0, 'XYZ');
  }

  function update(dt) {
    if (!queue.length) return false;
    const p = creature.root.position;
    const [x, ty, z] = queue[0];
    const dx = x - p.x;
    const dz = z - p.z;
    const dist = Math.hypot(dx, dz);
    const step = speed * dt;
    // rise onto the bridge deck and step down again, instead of wading
    p.y += ((ty ?? 0) - p.y) * Math.min(1, dt * 7);
    if (dist <= step) {
      p.x = x;
      p.z = z;
      queue.shift();
      if (!queue.length) {
        current = target;
        settle();
        return false;
      }
    } else {
      p.x += (dx / dist) * step;
      p.z += (dz / dist) * step;
      let turn = Math.atan2(dx, dz) - creature.root.rotation.y;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      creature.root.rotation.y += turn * Math.min(1, dt * 10);
    }
    return true;
  }

  return { go, teleport, update, get target() { return target; }, get walking() { return queue.length > 0; } };
}
