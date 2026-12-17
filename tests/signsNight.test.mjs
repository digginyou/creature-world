import test from 'node:test';
import assert from 'node:assert/strict';
import { SHOPS, SHOP_IDS, SIGN_AT, SIGN_STYLE, SIGN_BACKING, GLASSHOUSE, roofSlopeY, signWorld, signLampWorld, APRON, apronAlpha } from '../site/js/shopData.js';
import { SNOW_BLEND_GLSL } from '../site/js/terrain.js';
import { puffState, puffRadius, PUFFS } from '../site/js/smokePath.js';

// The signs cleared the status card but could not be read after dark:
// the emissive tint was so dark the letters barely glowed, and the only
// nearby light sat behind each sign's face. These tests hold the night
// legibility numbers, the smoke's path past the glasshouse sign, the
// plaza apron's feathered edge, and the snow blend that keeps the
// ground reading as ground.

const luma = (hex) => {
  const r = ((hex >> 16) & 255) / 255;
  const g = ((hex >> 8) & 255) / 255;
  const b = (hex & 255) / 255;
  return 0.299 * r + 0.587 * g + 0.114 * b;
};
const hexLuma = (css) => luma(parseInt(css.slice(1), 16));

test('the sign letters glow bright against their boards at night', () => {
  // the sign material rides the pane curve in main.js:
  // emissiveIntensity = 0.12 + night * 1.2, so 1.32 after dark
  const nightIntensity = 0.12 + 1.2;
  const letterGlow = nightIntensity * luma(SIGN_STYLE.emissive) * hexLuma('#fff6e2');
  assert.ok(letterGlow >= 1.0, `letters glow at ${letterGlow.toFixed(2)} after dark`);
  for (const id of SHOP_IDS) {
    const boardGlow = nightIntensity * luma(SIGN_STYLE.emissive) * hexLuma(SHOPS[id].sign);
    assert.ok(boardGlow <= 0.3, `${id}: board stays dark (${boardGlow.toFixed(2)})`);
    assert.ok(letterGlow / boardGlow >= 4, `${id}: letter-to-board contrast ${(letterGlow / boardGlow).toFixed(1)}x`);
  }
});

test('each sign lamp sits in front of the face and washes it', () => {
  for (const id of SHOP_IDS) {
    const c = signWorld(id);
    const lamp = signLampWorld(id);
    // in front of the face (north of it) and above its centre
    assert.ok(lamp[2] < c[2] - 0.3, `${id}: lamp stands out from the face`);
    assert.ok(lamp[1] > c[1], `${id}: lamp hangs above the sign centre`);
    const d = Math.hypot(lamp[0] - c[0], lamp[1] - c[1], lamp[2] - c[2]);
    const irradiance = SIGN_STYLE.lampBase / d ** SIGN_STYLE.lampDecay;
    assert.ok(irradiance >= 1.0, `${id}: lamp washes the face at ${irradiance.toFixed(2)}`);
    // the face points north (0,0,-1); the lamp must be well inside its
    // hemisphere or the wash misses the lettering
    const facing = (c[2] - lamp[2]) / d;
    assert.ok(facing >= 0.4, `${id}: lamp faces the sign squarely (${facing.toFixed(2)})`);
    assert.ok(d < SIGN_STYLE.lampDist, `${id}: sign centre inside the lamp's reach`);
  }
});

test('the lettering fits its board and stays large', () => {
  const aspectErr = Math.abs(SIGN_STYLE.canvasW / SIGN_STYLE.canvasH - SIGN_STYLE.boardW / SIGN_STYLE.boardH);
  assert.ok(aspectErr < 0.3, `canvas matches the board's shape (${aspectErr.toFixed(2)})`);
  for (const id of SHOP_IDS) {
    // Georgia bold averages about half an em per character
    const nameW = SIGN_STYLE.namePx * 0.52 * SHOPS[id].name.length;
    const tradeW = SIGN_STYLE.tradePx * 0.5 * SHOPS[id].trade.length;
    assert.ok(nameW <= SIGN_STYLE.canvasW - 80, `${id}: name fits (${nameW.toFixed(0)} of ${SIGN_STYLE.canvasW})`);
    assert.ok(tradeW <= SIGN_STYLE.canvasW - 80, `${id}: trade line fits (${tradeW.toFixed(0)} of ${SIGN_STYLE.canvasW})`);
    assert.ok(SIGN_STYLE.namePx >= 100, `${id}: name lettering is large`);
  }
});

