// Where he goes and how he walks there, indoors and out.
import { shopSpotPos } from './shopData.js';

const shopSpot = (id, kind, pose) => {
  const [x, z] = shopSpotPos(id, kind);
  return {
    pos: [x, 0, z], face: 0,
    node: id === 'hardware' ? 'timberN' : id === 'garden' ? 'seedN' : 'inkN',
    pose, group: 'shops', view: 'shops',
  };
};

export const SPOTS = {
  // where his root sits for each activity, and which way he faces (radians, 0 = toward the viewer)
  sleep: { pos: [-6.45, 0.86, -6.08], face: 0, node: 'bedside', group: 'home', view: 'home' },
  home: { pos: [-6.6, 0, -3.5], face: 0.25, node: 'bedside', pose: 'idle', group: 'home' },
  homeWindow: { pos: [-6.4, 0, -6.4], face: Math.PI, node: 'bedside', pose: 'look', group: 'home', view: 'home', via: 'window' },
  homeTable: { pos: [-11.25, 0, -3.3], face: Math.PI, node: 'homeTableN', pose: 'write', group: 'home', view: 'home' },
  homeShelf: { pos: [-7.8, 0, -6.0], face: Math.PI - 0.3, node: 'bedside', pose: 'browse', group: 'home', view: 'shelves' },
  // at the renovation sawhorse in the bedroom front, facing the timber
  renoStand: { pos: [-6.85, 0, -0.05], face: Math.PI, node: 'bedside', pose: 'tinker', group: 'home', view: 'home' },
  library: { pos: [-28.0, 0.24, -2.95], face: 1.27, node: 'libChair', pose: 'read', seated: true, group: 'library' },
  libTable: { pos: [-31.0, 0.5, -2.4], face: Math.PI, node: 'libTableN', pose: 'read', seated: true, group: 'library' },
  libShelf: { pos: [-30.7, 0, -6.7], face: Math.PI, node: 'libShelfN', pose: 'browse', group: 'library' },
  libFire: { pos: [-28.0, 0.5, -5.45], face: 1.35, node: 'libFireN', pose: 'think', seated: true, group: 'library' },
  libWindow: { pos: [-35.4, 0.62, -4.6], face: -Math.PI / 2, node: 'libWindowN', pose: 'look', seated: true, group: 'library' },
  workbench: { pos: [-2.2, 0.52, -5.38], face: Math.PI + 0.62, node: 'benchFloor', pose: 'tinker', seated: true, group: 'workbench' },
  benchPace: { pos: [-3.4, 0, -3.1], face: 2.9, node: 'benchFloor', pose: 'think', group: 'workbench' },
  garden: { pos: [6.6, -0.02, -4.25], face: 0.12, node: 'gardenBack', pose: 'garden', group: 'garden' },
  gardenMid: { pos: [5.2, 0, -2.6], face: 0.6, node: 'gardenMid', pose: 'look', group: 'garden' },
  gardenFront: { pos: [4.6, 0, -1.6], face: -0.3, node: 'gardenGate', pose: 'garden', group: 'garden' },
  park: { pos: [16.45, 0.3, -2.32], face: -2.39, node: 'parkBench', pose: 'sit', seated: true, group: 'park' },
  parkGate: { pos: [15.5, 0, 1.0], face: -1.2, node: 'parkEntry', pose: 'look', group: 'park' },
  parkPath: { pos: [11.5, 0, 2.8], face: 1.4, node: 'pathC', pose: 'look', group: 'park' },
  // down the trail from the front of the house: the clearing in front of
  // the three shops. Window spots face the goods; counter spots face the
  // serving counter.
  plaza: { pos: [-4, 0, 23.4], face: 0.15, node: 'plaza', pose: 'look', group: 'shops', view: 'shops' },
  hardwareWindow: shopSpot('hardware', 'window', 'browse'),
  hardwareCounter: shopSpot('hardware', 'counter', 'examine'),
  gardenWindow: shopSpot('garden', 'window', 'browse'),
  gardenCounter: shopSpot('garden', 'counter', 'examine'),
  bookWindow: shopSpot('books', 'window', 'browse'),
  bookCounter: shopSpot('books', 'counter', 'examine'),
  // Winterpeg, the town down the road east of the shops: Main Street,
  // its shop windows, the fountain plaza and the clock tower
  townGate: { pos: [12, 0, 30], face: Math.PI / 2, node: 'roadW', pose: 'look', group: 'town', view: 'town' },
  mainStroll: { pos: [26, 0, 30], face: 1.2, node: 'mainA', pose: 'look', group: 'town', view: 'town' },
  cafeWindow: { pos: [44, 0, 24.2], face: Math.PI, node: 'cafeN', pose: 'browse', group: 'town', view: 'town' },
  bakeryWindow: { pos: [56, 0, 24.2], face: Math.PI, node: 'bakeryN', pose: 'browse', group: 'town', view: 'town' },
  cinemaFront: { pos: [48, 0, 35.6], face: 0, node: 'cinemaN', pose: 'look', group: 'town', view: 'town' },
  townFountain: { pos: [74, 0, 40.2], face: 0, node: 'plazaN', pose: 'look', group: 'town', view: 'town' },
  townBench: { pos: [70, 0.3, 47.5], face: Math.PI, node: 'benchN', pose: 'sit', seated: true, group: 'town', view: 'town' },
  clockTower: { pos: [80, 0, 36.8], face: 0.5, node: 'clockN', pose: 'look', group: 'town', view: 'town' },
  postOffice: { pos: [94, 0, 35.8], face: 0, node: 'postN', pose: 'examine', group: 'town', view: 'town' },
  mainStroll2: { pos: [102, 0, 30], face: -1.2, node: 'mainD', pose: 'look', group: 'town', view: 'town' },
  townPlaza: { pos: [68, 0, 42], face: 0.4, node: 'plazaC', pose: 'look', group: 'town', view: 'town' },
};

