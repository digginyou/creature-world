// Winnipeg's sky: sun position by clock, clouds, snow, rain, lightning, smoke and snow cover.
import { THREE, glow, between } from './kit.js?v=20270102f';
import { seasonOf } from './season.js?v=20270102f';
import { snowCover, capsVisible } from './snowCover.js?v=20270102f';

const C = (hex) => new THREE.Color(hex);
const mix = (a, b, t) => C(a).lerp(C(b), t);
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Winnipeg stays on UTC-5, but let the browser's own time zone data decide.
export function winnipegNow(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(date).map((p) => [p.type, p.value]));
  return { year: Number(parts.year), month: Number(parts.month), day: Number(parts.day), hour: Number(parts.hour), minute: Number(parts.minute) };
}

function daylight({ month, hour, minute }) {
  // day length at 50°N swings from about 8h in December to 16h in June
  const half = 6.1 - 2.1 * Math.cos(((month - 6) / 12) * Math.PI * 2) * -1;
  const noon = 13.4;
  const x = (hour + minute / 60 - noon) / half;
  return { elevation: Math.cos(Math.max(-2, Math.min(2, x)) * (Math.PI / 2)), x };
}

export function makeSky(scene, renderer, snowables, quality) {
  const dome = new THREE.Mesh(
    // 400, not 120: the town views pull the camera up to ~270 from the
    // origin, and a 120 dome left black void at the top of the frame
    new THREE.SphereGeometry(400, 32, 18),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: { top: { value: C(0x6f93bd) }, bottom: { value: C(0xdfe5df) }, stars: { value: 0 }, flash: { value: 0 } },
      // z=w pins dome to far plane: Low far=340 < dome r400 clipped it into a giant black disc (2026-12-29)
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position = p.xyww; }',
      fragmentShader: `uniform vec3 top; uniform vec3 bottom; uniform float stars; uniform float flash; varying vec3 vDir;
        float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719))) * 43758.5453); }
        void main(){
          vec3 c = mix(bottom, top, smoothstep(-0.02, 0.45, vDir.y));
          vec3 cell = floor(vDir * 260.0);
          c += stars * step(0.9975, h(cell)) * smoothstep(0.05, 0.3, vDir.y) * vec3(0.9, 0.95, 1.0);
          gl_FragColor = vec4(c + flash, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -1;
  scene.add(dome);
  const moon = glow(scene, 9, [-30, 45, -80], 0xcfdcff, 0);
  moon.material.fog = false;

  const hemi = new THREE.HemisphereLight(0xcfe0ff, 0x4a3a26, 1);
  const sun = new THREE.DirectionalLight(0xfff0d8, 2.5);
  sun.castShadow = true;
  const size = quality === 'low' ? 1024 : 2048;
  sun.shadow.mapSize.set(size, size);
  // wide enough to cover the quadrupled Winterpeg (x to 260, z to
  // 118) as well as the cottage clearing; the same 2048 map spread
  // wider softens shadows a little, which the snow forgives
  Object.assign(sun.shadow.camera, { left: -90, right: 285, top: 150, bottom: -95, near: 5, far: 460 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.04;
  sun.target.position.set(-5, 0, -3);
  scene.add(hemi, sun, sun.target);
  scene.fog = new THREE.FogExp2(0xdfe5df, 0.008);

  // falling snow and rain: points recycled inside a box, never inside the house
  // snow drifts in a vertex shader (snowOnGpu, set up below) so the CPU never touches it
  const makePrecip = (count, size3, color, opacity) => {
    const data = new Float32Array(count * 3);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i += 1) {
      data.set([between(-26, 36, Math.random), between(0, 16, Math.random), between(-24, 18, Math.random)], i * 3);
      seeds[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(data, 3));
    geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));
    const dot = document.createElement('canvas');
    dot.width = dot.height = 32;
    const g = dot.getContext('2d');
    const grad = g.createRadialGradient(16, 16, 0, 16, 16, 15);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 32, 32);
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color, size: size3, map: new THREE.CanvasTexture(dot), transparent: true, opacity, depthWrite: false }));
    points.frustumCulled = false;
    points.visible = false;
    scene.add(points);
    return points;
  };
  const snow = makePrecip(quality === 'low' ? 5000 : 8000, 0.13, 0xffffff, 0.92);

  // The snow motion lives in the shader: falling, drifting and wrapping happen on the
  // GPU, so a blizzard costs no JavaScript at all. If a future three.js moves the
  // shader chunks, this quietly falls back to moving the points on the CPU.
  const snowUniforms = { uSnowTime: { value: 0 }, uSnowFall: { value: 1.1 }, uSnowDrift: { value: 0.3 } };
  let snowOnGpu = false;
  snow.material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, snowUniforms);
    const motion = `
      {
        float phase = aSeed * 6.2831853;
        float speed = uSnowFall * (0.75 + mod(aSeed * 7.0, 1.0) * 0.75);
        float sy = mod(position.y - uSnowTime * speed, 16.0);
        float sx = position.x + uSnowDrift * uSnowTime + sin(uSnowTime * 1.5 + phase) * 0.55;
        sx = mod(sx + 26.0, 62.0) - 26.0;
        bool inside = sx > -14.6 && sx < 0.4 && position.z > -8.6 && position.z < 0.4 && sy < 7.5;
        transformed = inside ? vec3(0.0, -90.0, 0.0) : vec3(sx, sy, position.z);
      }`;
    if (!shader.vertexShader.includes('#include <begin_vertex>')) return;
    shader.vertexShader = `uniform float uSnowTime;
      uniform float uSnowFall;
      uniform float uSnowDrift;
      attribute float aSeed;
      ${shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${motion}`)}`;
    snowOnGpu = true;
  };
  const rainGeo = new THREE.BufferGeometry();
  const drops = quality === 'low' ? 1800 : 3500;
  const rainData = new Float32Array(drops * 6);
  for (let i = 0; i < drops; i += 1) {
    const x = between(-24, 34, Math.random);
    const y = between(0, 14, Math.random);
    const z = between(-22, 16, Math.random);
    rainData.set([x, y, z, x, y + 0.42, z], i * 6);
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainData, 3));
  const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0xb8cbe0, transparent: true, opacity: 0.5 }));
  rain.frustumCulled = false;
  rain.visible = false;
  scene.add(rain);

  const sheltered = (x, y, z) => x > -14.6 && x < 0.4 && z > -8.6 && z < 0.4 && y < 7.5;

  let flash = 0;
  let nextFlash = 4;
  let state = { weather: null, night: 0 };
  const white = C(0xc7d2e0); // snow albedo pulled down: near-white snow + ACES blew daytime photos out
  const originals = new Map();
  const tint = (material, amount, target = white) => {
    if (!originals.has(material)) originals.set(material, { color: material.color.clone(), map: material.map });
    const base = originals.get(material);
    material.color.copy(base.color).lerp(target, amount);
  };

  function apply(weather, clock = winnipegNow()) {
    const w = weather ?? { sky: 'clear', temp: 12, wind: 8, cloud: 20, snowDepth: 0, alerts: [] };
    const { elevation, x } = daylight(clock);
    const day = clamp01((elevation + 0.12) / 0.35);
    const night = 1 - day;
    const golden = clamp01(1 - Math.abs(elevation - 0.2) / 0.3) * day;
    const overcast = { clear: 0, cloudy: 0.55, fog: 0.8, snow: 0.75, rain: 0.8, storm: 0.95, blizzard: 1 }[w.sky] ?? 0.3;
    const smoke = w.alerts?.includes('wildfire smoke') ? 1 : 0;

    let top = mix(0x3f74bf, 0xf0a56a, golden * 0.45);
    let bottom = mix(0xc4dbe8, 0xffcf94, golden);
    top.lerp(C(w.sky === 'storm' ? 0x3f4752 : 0x8a95a6), overcast);
    bottom.lerp(C(w.sky === 'blizzard' ? 0xaab3c2 : 0xaeb6c0), overcast);
    if (smoke) { top = mix(0x8a6a52, 0x8a6a52, 1); bottom = C(0xc89466); }
    top.lerp(C(0x070b1a), night);
    bottom.lerp(C(w.sky === 'blizzard' || w.sky === 'snow' ? 0x39404f : 0x1b2440), night);
    dome.material.uniforms.top.value.copy(top);
    dome.material.uniforms.bottom.value.copy(bottom);
    dome.material.uniforms.stars.value = night * (1 - overcast);
    moon.material.opacity = night * (1 - overcast) * 0.9;

    sun.color.copy(mix(0xfff2da, 0xff9a52, golden)).lerp(C(0x8fa8e0), night);
    sun.intensity = day * (2.15 - overcast * 1.6) + night * 0.85 * (1 - overcast * 0.5);
    const angle = Math.max(-1.1, Math.min(1.1, x)) * 1.1;
    sun.position.set(5 + Math.sin(angle) * 32, 10 + Math.max(0.15, elevation) * 24, 20);
    hemi.color.copy(mix(0xd6e4ff, 0x6a80bd, night));
    hemi.groundColor.set(w.snowDepth > 0.02 ? 0x6d7684 : 0x55432b);
    hemi.intensity = day * (0.78 + overcast * 0.3) + night * 1.15;

    const fogColor = bottom.clone();
    scene.fog.color.copy(fogColor);
    scene.userData.fogBase = scene.fog.density // FogExp2 has no userData: assigning it threw, breaking harness + refresh = w.sky === 'blizzard' ? 0.021 : w.sky === 'fog' ? 0.04 : smoke ? 0.028 : w.sky === 'snow' ? 0.016 : w.sky === 'rain' || w.sky === 'storm' ? 0.014 : 0.0065;

    snow.visible = w.sky === 'snow' || w.sky === 'blizzard';
    snow.geometry.setDrawRange(0, w.sky === 'blizzard' ? Infinity : snow.geometry.attributes.position.count * 0.35);
    rain.visible = w.sky === 'rain' || w.sky === 'storm';

    // snow cover builds with real snow depth; leaves drop in the cold
    // months. One shared cover fraction for the whole world (Dec 22):
    // town.js reads the same snowCover(), so Winterpeg and the
    // cottage meadow can never disagree about whether snow lies.
    const cover = snowCover(w.snowDepth, w.sky);
    const season = seasonOf(clock);
    for (const m of snowables.ground) {
      m.color.copy(season.ground);
      m.userData.dormant.uDormant.value = season.dormant;
      m.userData.dormant.uSnow.value = cover * 0.82;
    }
    for (const m of snowables.paths) tint(m, cover * 0.7, C(0x9ea9ba));
    // leaves, buds, autumn colour and dormant plants follow the calendar
    for (const { mesh, kind } of snowables.seasonal) {
      const look = season[kind];
      const u = mesh.material.userData.season;
      mesh.userData.total ??= mesh.count;
      mesh.count = Math.floor(mesh.userData.total * look.amount);
      u.uLeaf.value = look.size;
      u.uTint.value.copy(look.color);
      u.uTintAmt.value = look.tint;
      if (kind === 'canopy' || kind === 'shrub') mesh.material.color.set(0xffffff).lerp(C(0xc7d2e0), cover * 0.55);
    }
    for (const m of [...snowables.foliage, ...snowables.pines]) tint(m, cover * (snowables.pines.includes(m) ? 0.4 : 0.65), C(0xdfe8ff).multiplyScalar(1.05));
    for (const item of snowables.hide) {
      const inSeason = item.season === 'bloom' ? season.blooms : item.season === 'litter' ? season.litter : true;
      item.mesh.visible = inSeason && cover < Math.min(1, item.depth * 8) && !(item.cold && w.temp < -2);
    }
    for (const cap of snowables.caps) cap.visible = capsVisible(w.snowDepth, w.sky);

    state = { weather: w, night };
    return state;
  }

  function update(t, dt) {
    const w = state.weather;
    if (!w) return;
    if (snow.visible && snowOnGpu) {
      snowUniforms.uSnowTime.value = t;
      const storm = w.sky === 'blizzard';
      snowUniforms.uSnowDrift.value = (w.wind / 3.6) * (storm ? 0.75 : 0.25);
      snowUniforms.uSnowFall.value = storm ? 2.6 : 1.1;
    }
    if (snow.visible && !snowOnGpu) {
      const p = snow.geometry.attributes.position;
      const storm = w.sky === 'blizzard';
      const drift = (w.wind / 3.6) * (storm ? 0.75 : 0.25);
      const fall = storm ? 2.6 : 1.1;
      for (let i = 0; i < p.count; i += 1) {
        let x = p.getX(i) + (drift + Math.sin(t * 1.5 + i) * 0.4) * dt;
        let y = p.getY(i) - (fall + (i % 7) * 0.09) * dt;
        if (y < 0) y += 16;
        if (x > 36) x -= 62;
        const z = p.getZ(i);
        if (sheltered(x, y, z)) x = 0.5 + ((i * 13) % 350) / 10;
        p.setXYZ(i, x, y, z);
      }
      p.needsUpdate = true;
    }
    if (rain.visible) {
      const p = rain.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 2) {
        let y = p.getY(i) - 15 * dt;
        let x = p.getX(i);
        if (y < 0) y += 14;
        if (sheltered(x, y, p.getZ(i))) x = 0.5 + ((i * 13) % 330) / 10;
        p.setXYZ(i, x, y, p.getZ(i));
        p.setXYZ(i + 1, x, y + 0.42, p.getZ(i));
      }
      p.needsUpdate = true;
    }
    flash = Math.max(0, flash - dt * 3.5);
    if (w.sky === 'storm') {
      nextFlash -= dt;
      if (nextFlash < 0) { flash = 1; nextFlash = between(3, 11, Math.random); }
    }
    dome.material.uniforms.flash.value = flash * 0.7;
    renderer.flash = flash;
  }

  return { apply, update, sun, hemi };
}