test('the glasshouse sign stands on a solid board, clear of its glass', () => {
  const s = SIGN_AT.garden;
  const boardFront = s.z + SIGN_BACKING.dz + SIGN_BACKING.t / 2;
  const boardBack = s.z + SIGN_BACKING.dz - SIGN_BACKING.t / 2;
  const signBack = s.z - 0.025;
  assert.ok(boardFront <= signBack, `backing board meets the sign's back (${boardFront.toFixed(3)} <= ${signBack})`);
  assert.ok(boardBack > GLASSHOUSE.glassZ + 0.15, `backing board stands proud of the glass plane (${boardBack.toFixed(3)} vs ${GLASSHOUSE.glassZ})`);
  // the board frames the whole lettering area with margin, so no
  // letter sits over glowing glass from the Shops camera
  assert.ok((SIGN_BACKING.w - SIGN_STYLE.boardW) / 2 >= 0.15, 'backing margins the lettering sideways');
  assert.ok((SIGN_BACKING.h - SIGN_STYLE.boardH) / 2 >= 0.12, 'backing margins the lettering top and bottom');
});

test('the glasshouse sign clears the roof slope that washed it out', () => {
  // the live failure: the sign mounted flat on the glass, and the
  // roof slope's glowing panes crossed its top half. The sign now
  // hangs on the eave with its whole backing in front of the
  // slope's front edge
  const s = SIGN_AT.garden;
  const boardBack = s.z + SIGN_BACKING.dz - SIGN_BACKING.t / 2;
  assert.ok(boardBack >= GLASSHOUSE.halfSpan,
    `backing back (${boardBack.toFixed(3)}) is in front of the slope's front edge (z=${GLASSHOUSE.halfSpan})`);
  // no point of the sign or backing intersects the slope surface:
  // at every z the backing occupies, the slope there is behind it
  for (const z of [boardBack, s.z + SIGN_BACKING.dz, s.z - 0.025, s.z + 0.025]) {
    assert.ok(z >= GLASSHOUSE.halfSpan || roofSlopeY(z) < s.y - SIGN_BACKING.h / 2,
      `sign geometry at z=${z.toFixed(3)} clear of the slope (slope y=${roofSlopeY(Math.min(z, GLASSHOUSE.halfSpan)).toFixed(2)})`);
  }
  // and the sign face itself stands clear of the glass panes it
  // used to sit on, with the lamp washing it (checked above)
  assert.ok(s.z - 0.025 > GLASSHOUSE.glassZ + 0.3, 'sign face well in front of the glass');
});

// ---- the smoke plume vs the Seed & Soil sign -------------------------------

const VIEW = { eye: [-3.7, 5.6, 10], look: [-3.7, 2.0, 25], fit: [7.4, 2.4] };
const FOV = 36;
const tanV = Math.tan((FOV * Math.PI) / 360);
function pulledEye(aspect) {
  const need = Math.max(VIEW.fit[0] / (tanV * aspect), VIEW.fit[1] / tanV);
  const dist = Math.hypot(VIEW.eye[0] - VIEW.look[0], VIEW.eye[1] - VIEW.look[1], VIEW.eye[2] - VIEW.look[2]);
  const narrow = Math.max(1, Math.min(4.5, need / dist));
  return VIEW.look.map((v, i) => v + (VIEW.eye[i] - v) * narrow);
}
function project(eye, look, aspect, p) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const fwd = norm(sub(look, eye));
  const right = norm(cross(fwd, [0, 1, 0]));
  const up = cross(right, fwd);
  const d = sub(p, eye);
  const zc = d[0] * fwd[0] + d[1] * fwd[1] + d[2] * fwd[2];
  return [
    (d[0] * right[0] + d[1] * right[1] + d[2] * right[2]) / (zc * tanV * aspect),
    (d[0] * up[0] + d[1] * up[1] + d[2] * up[2]) / (zc * tanV),
    zc,
  ];
}

