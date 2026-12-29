// Coral-porcelain prototype style (2026-12-29): a bioluminescent
// porcelain-coral grade over the WORLD's materials only. Noodle
// himself is never touched (his subtree and his material objects
// are excluded), nothing is written to world state, and the whole
// look is one switch from gone:
//
//   ?style=coral   ephemeral override; remove the param, exact
//                  current look returns (unless the visitor also
//                  turned the Menu toggle on, see below)
//   Menu toggle    persists in localStorage ('cw-style'); toggling
//                  clears any ?style= param so the toggle is the
//                  single source of truth from then on, and
//                  toggling off restores the exact current look
//   default        OFF. No param + no stored choice = untouched.
//   ?photo=1       coral ONLY if ?style=coral is explicitly in the
//                  photo URL; a stored toggle never leaks into
//                  photos, so default photos are unchanged.
//
// How it works: on enable, every world material's colour/emissive
// is snapshotted, then remapped into the coral palette. On
// disable the snapshot is restored verbatim (main.js also calls
// refresh() so sky/fog/snow-tint state re-applies exactly).
// refresh() suspends/resumes around sky.apply so seasonal snow
// tinting always works on classic colours and coral re-derives
// from the fresh base instead of fighting it.
import * as THREE from 'three';

export const CORAL_STORAGE_KEY = 'cw-style';

// Pure precedence rule, exported for tests.
// params: URLSearchParams; stored: localStorage value or null.
export function resolveCoralStyle(params, stored) {
  if (params.has('photo')) return params.get('style') === 'coral';
  const style = params.get('style');
  if (style === 'coral') return true;
  if (style === 'off' || style === 'classic') return false;
  return stored === 'coral';
}

export function storedCoralStyle() {
  try { return localStorage.getItem(CORAL_STORAGE_KEY); } catch { return null; }
}

// The Menu toggle: persist the choice and drop any ?style= param
// (without reloading) so toggle-off alone always reverts fully.
export function persistCoralStyle(on) {
  try { localStorage.setItem(CORAL_STORAGE_KEY, on ? 'coral' : 'off'); } catch { /* private mode: this visit only */ }
  try {
    const url = new URL(location.href);
    if (url.searchParams.has('style')) {
      url.searchParams.delete('style');
      history.replaceState(null, '', url.toString());
    }
  } catch { /* non-browser (tests): persistence is the storage write above */ }
}

const C = (hex) => new THREE.Color(hex);

// Porcelain-coral palette anchors.
const PORCELAIN = C(0xf2e3d5); // warm cream for neutrals
const BLUSH = C(0xf6c9b8); // pale coral for light neutrals
const CORAL = C(0xff7a66); // warm hues land here
const PEACH = C(0xffb38a);
const SEAFOAM = C(0x5fd4c0); // greens land here
const TEAL = C(0x1f7a8c); // blues land here
const VIOLET = C(0x6a5acd); // purples / deep accents
const GLOW_CYAN = C(0x54f0e0);
const GLOW_CORAL = C(0xff8a70);

function coralTarget(base) {
  const hsl = {};
  base.getHSL(hsl);
  if (hsl.s < 0.12) return hsl.l > 0.55 ? BLUSH : PORCELAIN;
  if (hsl.h >= 0.16 && hsl.h < 0.45) return SEAFOAM; // greens -> seafoam
  if (hsl.h >= 0.45 && hsl.h < 0.72) return TEAL; // blues -> deep teal
  if (hsl.h >= 0.72 && hsl.h < 0.9) return VIOLET; // purples stay violet
  return hsl.l > 0.55 ? PEACH : CORAL; // reds/oranges/yellows -> coral
}

function coralColor(base, material) {
  const out = base.clone().lerp(coralTarget(base), material.vertexColors ? 0.28 : material.map ? 0.38 : 0.52);
  // porcelain lift: pull extremes toward a glazed mid-lightness
  const hsl = {};
  out.getHSL(hsl);
  out.setHSL(hsl.h, Math.min(0.85, hsl.s * 1.12 + 0.04), hsl.l + (Math.max(0.26, Math.min(0.84, hsl.l)) - hsl.l) * 0.55);
  return out;
}