export const NODES = {
  libraryFloor: [-10.4, -2.4], hallW: [-9.0, -1.7], bedside: [-6.7, -3.4], hallM: [-5.2, -1.8], homeTableN: [-11.2, -3.0],
  benchFloor: [-2.5, -3.9], hallE: [-2.2, -2.25], door: [0.2, -2.25], porch: [1.7, -2.2],
  gardenGate: [2.7, -0.8], gardenMid: [5.2, -2.6], gardenBack: [3.0, -4.35], pathA: [4.0, 1.4], pathB: [7, 3.0], pathC: [11.5, 2.8], parkEntry: [15.5, 1.0], parkBench: [16.8, -1.1],
  // the trail south: from the front of the house, across the library path,
  // over the meadow to the shops clearing
  frontYard: [-4, 1.7], trailX: [-4, 4.95], trailMid: [-4.05, 11], trailEnd: [-4, 17.5], plaza: [-4, 22.8],
  timberN: [-13.8, 25.2], seedN: [-4, 25.8], inkN: [5.8, 25.2],
  // the road east from the shops clearing into Winterpeg
  roadN: [10.6, 24.2], roadW: [11, 30], mainA: [26, 30], mainB: [50, 30], mainC: [74, 30], mainD: [102, 30], mainE: [116, 30],
  cafeN: [44, 24.2], bakeryN: [56, 24.2], cinemaN: [48, 35.6], postN: [94, 35.8],
  plazaN: [74, 37.5], plazaC: [74, 44], benchN: [70, 47.5], clockN: [80, 36.8],
  wA: [2.4, 2.6], wB: [-1, 5.0], wC: [-8, 4.8], wD: [-16, 4.7], wE: [-24, 3.8], libDoor: [-29.0, 2.2], libFloor: [-29.4, -0.8], libChair: [-27.0, -1.7],
  libTableN: [-31.0, -1.9], libShelfN: [-30.7, -6.2], libFireN: [-28.6, -5.2], libWindowN: [-34.6, -4.6],
};
export const EDGES = [
  ['libraryFloor', 'hallW'], ['hallW', 'bedside'], ['hallW', 'hallM'], ['bedside', 'hallM'], ['hallM', 'hallE'], ['hallM', 'benchFloor'],
  ['libraryFloor', 'homeTableN'],
  ['benchFloor', 'hallE'], ['hallE', 'door'], ['door', 'porch'], ['porch', 'gardenGate'], ['gardenGate', 'gardenBack'], ['gardenGate', 'pathA'], ['porch', 'pathA'],
  ['gardenGate', 'gardenMid'], ['gardenMid', 'gardenBack'],
  ['pathA', 'pathB'], ['pathB', 'pathC'], ['pathC', 'parkEntry'], ['parkEntry', 'parkBench'],
  ['wB', 'frontYard'], ['frontYard', 'trailX'], ['trailX', 'wC'], ['trailX', 'trailMid'], ['trailMid', 'trailEnd'], ['trailEnd', 'plaza'],
  ['plaza', 'timberN'], ['plaza', 'seedN'], ['plaza', 'inkN'], ['timberN', 'seedN'], ['seedN', 'inkN'],
  ['plaza', 'roadN'], ['roadN', 'roadW'], ['roadW', 'mainA'], ['mainA', 'mainB'], ['mainB', 'mainC'], ['mainC', 'mainD'], ['mainD', 'mainE'],
  ['mainB', 'cafeN'], ['mainB', 'bakeryN'], ['mainB', 'cinemaN'], ['mainD', 'postN'],
  ['mainC', 'plazaN'], ['plazaN', 'plazaC'], ['plazaC', 'benchN'], ['plazaN', 'clockN'], ['plazaC', 'clockN'],
  ['gardenGate', 'wA'], ['wA', 'wB'], ['wB', 'wC'], ['wC', 'wD'], ['wD', 'wE'], ['wE', 'libDoor'], ['libDoor', 'libFloor'], ['libFloor', 'libChair'],
  ['libFloor', 'libTableN'], ['libTableN', 'libShelfN'], ['libChair', 'libFireN'], ['libFireN', 'libTableN'], ['libTableN', 'libWindowN'], ['libWindowN', 'libShelfN'],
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
    if (!queue.length || here.y > 0.1) queue.unshift([here.x, 0, here.z + (here.y > 0.1 ? 0.5 : 0)]);
    queue.push([SPOTS[name].pos[0], 0, SPOTS[name].pos[2]]);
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
