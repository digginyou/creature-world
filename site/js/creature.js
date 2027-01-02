// Him. Porcelain head, big brown eyes, stitched round ears, dark vest, very long dark hands.
import { THREE, add, ball, box, rbox, cyl, torus, group, std, TEX, canvasTexture, rand, between } from './kit.js?v=20270102e';
import { expressionFor } from './expression.js?v=20270102e';
import { workGrip, contactToHips, hipsToWorld, raiseAboveBench, workToolOrientation, TOOL_TIP_LOCAL } from './buildStages.js?v=20270102e';

const porcelain = new THREE.MeshPhysicalMaterial({ color: 0xf0ece6, roughness: 0.22, clearcoat: 0.85, clearcoatRoughness: 0.18, sheen: 0.4, sheenColor: new THREE.Color(0xe4d8d0), reflectivity: 0.25 });
const felt = std(0x9a958a, { map: TEX.weave, rough: 1, bump: 2.5 });
const vest = std(0x23241e, { map: TEX.weave, rough: 0.95, bump: 2.5, side: THREE.DoubleSide });
const thread = std(0x4a3d30, { rough: 1 });
const button = std(0x4a3826, { rough: 0.45, metal: 0.25 });
const mouthMat = std(0x3a2220, { rough: 0.6 });

const armTexture = canvasTexture(64, 512, (g, w, h) => {
  // pale porcelain at the shoulder, deepening to ink by the wrist
  const grad = g.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#d4cfc6');
  grad.addColorStop(0.22, '#7a736c');
  grad.addColorStop(0.45, '#3a3532');
  grad.addColorStop(0.7, '#221f1d');
  grad.addColorStop(1, '#1a1816');
  g.fillStyle = grad;
  g.fillRect(0, 0, w, h);
  // fine dark hairs along the lower half
  g.strokeStyle = 'rgba(30,26,24,0.55)';
  g.lineWidth = 0.6;
  for (let i = 0; i < 90; i += 1) {
    const y = h * (0.38 + Math.random() * 0.55);
    const x = Math.random() * w;
    const len = 4 + Math.random() * 14;
    const ang = -0.4 + Math.random() * 0.8;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
    g.stroke();
  }
});
const handMat = std(0x1b1917, { rough: 0.5 });

const eyeTexture = canvasTexture(512, 256, (g, w, h) => {
  g.fillStyle = '#e8e2d8';
  g.fillRect(0, 0, w, h);
  // sphere UVs: u = 0.25 faces +z
  const cx = w * 0.25;
  const cy = h * 0.5;
  const iris = g.createRadialGradient(cx, cy, 4, cx, cy, 58);
  iris.addColorStop(0, '#140b06');
  iris.addColorStop(0.45, '#2e1a0c');
  iris.addColorStop(0.72, '#5b3c22');
  iris.addColorStop(0.92, '#3a2414');
  iris.addColorStop(1, '#1d1109');
  g.fillStyle = iris;
  g.beginPath();
  g.ellipse(cx, cy, 54, 58, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = 'rgba(190,150,110,.22)';
  for (let i = 0; i < 60; i += 1) {
    const a = rand() * Math.PI * 2;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * 24, cy + Math.sin(a) * 26);
    g.lineTo(cx + Math.cos(a) * between(34, 42), cy + Math.sin(a) * between(37, 46));
    g.stroke();
  }
  g.fillStyle = '#0a0503';
  g.beginPath();
  g.arc(cx, cy, 27, 0, Math.PI * 2);
  g.fill();
});
const eyeMat = new THREE.MeshPhysicalMaterial({ map: eyeTexture, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });

const UP = new THREE.Vector3(0, 1, 0);

// A limb segment that can be stretched between two points.
function segment(parent, rTop, rBottom, material, uv0, uv1) {
  const geo = new THREE.CylinderGeometry(rBottom, rTop, 1, 12, 1, true);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) {
    const along = uv.getY(i); // 0 at the shoulder end after the flip below
    uv.setY(i, 1 - (uv0 + (uv1 - uv0) * along));
  }
  return add(parent, geo, material);
}
function place(mesh, a, b) {
  const dir = b.clone().sub(a);
  const len = dir.length();
  mesh.position.copy(a).addScaledVector(dir, 0.5);
  mesh.scale.set(1, len, 1);
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize());
}

function makeHand(parent, side) {
  const hand = group(parent);
  ball(hand, 0.048, handMat, [0, 0, 0], [0.92, 0.75, 1], 14);
  const fingers = [];
  const layout = [[-0.055, 0.62], [-0.016, 0.68], [0.022, 0.65], [0.056, 0.56]];
  for (const [x, total] of layout) {
    const root = group(hand, [x, -0.015, 0.02]);
    root.rotation.z = x * 2.4;
    // three tapered segments with small joint balls
    let y = 0;
    let r = 0.010;
    for (let s = 0; s < 3; s += 1) {
      const segLen = total * (0.38 - s * 0.04);
      cyl(root, r, r * 0.72, segLen, handMat, [0, y - segLen / 2, 0], [0, 0, 0], 8);
      if (s < 2) ball(root, r * 0.9, handMat, [0, y - segLen, 0], null, 8);
      y -= segLen;
      r *= 0.78;
    }
    const tip = group(root, [0, y, 0]);
    add(tip, new THREE.ConeGeometry(r * 1.1, total * 0.22, 8), handMat, [0, -total * 0.11, 0], [Math.PI, 0, 0]);
    fingers.push({ root, tip });
  }
  const thumb = group(hand, [-side * 0.062, 0.01, 0]);
  thumb.rotation.z = -side * 0.75;
  add(thumb, new THREE.ConeGeometry(0.012, 0.28, 8), handMat, [0, -0.14, 0], [Math.PI, 0, 0]);
  return { hand, fingers };
}