const hashOf = (material) => {
  let h = 0;
  for (const ch of material.uuid) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

// Cheap coral/mushroom accent props: 4 instanced meshes, visible
// only while coral is on, no collision (small, at cluster edges),
// no shadow casting. Positions sit beside known walkable spots
// (garden, grove, woods, park, plaza, library courtyard, park
// square) — verify visually before making coral a default.
function buildCoralProps() {
  const group = new THREE.Group();
  group.name = 'coral-props';
  group.visible = false;
  const clusters = [[4.8, -6.8], [9.5, -12.5], [-21, 5], [18.5, -4.5], [64, 37.5], [128.5, 62], [140, 62.5], [212, 79]];
  const spots = [];
  let seed = 1870;
  const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; };
  for (const [cx, cz] of clusters) {
    for (let i = 0; i < 7; i += 1) {
      const a = rnd() * Math.PI * 2;
      const r = 0.25 + rnd() * 0.85;
      spots.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, s: 0.55 + rnd() * 0.9, rot: rnd() * Math.PI * 2, kind: i % 3 });
    }
  }
  const dummy = new THREE.Object3D();
  const branchGeo = new THREE.CylinderGeometry(0.016, 0.05, 1, 6);
  branchGeo.translate(0, 0.5, 0);
  const stemGeo = new THREE.CylinderGeometry(0.035, 0.055, 0.34, 7);
  stemGeo.translate(0, 0.17, 0);
  const capGeo = new THREE.SphereGeometry(0.17, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2);
  capGeo.translate(0, 0.32, 0);
  const mats = {
    coral: new THREE.MeshStandardMaterial({ color: 0xff8a70, emissive: 0xff6a50, emissiveIntensity: 0.4, roughness: 0.55 }),
    teal: new THREE.MeshStandardMaterial({ color: 0x54d8c8, emissive: 0x2ec8b8, emissiveIntensity: 0.4, roughness: 0.55 }),
    stem: new THREE.MeshStandardMaterial({ color: 0xf2e3d5, emissive: 0x8a6a58, emissiveIntensity: 0.12, roughness: 0.7 }),
    cap: new THREE.MeshStandardMaterial({ color: 0xc86aff, emissive: 0x9a4aff, emissiveIntensity: 0.45, roughness: 0.5 }),
  };
  const byKind = [[], [], []];
  for (const spot of spots) byKind[spot.kind].push(spot);
  const addInstances = (geo, mat, list, lean) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    list.forEach((spot, i) => {
      dummy.position.set(spot.x, 0, spot.z);
      dummy.rotation.set(lean ? (rnd() - 0.5) * 0.5 : 0, spot.rot, lean ? (rnd() - 0.5) * 0.5 : 0);
      dummy.scale.setScalar(spot.s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.count = list.length;
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  };
  addInstances(branchGeo, mats.coral, byKind[0], true);
  addInstances(branchGeo, mats.teal, byKind[1], true);
  addInstances(stemGeo, mats.stem, byKind[2], false);
  addInstances(capGeo, mats.cap, byKind[2], false);
  group.userData.mats = mats;
  return group;
}

// sky: makeSky() return ({ sun, hemi, ... }); grade/bloom may be
// null on Low (plain renderer) — coral still works without them,
// it just loses the post grade. exclude: roots never restyled
// (Noodle). Returns the controller main.js drives.
export function createCoralStyle({ scene, sky, grade = null, bloom = null, exclude = [] }) {
  const props = buildCoralProps();
  scene.add(props);

  let enabled = false;
  let suspended = false;
  let records = []; // { material, color, emissive, emissiveIntensity, roughness, glow }
  let skyBase = null; // { top, bottom, fog, sun, hemi } clones
  let bloomBase = null;

  const excludedMaterials = () => {
    const set = new Set();
    for (const root of exclude) {
      root?.traverse((o) => {
        for (const m of (Array.isArray(o.material) ? o.material : o.material ? [o.material] : [])) set.add(m);
      });
    }
    return set;
  };

  const dome = () => {
    let found = null;
    scene.traverse((o) => {
      if (!found && o.material?.isShaderMaterial && o.material.uniforms?.top && o.material.uniforms?.bottom) found = o;
    });
    return found;
  };

  function captureSkyBase() {
    const d = dome();
    skyBase = {
      dome: d,
      top: d?.material.uniforms.top.value.clone() ?? null,
      bottom: d?.material.uniforms.bottom.value.clone() ?? null,
      fog: scene.fog?.color.clone() ?? null,
      sun: sky?.sun?.color.clone() ?? null,
      hemi: sky?.hemi?.color.clone() ?? null,
      hemiGround: sky?.hemi?.groundColor.clone() ?? null,
    };
  }

  function restoreSkyBase() {
    if (!skyBase) return;
    if (skyBase.dome && skyBase.top) skyBase.dome.material.uniforms.top.value.copy(skyBase.top);
    if (skyBase.dome && skyBase.bottom) skyBase.dome.material.uniforms.bottom.value.copy(skyBase.bottom);
    if (scene.fog && skyBase.fog) scene.fog.color.copy(skyBase.fog);
    if (sky?.sun && skyBase.sun) sky.sun.color.copy(skyBase.sun);
    if (sky?.hemi && skyBase.hemi) sky.hemi.color.copy(skyBase.hemi);
    if (sky?.hemi && skyBase.hemiGround) sky.hemi.groundColor.copy(skyBase.hemiGround);
    skyBase = null;
  }

  function captureAndApply() {
    captureSkyBase();
    const skip = excludedMaterials();
    const seen = new Set();
    records = [];
    scene.traverse((o) => {
      if (o === props || props.children.includes(o)) return;
      if (o.isSprite || o.isPoints || o.isLine) return; // moon/flames/snow/rain untouched
      for (const material of (Array.isArray(o.material) ? o.material : o.material ? [o.material] : [])) {
        if (seen.has(material) || skip.has(material)) continue;
        seen.add(material);
        if (!material.color?.isColor || material.isShaderMaterial) continue;
        const record = {
          material,
          color: material.color.clone(),
          emissive: material.emissive?.isColor ? material.emissive.clone() : null,
          emissiveIntensity: material.emissiveIntensity ?? null,
          roughness: material.roughness ?? null,
          glow: 0.045,
        };
        material.color.copy(coralColor(record.color, material));
        if (record.emissive) {
          const wasAccent = record.emissiveIntensity > 0.05
            && (record.emissive.r + record.emissive.g + record.emissive.b) > 0.03;
          record.glow = wasAccent ? 0.32 : 0.045;
          const glowColor = hashOf(material) % 2 ? GLOW_CYAN : GLOW_CORAL;
          material.emissive.copy(wasAccent ? record.emissive.clone().lerp(glowColor, 0.45) : material.color.clone().lerp(glowColor, 0.35));
        }
        // glazed porcelain: smoother than the classic matte world
        if (record.roughness !== null) material.roughness = Math.max(0.32, record.roughness * 0.72);
        records.push(record);
      }
    });
    if (bloom && !bloomBase) bloomBase = { strength: bloom.strength, threshold: bloom.threshold, radius: bloom.radius };
    if (bloom) { bloom.strength = 0.55; bloom.threshold = 0.72; bloom.radius = 0.65; }
    props.visible = true;
  }

  function restore() {
    for (const record of records) {
      record.material.color.copy(record.color);
      if (record.emissive) record.material.emissive.copy(record.emissive);
      if (record.emissiveIntensity !== null) record.material.emissiveIntensity = record.emissiveIntensity;
      if (record.roughness !== null) record.material.roughness = record.roughness;
    }
    records = [];
    restoreSkyBase();
    if (bloom && bloomBase) Object.assign(bloom, bloomBase);
    props.visible = false;
  }

  return {
    get enabled() { return enabled; },
    setEnabled(on) {
      if (Boolean(on) === enabled) return;
      enabled = Boolean(on);
      suspended = false;
      if (enabled) captureAndApply();
      else restore();
    },
    // refresh() brackets sky.apply with these so snow/season
    // tinting runs on classic colours, then coral re-derives.
    suspend() {
      if (!enabled || suspended) return;
      suspended = true;
      restore();
    },
    resume() {
      if (!enabled || !suspended) return;
      suspended = false;
      captureAndApply();
    },
    // Per-frame grade, called from main.js AFTER its mood/sky
    // writes so coral wins while on and nothing here runs while
    // off. night: 0..1 from sky_state.
    update(t, night, renderer) {
      if (!enabled || suspended) return;
      const breathe = 0.85 + 0.15 * Math.sin(t * 1.6);
      for (const record of records) {
        if (record.emissiveIntensity === null) continue;
        record.material.emissiveIntensity = record.emissiveIntensity * (1 + night * 0.8)
          + record.glow * (0.35 + night * 1.15) * breathe;
      }
      const mats = props.userData.mats;
      mats.coral.emissiveIntensity = mats.teal.emissiveIntensity = 0.3 + night * 0.85 * breathe;
      mats.cap.emissiveIntensity = 0.35 + night * 0.95 * breathe;
      if (skyBase) {
        // fog + dome: teal depths, coral horizon, deeper at night
        const fogTarget = C(0x2a5a66).lerp(C(0x14283e), night);
        if (scene.fog && skyBase.fog) {
          scene.fog.color.copy(skyBase.fog).lerp(fogTarget, 0.5 + night * 0.25);
          const base = scene.userData.fogBase;
          if (base) scene.fog.density = base * (window.__photoFog ?? 1) * 1.12;
        }
        if (skyBase.dome && skyBase.top) {
          skyBase.dome.material.uniforms.top.value.copy(skyBase.top)
            .lerp(C(0x1c4a63).lerp(C(0x0a1e38), night), 0.55 + night * 0.3);
          skyBase.dome.material.uniforms.bottom.value.copy(skyBase.bottom)
            .lerp(C(0xffb38a).lerp(C(0x3a2a52), night), 0.45 + night * 0.25);
        }
        if (sky?.sun && skyBase.sun) {
          sky.sun.color.copy(skyBase.sun).lerp(C(0xffc4a3), 0.35);
          sky.sun.intensity *= 0.92;
        }
        if (sky?.hemi && skyBase.hemi) {
          sky.hemi.color.copy(skyBase.hemi).lerp(C(0x9fe8dc), 0.4);
          if (skyBase.hemiGround) sky.hemi.groundColor.copy(skyBase.hemiGround).lerp(C(0x7a4a52), 0.4);
          sky.hemi.intensity *= 1.18;
        }
      }
      if (grade) { grade.uniforms.warmth.value = 0.1; grade.uniforms.vignette.value = 0.45; }
      if (renderer) renderer.toneMappingExposure *= 1.03;
    },
  };
}
