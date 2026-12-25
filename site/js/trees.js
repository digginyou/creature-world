// Real branching trees: a trunk, limbs and ever finer twigs, merged into one mesh.
// The tips of the twigs are where leaves, buds and autumn colour hang.
import { THREE, rng } from './kit.js?v=20261224v';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const UP = new THREE.Vector3(0, 1, 0);

function between(a, b, len, rA, rB, sides) {
  const dir = b.clone().sub(a);
  const length = dir.length();
  const geo = new THREE.CylinderGeometry(rB, rA, length, sides, 1, false);
  geo.translate(0, length / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  geo.applyMatrix4(new THREE.Matrix4().compose(a, q, new THREE.Vector3(1, 1, 1)));
  return geo;
}

export function growTree({ seed, height = 4.4, trunk = 0.22, levels = 4, sides = 7 }) {
  const R = rng(seed);
  const rr = (a, b) => a + (b - a) * R();
  const parts = [];
  const tips = [];

  const trunkH = height * 0.42;
  const pts = [new THREE.Vector3()];
  for (let i = 1; i <= 3; i += 1) pts.push(new THREE.Vector3(rr(-0.07, 0.07) * i * height * 0.2, (trunkH * i) / 3, rr(-0.07, 0.07) * i * height * 0.2));
  for (let i = 0; i < 3; i += 1) {
    parts.push(between(pts[i], pts[i + 1], 0, trunk * (1 - i * 0.12) * (i === 0 ? 1.3 : 1), trunk * (1 - (i + 1) * 0.12), sides + 2));
  }

  function branch(origin, dir, len, rad, level) {
    const end = origin.clone().addScaledVector(dir, len);
    parts.push(between(origin, end, 0, rad, rad * 0.6, sides));
    if (level >= 2) tips.push(end.clone());
    if (level >= levels) return;
    const kids = level === 1 ? 3 : 2 + (R() < 0.45 ? 1 : 0);
    for (let k = 0; k < kids; k += 1) {
      const t = Math.min(1, 0.4 + (0.6 * (k + R() * 0.6)) / kids);
      const o = origin.clone().lerp(end, t);
      const d = dir.clone();
      const axis = new THREE.Vector3(rr(-1, 1), rr(-0.3, 0.6), rr(-1, 1)).normalize();
      d.applyAxisAngle(axis, rr(0.45, 0.95));
      d.y += 0.14;
      d.normalize();
      branch(o, d, len * rr(0.62, 0.78), rad * 0.6, level + 1);
    }
  }

  const top = pts[3];
  const crown = 5 + Math.floor(R() * 2);
  for (let i = 0; i < crown; i += 1) {
    const a = (i / crown) * Math.PI * 2 + rr(-0.4, 0.4);
    const dir = new THREE.Vector3(Math.cos(a) * 0.75, rr(0.75, 1.1), Math.sin(a) * 0.75).normalize();
    branch(top.clone().lerp(pts[2], rr(0, 0.35)), dir, height * rr(0.32, 0.42), trunk * 0.62, 1);
  }
  for (let i = 0; i < 3; i += 1) {
    const a = (i / 3) * Math.PI * 2 + rr(0, 2);
    const dir = new THREE.Vector3(Math.cos(a) * 1.1, rr(0.35, 0.6), Math.sin(a) * 1.1).normalize();
    branch(pts[1].clone().lerp(pts[2], rr(0.3, 0.9)), dir, height * rr(0.22, 0.3), trunk * 0.46, 1);
  }
  return { geometry: mergeGeometries(parts, false), tips };
}