export function makeCreature() {
  const root = new THREE.Group();
  const body = group(root); // bobs and leans
  const hips = group(body, [0, 0.34, 0]);

  // torso: a small porcelain pear
  const torsoGeo = new THREE.SphereGeometry(0.29, 32, 24);
  const pos = torsoGeo.attributes.position;
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i) / 0.29;
    const widen = 1 - 0.18 * Math.max(0, y);
    pos.setX(i, pos.getX(i) * widen);
    pos.setZ(i, pos.getZ(i) * widen * 0.9);
  }
  torsoGeo.computeVertexNormals();
  const torso = group(hips, [0, 0.2, 0]);
  add(torso, torsoGeo, porcelain).scale.y = 1.2;

  // vest: an open-fronted shell with lapels, buttons and stitching
  const vestProfile = [[0.285, -0.13], [0.3, -0.02], [0.29, 0.1], [0.252, 0.2], [0.17, 0.29], [0.1, 0.32]].map(([x, y]) => new THREE.Vector2(x * 1.035, y));
  const shell = add(torso, new THREE.LatheGeometry(vestProfile, 40, 0.09, Math.PI * 2 - 0.18), vest);
  shell.scale.z = 0.93;
  for (const side of [-1, 1]) {
    const lapel = add(torso, new THREE.ConeGeometry(0.07, 0.17, 3), vest, [side * 0.08, 0.23, 0.215], [-0.5, side * 0.3, Math.PI + side * 0.45]);
    lapel.scale.z = 0.22;
    for (let i = 0; i < 9; i += 1) {
      const a = side * (0.5 + i * 0.28);
      add(torso, new THREE.BoxGeometry(0.028, 0.006, 0.006), thread, [Math.sin(a) * 0.297, -0.105, Math.cos(a) * 0.276], [0, a, 0]);
    }
  }
  for (const [y, z] of [[0.06, 0.29], [-0.045, 0.288]]) { // two buttons, as in the reference
    ball(torso, 0.025, button, [0.028, y, z], [1, 1, 0.5], 12);
    torus(torso, 0.026, 0.004, thread, [0.028, y, z + 0.008]);
  }

  // stubby legs
  const legs = [-1, 1].map((side) => {
    const leg = group(hips, [side * 0.12, 0.03, 0.02]);
    add(leg, new THREE.CapsuleGeometry(0.095, 0.17, 6, 16), porcelain, [0, -0.17, 0]);
    ball(leg, 0.098, porcelain, [0, -0.28, 0.025], [1, 0.62, 1.2], 16);
    return leg;
  });

  // head
  const neck = group(hips, [0, 0.5, 0]);
  const head = group(neck, [0, 0.4, 0.03]);
  const skull = ball(head, 0.5, porcelain, [0, 0, 0], [1.04, 0.97, 0.98], 64);

  const ears = [-1, 1].map((side) => {
    const ear = group(head, [side * 0.4, 0.38, -0.02]);
    ear.rotation.set(0, side * 0.28, -side * 0.7);
    const disc = add(ear, new THREE.CylinderGeometry(0.165, 0.165, 0.065, 32), porcelain, [0, 0.055, 0], [Math.PI / 2, 0, 0]);
    disc.material = felt;
    torus(ear, 0.165, 0.03, felt, [0, 0.055, 0]);
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2;
      add(ear, new THREE.BoxGeometry(0.009, 0.034, 0.008), thread, [Math.cos(a) * 0.136, 0.055 + Math.sin(a) * 0.136, 0.04], [0, 0, a - Math.PI / 2 + 0.25]);
    }
    for (let i = -1; i <= 1; i += 1) { // cross stitches where the ear is sewn on
      for (const r of [0.7, -0.7]) add(ear, new THREE.BoxGeometry(0.008, 0.05, 0.008), thread, [i * 0.055, -0.04 - Math.abs(i) * 0.012, 0.055], [0, 0, r]);
    }
    return ear;
  });

  const eyes = [-1, 1].map((side) => {
    const dir = new THREE.Vector3(side * 0.225, -0.1, 0.438).normalize();
    const socket = group(head, [dir.x * 0.452, dir.y * 0.43, dir.z * 0.42]);
    socket.scale.setScalar(1.3);
    socket.rotation.set(0.1, side * 0.34, 0);
    const eyeball = ball(socket, 0.112, eyeMat, [0, 0, 0], [1, 1.04, 0.72], 40);
    // lids are caps that swing down over the eye
    const lidGeo = new THREE.SphereGeometry(0.121, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    const lidHolder = group(socket);
    lidHolder.scale.set(1.01, 1.05, 0.8);
    const upper = add(lidHolder, lidGeo, porcelain, [0, 0, 0], [-0.75, 0, 0], false);
    const lower = add(lidHolder, lidGeo, porcelain, [0, 0, 0], [Math.PI + 0.62, 0, 0], false);
    torus(socket, 0.112, 0.026, porcelain, [0, -0.002, 0.012]).scale.set(1, 1.04, 0.8);
    // catchlight, so the eyes always look alive
    const spark = add(socket, new THREE.SphereGeometry(0.017, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }), [-0.032, 0.036, 0.083], [0, 0, 0], false);
    return { eyeball, upper, lower, spark };
  });

  ball(head, 0.032, porcelain, [0, -0.15, 0.468], [1, 0.75, 0.7], 12);
  const mouth = ball(head, 0.024, mouthMat, [0.02, -0.25, 0.432], [1.35, 0.32, 0.4], 16);
  // expressive face (Dec 25): big brows, blush cheeks, grin/frown arc —
  // sized to read at Follow distance, driven by expression.js data
  const browMat = std(0xb3a090, { rough: 0.85 });
  const brows = [-1, 1].map((side) => {
    const brow = group(head, [side * 0.215, 0.115, 0.452]);
    const bar = add(brow, new THREE.CapsuleGeometry(0.017, 0.13, 4, 10), browMat, [0, 0, 0], [0, side * 0.32, Math.PI / 2]);
    bar.scale.z = 0.55;
    return brow;
  });
  const cheekMat = new THREE.MeshStandardMaterial({ color: 0xe0a08e, roughness: 0.9, transparent: true, opacity: 0.1 });
  const cheeks = [-1, 1].map((side) => {
    const cheek = ball(head, 0.085, cheekMat, [side * 0.305, -0.19, 0.375], [1, 0.72, 0.35], 16);
    cheek.rotation.y = side * 0.55;
    return cheek;
  });
  const mouthArc = add(head, new THREE.TorusGeometry(0.085, 0.016, 8, 24, Math.PI * 0.85), mouthMat, [0, -0.225, 0.452], [0, 0, Math.PI * 1.075], false);
  mouthArc.scale.set(1, 0.75, 0.5);
  const drool = add(head, new THREE.CapsuleGeometry(0.011, 0.06, 4, 10), new THREE.MeshPhysicalMaterial({ color: 0xcfe6ee, roughness: 0.05, transparent: true, opacity: 0.7, clearcoat: 1 }), [0.026, -0.285, 0.43], [0.25, 0, 0.15], false);
  drool.visible = false;

  // long thin arms, solved each frame from shoulder, elbow and hand targets
  const arms = [-1, 1].map((side) => {
    const shoulder = new THREE.Vector3(side * 0.24, 0.35, 0);
    ball(hips, 0.066, porcelain, shoulder.toArray(), null, 14);
    const upper = segment(hips, 0.036, 0.022, std(0xffffff, { map: armTexture, rough: 0.45 }), 0, 0.5);
    const lower = segment(hips, 0.022, 0.015, upper.material, 0.5, 1);
    const elbowBall = ball(hips, 0.028, std(0x4a4541, { rough: 0.5 }), [0, 0, 0], null, 12);
    // a few fine dark hairs along the lower arm
    for (let i = 0; i < 7; i += 1) {
      const hair = add(hips, new THREE.CylinderGeometry(0.0012, 0.0006, 0.045 + Math.random() * 0.03, 4), handMat, [0, 0, 0]);
      hair.userData.hair = true;
      hair.userData.side = side;
      hair.userData.t = i / 7;
    }
    const { hand, fingers } = makeHand(hips, side);
    return {
      side, shoulder, upper, lower, elbowBall, hand, fingers,
      hairs: hips.children.filter(c => c.userData.hair && c.userData.side === side),
      elbow: new THREE.Vector3(side * 0.5, 0.05, 0), wrist: new THREE.Vector3(side * 0.52, -0.2, 0.1),
    };
  });

  // a tiny book, for reading
  const heldBook = group(hips, [0, 0.1, 0.52]);
  heldBook.rotation.x = -0.75;
  const cover = std(0x7a4f2c, { map: TEX.wood, rough: 0.8 });
  for (const side of [-1, 1]) {
    const half = group(heldBook);
    half.rotation.z = side * 0.22;
    add(half, new THREE.BoxGeometry(0.28, 0.025, 0.36), cover, [side * 0.145, -0.012, 0]);
    add(half, new THREE.BoxGeometry(0.26, 0.04, 0.33), std(0xffffff, { map: TEX.page }), [side * 0.135, 0.018, 0]);
  }
  heldBook.visible = false;

  // his tools, one per kind of work; the grip is at the origin, the business
  // end points +z so the wrist can aim it at the workpiece
  const tool = group(hips, [0.2, 0, 0.55]);
  const tools = {};
  {
    const driver = group(tool);
    cyl(driver, 0.025, 0.028, 0.11, std(0x7a2f1f), [0, 0, 0.03], [Math.PI / 2, 0, 0]);
    cyl(driver, 0.009, 0.009, 0.16, std(0xaaaaaa, { metal: 0.9, rough: 0.3 }), [0, 0, 0.16], [Math.PI / 2, 0, 0]);
    tools.driver = driver;
    const hammer = group(tool);
    cyl(hammer, 0.014, 0.017, 0.2, std(0x8a6a44, { map: TEX.wood, rough: 0.7 }), [0, 0, 0.1], [Math.PI / 2, 0, 0]);
    rbox(hammer, 0.052, 0.052, 0.1, std(0x3a3f46, { metal: 0.85, rough: 0.35 }), [0, 0.005, 0.215], [0, 0, 0], 0.008);
    box(hammer, 0.014, 0.034, 0.055, std(0x3a3f46, { metal: 0.85, rough: 0.35 }), [0, 0.024, 0.165], [0.5, 0, 0]);
    tools.hammer = hammer;
    const saw = group(tool);
    box(saw, 0.014, 0.11, 0.26, std(0xd6dae0, { metal: 0.9, rough: 0.2 }), [0, -0.015, 0.17]);
    for (let i = 0; i < 9; i += 1) box(saw, 0.01, 0.02, 0.016, std(0xa8acb2, { metal: 0.9, rough: 0.3 }), [0, -0.07, 0.07 + i * 0.026]);
    rbox(saw, 0.034, 0.09, 0.075, std(0x6a4326, { map: TEX.wood, rough: 0.6 }), [0, 0, 0.02], [0, 0, 0], 0.01);
    tools.saw = saw;
    const brush = group(tool);
    cyl(brush, 0.011, 0.013, 0.11, std(0x8a6a44, { map: TEX.wood, rough: 0.7 }), [0, 0, 0.05], [Math.PI / 2, 0, 0]);
    cyl(brush, 0.014, 0.014, 0.03, std(0xb9bcc2, { metal: 0.9, rough: 0.3 }), [0, 0, 0.12], [Math.PI / 2, 0, 0]);
    const bristles = add(brush, new THREE.ConeGeometry(0.016, 0.05, 10), std(0xd8c8a8, { rough: 0.9 }), [0, 0, 0.16], [Math.PI / 2, 0, 0]);
    bristles.scale.y = 0.6;
    ball(brush, 0.009, std(0x9a3b34, { rough: 0.5 }), [0, 0, 0.185], [1, 0.7, 1], 8);
    tools.brush = brush;
    const chisel = group(tool);
    cyl(chisel, 0.02, 0.023, 0.09, std(0x8a6a44, { map: TEX.wood, rough: 0.7 }), [0, 0, 0.045], [Math.PI / 2, 0, 0]);
    cyl(chisel, 0.024, 0.024, 0.018, std(0xb9bcc2, { metal: 0.9, rough: 0.3 }), [0, 0, 0.1], [Math.PI / 2, 0, 0]);
    box(chisel, 0.03, 0.008, 0.13, std(0xd6dae0, { metal: 0.9, rough: 0.2 }), [0, 0, 0.17]);
    tools.chisel = chisel;
  }
  tool.scale.setScalar(1.45); // big enough to read from the bench camera
  tool.visible = false;

  // a paper parcel from the shops, carried home in both hands
  const parcel = group(hips, [0, 0.0, 0.44]);
  const kraft = std(0xa9825a, { rough: 0.95 });
  rbox(parcel, 0.36, 0.27, 0.26, kraft, [0, 0, 0], [0.06, 0.12, 0], 0.03);
  const twine = std(0x6a4a2c, { rough: 1 });
  box(parcel, 0.37, 0.02, 0.05, twine, [0, 0.01, 0]);
  box(parcel, 0.05, 0.02, 0.27, twine, [0, 0.01, 0]);
  box(parcel, 0.12, 0.08, 0.005, std(0xf3ead8, { rough: 0.9 }), [0.06, 0.03, 0.135], [0, 0, -0.08]);
  parcel.visible = false;

  root.traverse((o) => { if (o.isMesh && o !== mouth) o.castShadow = true; });
  skull.receiveShadow = false;

  const clock = { blink: 2, glance: 0, gx: 0, gy: 0 };
  const target = [new THREE.Vector3(), new THREE.Vector3()];
  const bend = [new THREE.Vector3(), new THREE.Vector3()];
  let gripState = null; // this frame's workGrip result, for placing the tool
  let diag = null; // bench diagnostics for the ?debugcam overlay: tool tip vs contact
  let prevPose = null; // to snap the hands onto the work the moment tinkering starts

  function arm(i, wrist, elbow) {
    target[i].set(...wrist);
    bend[i].set(...elbow);
  }

  // pose: 'idle' | 'walk' | 'sleep' | 'read' | 'tinker' | 'garden' | 'sit' | 'wave' | 'shiver'
  //       | 'browse' | 'write' | 'think' | 'examine' | 'look' | 'hop' | 'stretch'
  function update(dt, t, pose, { seated = false, work = null, carrying = false, expression = null } = {}) {
    const face = expression ?? expressionFor({ pose });
    const ease = 1 - Math.exp(-dt * 8);
    let lean = 0;
    let headX = Math.sin(t * 0.7) * 0.04;
    let headY = Math.sin(t * 0.37) * 0.14;
    let headZ = Math.sin(t * 0.53) * 0.04;
    let lids = 0;
    let bob = Math.sin(t * 2) * 0.006;
    let glanceY = 0; // where the eyes drift while the head stays put
    let legSwing = [0, 0];
    arm(0, [-0.58, -0.38, 0.12], [-0.62, 0.04, -0.04]);
    arm(1, [0.58, -0.38, 0.12], [0.62, 0.04, -0.04]);
    if (seated) legSwing = [-1.35 + Math.sin(t * 1.7) * 0.12, -1.35 + Math.sin(t * 1.7 + 2) * 0.12];

    if (pose === 'walk') {
      const s = Math.sin(t * 9);
      legSwing = [s * 0.75, -s * 0.75];
      bob = Math.abs(Math.cos(t * 9)) * 0.07;
      lean = 0.1;
      headZ = s * 0.06;
      arm(0, [-0.45, -0.14, 0.1 - s * 0.28], [-0.52, 0.1, -s * 0.12]);
      arm(1, [0.45, -0.14, 0.1 + s * 0.28], [0.52, 0.1, s * 0.12]);
    } else if (pose === 'read') {
      // eyes travel the lines, a page turns every few seconds, and now and then something lands
      const turn = Math.pow(Math.max(0, Math.sin(t * 0.7)), 14);
      const aha = Math.pow(Math.max(0, Math.sin(t * 0.23 + 2)), 8);
      headX = 0.3 + Math.sin(t * 0.8) * 0.02 - aha * 0.2 + turn * 0.04;
      headY = Math.sin(t * 1.15) * 0.13;
      lids = 0.14;
      glanceY = 0.08;
      arm(0, [-0.3, 0.1, 0.5], [-0.52, 0.06, 0.18]);
      arm(1, [0.3 - turn * 0.48, 0.1 + turn * 0.2, 0.5 + turn * 0.1], [0.52, 0.06, 0.18]);
    } else if (pose === 'browse') {
      // scanning spines: head up and sweeping, one long arm reaching for the high shelf
      const reach = Math.pow(Math.max(0, Math.sin(t * 0.45 + 1)), 6);
      headX = -0.18 + Math.sin(t * 0.6) * 0.06;
      headY = Math.sin(t * 0.5) * 0.5;
      headZ = Math.sin(t * 0.8) * 0.08;
      arm(0, [-0.34, -0.05, 0.42], [-0.54, 0.08, 0.14]);
      arm(1, [0.34 + Math.sin(t * 0.5) * 0.1, 0.12 + reach * 0.5, 0.4 + reach * 0.12], [0.56, 0.18, 0.12]);
    } else if (pose === 'write') {
      // scribble, scribble, then up comes the head while the next line arrives
      const thinking = (t % 7) > 5.4;
      lean = thinking ? 0.08 : 0.26;
      headX = thinking ? -0.05 : 0.34;
      headY = thinking ? Math.sin(t * 0.6) * 0.2 : Math.sin(t * 0.75) * 0.16;
      glanceY = thinking ? -0.12 : 0.08;
      if (thinking) {
        arm(1, [0.09, 0.5 + Math.sin(t * 3.1) * 0.012, 0.44], [0.54, 0.02, 0.22]); // fingers on chin
      } else {
        arm(1, [0.18 + Math.sin(t * 7.3) * 0.035, 0.03, 0.56 + Math.cos(t * 5.1) * 0.025], [0.5, 0.12, 0.22]);
      }
      arm(0, [-0.26, 0.04, 0.55], [-0.52, 0.1, 0.2]);
    } else if (pose === 'think') {
      // deep in thought (Dec 25): thin boney fingers on his chin,
      // tapping/stroking, gaze up and to the side
      const tap = Math.sin(t * 3.1) * 0.012;
      headX = -0.06 + Math.sin(t * 0.5) * 0.03;
      headY = 0.22 + Math.sin(t * 0.3) * 0.12;
      headZ = 0.18 + Math.sin(t * 0.4) * 0.04;
      glanceY = -0.2;
      bob = Math.sin(t * 0.8) * 0.01;
      arm(1, [0.09, 0.5 + tap, 0.44], [0.54, 0.02, 0.22]);
      arm(0, [-0.3, 0.02, 0.34], [-0.52, 0.04, 0.18]);
    } else if (pose === 'examine') {
      lean = 0.3;
      headX = 0.26;
      headY = Math.sin(t * 0.5) * 0.22;
      headZ = Math.sin(t * 0.65) * 0.16;
      bob = -0.03 + Math.sin(t * 1.4) * 0.008;
      arm(0, [-0.2, 0.14 + Math.sin(t * 0.9) * 0.02, 0.56], [-0.52, 0.12, 0.22]);
      arm(1, [0.26, 0.3 + Math.sin(t * 1.7) * 0.03, 0.44], [0.54, 0.16, 0.2]);
    } else if (pose === 'look') {
      headX = Math.sin(t * 0.23) * 0.12 - 0.04;
      headY = Math.sin(t * 0.42) * 0.62;
      headZ = Math.sin(t * 0.31) * 0.05;
      arm(0, [-0.44, -0.14, 0.16], [-0.52, 0.1, 0.0]);
      arm(1, [0.44, -0.14, 0.16], [0.52, 0.1, 0.0]);
    } else if (pose === 'hop') {
      const air = Math.abs(Math.sin(t * 6.2));
      bob = air * 0.17;
      legSwing = [0.45 * air, 0.45 * air];
      headZ = Math.sin(t * 6.2) * 0.1;
      headX = -0.12;
      arm(0, [-0.68, 0.55 + air * 0.15, 0.2], [-0.6, 0.3, 0.08]);
      arm(1, [0.68, 0.55 + air * 0.15, 0.2], [0.6, 0.3, 0.08]);
    } else if (pose === 'stretch') {
      lean = -0.09;
      headX = -0.24;
      headZ = Math.sin(t * 2) * 0.05;
      bob = 0.03 + Math.sin(t * 2) * 0.012;
      lids = 0.5;
      arm(0, [-0.4, 0.95, 0.05], [-0.42, 0.55, 0.02]);
      arm(1, [0.4, 0.95, 0.05], [0.42, 0.55, 0.02]);
    } else if (pose === 'tinker') {
      lean = 0.2;
      headX = 0.28;
      headY = Math.sin(t * 1.3) * 0.16;
      gripState = null;
      if (work?.contact) {
        // hands go to the workpiece: one holds it where the bench selection
        // says the piece can be held, the other works the tool. workGrip
        // places the wrist so the tool's business point lands on the
        // contact; raiseAboveBench then guarantees world-space clearance
        // over the benchtop for both wrists (the lean makes a hips-space
        // clamp depth-dependent, so it cannot promise that).
        const seatPos = root.position.toArray();
        const face = root.rotation.y;
        const leanNow = hips.rotation.x;
        const c = contactToHips(work.contact.toArray(), seatPos, face, leanNow);
        const h = contactToHips((work.hold ?? work.contact).toArray(), seatPos, face, leanNow);
        c[0] = Math.min(0.55, Math.max(-0.55, c[0]));
        c[1] = Math.min(1.05, Math.max(-0.1, c[1]));
        c[2] = Math.min(1.05, Math.max(0.25, c[2]));
        // the stroke runs tangent to the work surface: convert the bench
        // selection's world stroke direction into hips space
        let strokeHips = null;
        if (work.strokeDir) {
          const tip = contactToHips([work.contact.x + work.strokeDir[0], work.contact.y + work.strokeDir[1], work.contact.z + work.strokeDir[2]], seatPos, face, leanNow);
          const d = [tip[0] - c[0], tip[1] - c[1], tip[2] - c[2]];
          const l = Math.hypot(...d) || 1;
          strokeHips = d.map((x) => x / l);
        }
        const g = workGrip(c, h, work.tool, t, strokeHips, work.strokeAmp ?? null);
        gripState = g;
        headY = Math.min(0.3, Math.max(-0.3, c[0] * 0.55));
        headX = 0.3 + g.cycle.strike * 0.04 - (1 - g.cycle.env) * 0.12;
        headZ = (1 - g.cycle.env) * 0.07; // the inspecting tilt, between bursts
        const benchY = work.benchY ?? work.contact.y - 0.25;
        arm(1, raiseAboveBench(g.wrist, seatPos, face, leanNow, benchY, 0.035), [0.5, 0.12, 0.2]);
        arm(0, raiseAboveBench(g.hold, seatPos, face, leanNow, benchY, 0.055), [-0.5, 0.14, 0.22]);
      } else {
        // no workpiece handed over: still work at benchtop height, on the
        // bench's own clockwork, never down by his knees
        arm(0, [-0.24, 0.46, 0.56], [-0.5, 0.2, 0.24]);
        arm(1, [0.22 + Math.cos(t * 4.3) * 0.05, 0.48 + Math.sin(t * 9) * 0.02, 0.55], [0.5, 0.2, 0.24]);
      }
    } else if (pose === 'garden') {
      lean = 0.34;
      headX = 0.2;
      headY = Math.sin(t * 0.9) * 0.2;
      legSwing = [-0.5, 1.1];
      bob = -0.08;
      arm(0, [-0.3 + Math.sin(t * 2.2) * 0.08, -0.08 + Math.max(0, Math.sin(t * 2.2)) * 0.12, 0.62], [-0.55, 0.14, 0.25]);
      arm(1, [0.34, -0.14 + Math.sin(t * 1.4) * 0.04, 0.56], [0.55, 0.12, 0.2]);
    } else if (pose === 'sit') {
      headX = 0.18 + Math.sin(t * 0.5) * 0.12;
      headY = Math.sin(t * 0.31) * 0.45;
      arm(0, [-0.42, 0.24 + Math.sin(t * 0.9) * 0.05, 0.46], [-0.52, 0.06, 0.16]);
      arm(1, [0.46, -0.05, 0.1], [0.55, 0.12, -0.08]);
    } else if (pose === 'wave') {
      headX = -0.1;
      headY = 0;
      headZ = Math.sin(t * 4) * 0.12;
      arm(1, [0.74 + Math.sin(t * 11) * 0.14, 0.72, 0.16], [0.64, 0.34, 0.04]);
    } else if (pose === 'shiver') {
      headZ = Math.sin(t * 38) * 0.012;
      arm(0, [0.1, 0.12, 0.34], [-0.46, 0.08, 0.2]);
      arm(1, [-0.1, 0.2, 0.37], [0.46, 0.1, 0.22]);
    } else if (pose === 'sleep') {
      headX = -0.08 + Math.sin(t * 1.1) * 0.025;
      headY = 0.22;
      headZ = 0.2;
      lids = 1;
      bob = Math.sin(t * 1.1) * 0.012;
      legSwing = [0, 0];
      arm(0, [-0.18, 0.02, 0.4], [-0.5, 0.2, 0.18]);
      arm(1, [0.66, -0.18, -0.22], [0.58, 0.2, -0.04]);
    }

    // carrying a parcel home: both hands cradle it, whatever the stroll
    parcel.visible = carrying && pose !== 'sleep';
    if (parcel.visible && ['walk', 'idle', 'look', 'browse', 'examine'].includes(pose)) {
      const sway = pose === 'walk' ? Math.sin(t * 9) * 0.012 : Math.sin(t * 1.4) * 0.006;
      arm(0, [-0.2, -0.06 + sway, 0.42], [-0.52, 0.08, 0.2]);
      arm(1, [0.2, -0.06 - sway, 0.42], [0.52, 0.08, 0.2]);
      parcel.position.y = sway * 0.6;
    }

    clock.blink -= dt;
    if (clock.blink < 0) clock.blink = between(2, 5.5, Math.random);
    if (clock.blink < 0.13) lids = 1;
    clock.glance -= dt;
    if (clock.glance < 0) {
      clock.glance = between(0.8, 3, Math.random);
      clock.gx = between(-0.18, 0.18, Math.random);
      clock.gy = between(-0.1, 0.14, Math.random);
    }

    body.position.y += (bob - body.position.y) * ease;
    hips.rotation.x += (lean - hips.rotation.x) * ease;
    neck.rotation.x += (headX - neck.rotation.x) * ease * 0.6;
    neck.rotation.y += (headY - neck.rotation.y) * ease * 0.6;
    neck.rotation.z += ((headZ + face.tilt) - neck.rotation.z) * ease * 0.6;
    torso.scale.y = 1 + Math.sin(t * (pose === 'sleep' ? 1.1 : 2.1)) * 0.018;
    legs.forEach((leg, i) => { leg.rotation.x += (legSwing[i] - leg.rotation.x) * (pose === 'walk' ? 1 : ease); });
    ears.forEach((ear, i) => { ear.rotation.x = Math.max(0, Math.sin(t * 1.3 + i * 2.4) - 0.93) * 3; });

    // face from expression data, smoothed; blink still overrides lids,
    // pose micro-motion (sleep breath, wave grin) rides on top
    const faceLids = Math.max(lids, face.lid);
    brows.forEach((brow, i) => {
      const side = i === 0 ? -1 : 1;
      const asym = face.name === 'puzzled' || face.name === 'mischievous' ? (side > 0 ? 0.09 : -0.05) : 0;
      brow.position.y += ((0.115 + face.brow[0] * 0.055 + asym) - brow.position.y) * ease;
      brow.rotation.z += ((side * face.brow[1] * 0.42) - brow.rotation.z) * ease;
    });
    cheekMat.opacity += ((0.08 + face.cheek * 0.5) - cheekMat.opacity) * ease;
    cheeks.forEach((cheek) => { const s = 0.8 + face.cheek * 0.45; cheek.scale.set(s, s * 0.72, 0.35); });
    for (const eye of eyes) {
      eye.upper.rotation.x += ((faceLids >= 1 ? Math.PI * 0.5 : -0.75 + faceLids * 1.6) - eye.upper.rotation.x) * Math.min(1, dt * 28);
      eye.lower.rotation.x += ((faceLids >= 1 ? Math.PI * 0.62 : Math.PI + 0.62) - eye.lower.rotation.x) * Math.min(1, dt * 28);
      eye.eyeball.rotation.y += ((clock.gx + face.gaze[0]) - eye.eyeball.rotation.y) * ease;
      eye.eyeball.rotation.x += ((clock.gy + glanceY + face.gaze[1]) - eye.eyeball.rotation.x) * ease;
      eye.eyeball.scale.set(face.eye, face.eye * 1.04, 0.72);
      eye.spark.visible = faceLids < 0.9;
    }
    drool.visible = pose === 'sleep';
    drool.scale.y = 0.8 + (Math.sin(t * 1.1) + 1) * 0.3;
    const open = pose === 'sleep' ? 1 + Math.max(0, Math.sin(t * 1.1)) * 0.8
      : pose === 'wave' || pose === 'hop' ? 1.8 + Math.sin(t * 14) * 0.6
      : pose === 'stretch' ? 1.4 : face.mouth[1];
    mouth.scale.x += ((1.2 * face.mouth[0]) - mouth.scale.x) * ease;
    mouth.scale.y += (open - mouth.scale.y) * ease;
    mouth.position.x += ((face.mouth[3] * 0.035) - mouth.position.x) * ease;
    mouth.rotation.z += ((face.mouth[3] * 0.35) - mouth.rotation.z) * ease;
    // grin/frown arc: curve flips it, width follows the mouth
    const curve = face.mouth[2];
    mouthArc.visible = Math.abs(curve) > 0.18 && open < 1.35;
    mouthArc.rotation.z = curve >= 0 ? Math.PI * 1.075 : Math.PI * 0.075;
    mouthArc.position.y = curve >= 0 ? -0.2 : -0.27;
    mouthArc.scale.set(face.mouth[0], 0.55 + Math.abs(curve) * 0.45, 0.5);

    for (const a of arms) {
      const i = a.side < 0 ? 0 : 1;
      // the first frame of bench work, the hands are already on the work —
      // no drifting up from his lap while the tool waits
      const snap = pose === 'tinker' && work && prevPose !== 'tinker';
      const k = snap ? 1 : pose === 'tinker' ? Math.min(1, dt * 30) : pose === 'walk' || pose === 'wave' ? Math.min(1, dt * 22) : ease;
      a.wrist.lerp(target[i], k);
      a.elbow.lerp(bend[i], k);
      place(a.upper, a.shoulder, a.elbow);
      place(a.lower, a.elbow, a.wrist);
      a.elbowBall.position.copy(a.elbow);
      // lay the fine hairs along the lower arm
      for (const hair of a.hairs ?? []) {
        const t = hair.userData.t ?? 0.5;
        const p = a.elbow.clone().lerp(a.wrist, 0.25 + t * 0.6);
        hair.position.copy(p);
        const dir = a.wrist.clone().sub(a.elbow).normalize();
        const side = new THREE.Vector3(dir.z, 0, -dir.x).normalize();
        hair.position.addScaledVector(side, (t - 0.5) * 0.018);
        hair.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), side);
      }
      a.hand.position.copy(a.wrist);
      a.hand.rotation.x = (pose === 'think' || pose === 'write') && i === 1 ? -2.25 : pose === 'tinker' && work ? (i === 1 ? -1.05 : -0.95) : pose === 'read' || pose === 'tinker' || pose === 'garden' ? -0.9 : pose === 'wave' ? Math.PI : -0.1;
      a.fingers.forEach((f, n) => {
        // at the bench the fingers close on the handle and on the workpiece
        const curl = (pose === 'think' || pose === 'write') && i === 1
          ? 0.85 + Math.sin(t * 3.1 + n * 0.9) * 0.22 // boney fingers tapping his chin
          : pose === 'tinker' && work
          ? (i === 1 ? 0.62 : 0.55) + Math.sin(t * 2 + n) * 0.04
          : 0.35 + Math.sin(t * (pose === 'tinker' ? 7 : 1.2) + n * 1.1 + i) * (pose === 'tinker' ? 0.28 : 0.07);
        f.root.rotation.x = -curl * 0.5;
        f.tip.rotation.x = -curl;
      });
    }
    heldBook.visible = pose === 'read' || pose === 'browse';
    diag = null;
    tool.visible = pose === 'tinker';
    if (tool.visible) {
      const kind = work?.tool ?? 'driver';
      for (const [name, gTool] of Object.entries(tools)) gTool.visible = name === kind;
      if (work && gripState) {
        // gripped in the working hand at the wrist, oriented by the shared
        // work-tool rotation so the business point meets the contact the
        // grip math aimed at; the cycle swings it from there
        const { axis, angle } = workToolOrientation();
        tool.position.copy(arms[1].wrist);
        tool.quaternion.setFromAxisAngle(new THREE.Vector3(...axis), angle);
        const cyc = gripState.cycle;
        if (kind === 'hammer') tool.rotateX(-cyc.lift * 0.45);
        // no extra brush tilt: workGrip aims the bristle tip by the shared
        // orientation alone, and an unmodelled rotateX parked it 0.03 off
        // the surface (bench round 4). The sweep roll is about the tool's
        // own axis, so the tip stays put.
        else if (kind === 'brush') tool.rotateZ(cyc.sweep * 2);
        else if (kind === 'chisel') tool.rotateZ(cyc.stroke * 0.8);
        else tool.rotateZ(cyc.twist);
        // where the business point actually is this frame, for the overlay
        const tipLocal = new THREE.Vector3(...(TOOL_TIP_LOCAL[kind] ?? [0, 0, 0.3])).applyQuaternion(tool.quaternion);
        const tipHips = [tool.position.x + tipLocal.x, tool.position.y + tipLocal.y, tool.position.z + tipLocal.z];
        const tipWorld = hipsToWorld(tipHips, root.position.toArray(), root.rotation.y, hips.rotation.x);
        diag = {
          tool: kind,
          tipWorld,
          contact: work.contact.toArray(),
          tipDist: Math.hypot(tipWorld[0] - work.contact.x, tipWorld[1] - work.contact.y, tipWorld[2] - work.contact.z),
          strike: cyc.strike,
          env: cyc.env,
          phase: ((t % 4.6) + 4.6) % 4.6,
          strokeAmp: work.strokeAmp ?? null,
        };
      } else {
        tool.position.copy(arms[1].wrist).add(new THREE.Vector3(-0.02, -0.03, 0.03));
        tool.rotation.set(-0.3 + Math.sin(t * 9) * 0.08, 0, 0);
      }
    }
    prevPose = pose;
  }

  return { root, head, update, workDiag: () => diag };
}