test('the chimney smoke never hangs across the Seed & Soil sign', () => {
  const SCREENS = { phone: [390, 844], tablet: [1024, 768], desktop: [1920, 959] };
  for (const [label, aspect] of [['phone', 390 / 844], ['tablet', 4 / 3], ['desktop', 1920 / 959]]) {
    const eye = pulledEye(aspect);
    const [W, H] = SCREENS[label];
    const c = signWorld('garden');
    const pts = [];
    for (const dx of [-1.21, 1.21]) for (const dy of [-0.25, 0.25]) pts.push(project(eye, VIEW.look, aspect, [c[0] + dx, c[1] + dy, c[2]]));
    const rect = {
      left: Math.min(...pts.map((p) => ((p[0] + 1) / 2) * W)),
      right: Math.max(...pts.map((p) => ((p[0] + 1) / 2) * W)),
      top: Math.min(...pts.map((p) => ((1 - p[1]) / 2) * H)),
      bottom: Math.max(...pts.map((p) => ((1 - p[1]) / 2) * H)),
    };
    for (const drift of [0, 0.5, 1]) {
      for (let age = 0; age <= 1; age += 0.02) {
        for (let i = 0; i < PUFFS; i += 3) {
          for (const t of [0, 1.57, 3.14, 4.71]) {
            const s = puffState(age, drift, i, t);
            const [nx, ny, zc] = project(eye, VIEW.look, aspect, [s.x, s.y, s.z]);
            if (zc <= 0) continue; // behind the camera: not in the frame
            const px = ((nx + 1) / 2) * W;
            const py = ((1 - ny) / 2) * H;
            const radiusPx = (puffRadius(age, drift) / (zc * tanV)) * (H / 2);
            const dx = Math.max(rect.left - px, 0, px - rect.right);
            const dy = Math.max(rect.top - py, 0, py - rect.bottom);
            assert.ok(Math.hypot(dx, dy) > radiusPx,
              `${label}: puff at age ${age.toFixed(2)} drift ${drift} clears the sign (${Math.hypot(dx, dy).toFixed(1)}px vs radius ${radiusPx.toFixed(1)}px)`);
          }
        }
      }
    }
  }
});

// ---- the plaza apron and the snow ------------------------------------------

test('the plaza apron feathers into the meadow at every edge', () => {
  assert.equal(apronAlpha(APRON.cx, APRON.cz), 1, 'solid dirt at the plaza centre');
  assert.equal(apronAlpha(APRON.cx + APRON.w / 2, APRON.cz), 0, 'gone at the east edge');
  assert.equal(apronAlpha(APRON.cx - APRON.w / 2, APRON.cz), 0, 'gone at the west edge');
  assert.equal(apronAlpha(APRON.cx, APRON.cz + APRON.d / 2), 0, 'gone at the south edge');
  assert.equal(apronAlpha(APRON.cx, APRON.cz - APRON.d / 2), 0, 'gone at the north edge');
  assert.equal(apronAlpha(APRON.cx + APRON.w / 2 + 2, APRON.cz), 0, 'gone beyond the plane');
  // the falloff is gradual across the whole feather band, never a step
  let prev = 1;
  for (let d = 0; d <= APRON.feather; d += APRON.feather / 8) {
    const a = apronAlpha(APRON.cx + APRON.w / 2 - APRON.feather + d, APRON.cz);
    assert.ok(prev - a < 0.3, `alpha falls gradually (${prev.toFixed(2)} -> ${a.toFixed(2)})`);
    prev = a;
  }
  const mid = apronAlpha(APRON.cx + APRON.w / 2 - APRON.feather / 2, APRON.cz);
  assert.ok(mid > 0.3 && mid < 0.7, `mid-feather is half dirt (${mid.toFixed(2)})`);
});

test('snow keeps the ground texture instead of flattening it', () => {
  assert.ok(SNOW_BLEND_GLSL.includes('snowLuma'), 'snow blend reads the texture luminance');
  assert.ok(SNOW_BLEND_GLSL.includes('snowCol, uSnow'), 'snow colour is modulated before mixing');
  assert.ok(!SNOW_BLEND_GLSL.includes('vec3(0.64, 0.68, 0.76), uSnow'), 'no flat colour replaces the ground');
});
