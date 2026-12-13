// Where he goes and how he walks there, indoors and out.
export const SPOTS = {
  // where his root sits for each activity, and which way he faces (radians, 0 = toward the viewer)
  sleep: { pos: [-6.45, 0.86, -6.08], face: 0, node: 'bedside' },
  home: { pos: [-6.6, 0, -3.5], face: 0.25, node: 'bedside', pose: 'idle' },
  homeWindow: { pos: [-6.4, 0, -6.4], face: Math.PI, node: 'bedside', pose: 'idle', via: 'window' },
  library: { pos: [-28.0, 0.24, -2.95], face: 1.27, node: 'libChair', pose: 'read', seated: true },
  workbench: { pos: [-2.2, 0.52, -5.38], face: Math.PI + 0.62, node: 'benchFloor', pose: 'tinker', seated: true },
  garden: { pos: [6.6, -0.02, -4.25], face: 0.12, node: 'gardenBack', pose: 'garden' },
  park: { pos: [16.45, 0.3, -2.32], face: -2.39, node: 'parkBench', pose: 'sit', seated: true },
};

const NODES = {
  libraryFloor: [-10.4, -2.4], hallW: [-9.0, -1.7], bedside: [-6.7, -3.4], hallM: [-5.2, -1.8],
  benchFloor: [-2.5, -3.9], hallE: [-2.2, -2.25], door: [0.2, -2.25], porch: [1.7, -2.2],
  gardenGate: [2.7, -0.8], gardenBack: [3.0, -4.35], pathA: [4.0, 1.4], pathB: [7, 3.0], pathC: [11.5, 2.8], parkEntry: [15.5, 1.0], parkBench: [16.8, -1.1],
  wA: [2.4, 2.6], wB: [-1, 5.0], wC: [-8, 4.8], wD: [-16, 4.7], wE: [-24, 3.8], libDoor: [-29.0, 2.2], libFloor: [-29.4, -0.8], libChair: [-27.0, -1.7],
};
const EDGES = [
  ['libraryFloor', 'hallW'], ['hallW', 'bedside'], ['hallW', 'hallM'], ['bedside', 'hallM'], ['hallM', 'hallE'], ['hallM', 'benchFloor'],
  ['benchFloor', 'hallE'], ['hallE', 'door'], ['door', 'porch'], ['porch', 'gardenGate'], ['gardenGate', 'gardenBack'], ['gardenGate', 'pathA'], ['porch', 'pathA'],
  ['pathA', 'pathB'], ['pathB', 'pathC'], ['pathC', 'parkEntry'], ['parkEntry', 'parkBench'],
  ['gardenGate', 'wA'], ['wA', 'wB'], ['wB', 'wC'], ['wC', 'wD'], ['wD', 'wE'], ['wE', 'libDoor'], ['libDoor', 'libFloor'], ['libFloor', 'libChair'],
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
    queue = nodes.map((n) => [NODES[n][0], 0, NODES[n][1]]);
    // hop down from beds, stools and benches first
    if (!queue.length || here.y > 0.1) queue.unshift([here.x, 0, here.z + (here.y > 0.1 ? 0.5 : 0)]);
    queue.push([SPOTS[name].pos[0], 0, SPOTS[name].pos[2]]);
    target = name;
    creature.root.rotation.set(0, creature.root.rotation.y, 0, 'XYZ');
  }

  function update(dt) {
    if (!queue.length) return false;
    const p = creature.root.position;
    const [x, , z] = queue[0];
    const dx = x - p.x;
    const dz = z - p.z;
    const dist = Math.hypot(dx, dz);
    const step = speed * dt;
    p.y += (0 - p.y) * Math.min(1, dt * 7);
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
