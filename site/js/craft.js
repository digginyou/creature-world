// Procedural surfaces for the things he makes and finds: brushed and hammered brass,
// rusted iron, chipped paint, veined leaves, speckled stone, paper labels with his
// handwriting. All drawn once on canvases and shared.
import { THREE, canvasTexture } from './kit.js?v=20261225b';

const cache = new Map();
const memo = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const rand = (seed) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const grey = (c, w, h, v = 128) => { c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(0, 0, w, h); };

// long fine scratches along one direction
export const brushed = () => memo('brushed', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(11);
  grey(c, w, h);
  for (let i = 0; i < 1400; i += 1) {
    const y = r() * h;
    const v = r() > 0.5 ? 255 : 0;
    c.strokeStyle = `rgba(${v},${v},${v},${0.04 + r() * 0.1})`;
    c.lineWidth = 0.5 + r();
    c.beginPath();
    c.moveTo(r() * w, y);
    c.lineTo(r() * w, y + (r() - 0.5) * 2);
    c.stroke();
  }
}, { srgb: false }));

// little round dents from a ball-peen hammer
export const hammered = () => memo('hammered', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(5);
  grey(c, w, h);
  for (let i = 0; i < 260; i += 1) {
    const x = r() * w;
    const y = r() * h;
    const rad = 7 + r() * 12;
    for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) {
      const g = c.createRadialGradient(x + ox - rad * 0.25, y + oy - rad * 0.25, 0, x + ox, y + oy, rad);
      g.addColorStop(0, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.7, 'rgba(60,60,60,0.35)');
      g.addColorStop(1, 'rgba(128,128,128,0)');
      c.fillStyle = g;
      c.beginPath();
      c.arc(x + ox, y + oy, rad, 0, 7);
      c.fill();
    }
  }
}, { srgb: false }));

// white base so the part's own colour shows, with rust bloom and flecks
export const rust = () => memo('rust', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(23);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 170; i += 1) {
    const x = r() * w;
    const y = r() * h;
    const rad = 4 + r() * 26;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const warm = r() > 0.3;
    g.addColorStop(0, warm ? 'rgba(150,80,40,0.5)' : 'rgba(70,70,70,0.35)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  for (let i = 0; i < 900; i += 1) { c.fillStyle = `rgba(${r() > 0.5 ? '110,60,30' : '30,25,20'},${0.15 + r() * 0.3})`; c.fillRect(r() * w, r() * h, 1.5, 1.5); }
}));

// soft blotchy unevenness, for paint and bone
export const mottled = () => memo('mottled', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(31);
  c.fillStyle = '#fff';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i += 1) {
    const x = r() * w;
    const y = r() * h;
    const rad = 10 + r() * 40;
    const g = c.createRadialGradient(x, y, 0, x, y, rad);
    const v = r() > 0.5 ? '0,0,0' : '255,255,255';
    g.addColorStop(0, `rgba(${v},${0.05 + r() * 0.08})`);
    g.addColorStop(1, `rgba(${v},0)`);
    c.fillStyle = g;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // chipped edges
  for (let i = 0; i < 70; i += 1) { c.fillStyle = `rgba(90,80,70,${0.25 + r() * 0.3})`; c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 2); }
}));

export const speckle = () => memo('speckle', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(47);
  c.fillStyle = '#d6d2ca';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i += 1) {
    const v = Math.floor(r() * 255);
    c.fillStyle = `rgba(${v},${v - 8},${v - 16},${0.18 + r() * 0.3})`;
    c.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
  for (let i = 0; i < 6; i += 1) {
    c.strokeStyle = `rgba(255,255,255,${0.2 + r() * 0.2})`;
    c.lineWidth = 1 + r() * 2;
    c.beginPath();
    c.moveTo(0, r() * h);
    c.bezierCurveTo(w * 0.3, r() * h, w * 0.6, r() * h, w, r() * h);
    c.stroke();
  }
}));

export const leafTexture = (hex) => memo(`leaf${hex}`, () => canvasTexture(256, 256, (c, w, h) => {
  const base = new THREE.Color(hex);
  const dark = base.clone().multiplyScalar(0.62).getStyle();
  const light = base.clone().lerp(new THREE.Color(0xffffff), 0.3).getStyle();
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, light);
  g.addColorStop(1, base.getStyle());
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = dark;
  c.globalAlpha = 0.55;
  c.lineWidth = 3.5;
  c.beginPath();
  c.moveTo(w / 2, h);
  c.lineTo(w / 2, 0);
  c.stroke();
  c.lineWidth = 1.3;
  for (let y = 18; y < h - 10; y += 15) {
    for (const s of [-1, 1]) {
      c.beginPath();
      c.moveTo(w / 2, h - y);
      c.quadraticCurveTo(w / 2 + s * 40, h - y - 14, w / 2 + s * (88 - y * 0.18), h - y - 52);
      c.stroke();
    }
  }
  c.globalAlpha = 0.18;
  for (let i = 0; i < 500; i += 1) { c.fillStyle = i % 2 ? dark : light; c.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
}));

export const barbs = (hex) => memo(`barbs${hex}`, () => canvasTexture(128, 256, (c, w, h) => {
  const base = new THREE.Color(hex);
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, base.clone().lerp(new THREE.Color(0xffffff), 0.45).getStyle());
  g.addColorStop(1, base.getStyle());
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const r = rand(3);
  for (let y = 0; y < h; y += 2) {
    for (const s of [-1, 1]) {
      c.strokeStyle = r() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.16)';
      c.lineWidth = 0.8;
      c.beginPath();
      c.moveTo(w / 2, y);
      c.lineTo(w / 2 + s * (w / 2 - 3 - r() * 4), y - 24 - r() * 6);
      c.stroke();
    }
  }
  c.strokeStyle = 'rgba(255,255,255,0.55)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(w / 2, 0);
  c.lineTo(w / 2, h);
  c.stroke();
}));

// birch bark: pale peeling skin with the dark horizontal dashes (lenticels)
export const birchBark = () => memo('birchBark', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(61);
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#efe7d6');
  g.addColorStop(0.5, '#e3d7bd');
  g.addColorStop(1, '#d8c8a8');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 40; i += 1) {
    const x = r() * w;
    const y = r() * h;
    const rad = 8 + r() * 30;
    const blotch = c.createRadialGradient(x, y, 0, x, y, rad);
    blotch.addColorStop(0, `rgba(${r() > 0.5 ? '150,125,90' : '105,90,70'},${0.1 + r() * 0.16})`);
    blotch.addColorStop(1, 'rgba(150,125,90,0)');
    c.fillStyle = blotch;
    c.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // lenticels: short dark dashes in loose horizontal rows
  for (let row = 0; row < 9; row += 1) {
    const y = 14 + row * 28 + r() * 8;
    let x = r() * 30;
    while (x < w) {
      const len = 8 + r() * 26;
      c.fillStyle = `rgba(52,40,28,${0.55 + r() * 0.35})`;
      c.beginPath();
      c.roundRect(x, y, len, 2.5 + r() * 2, 2);
      c.fill();
      x += len + 14 + r() * 40;
    }
  }
  // a few peeling curls and dark cracks
  c.strokeStyle = 'rgba(90,70,48,0.5)';
  for (let i = 0; i < 14; i += 1) {
    c.lineWidth = 0.8 + r() * 1.2;
    c.beginPath();
    const x = r() * w;
    c.moveTo(x, r() * h);
    c.lineTo(x + (r() - 0.5) * 30, r() * h);
    c.stroke();
  }
  for (let i = 0; i < 500; i += 1) { c.fillStyle = `rgba(120,100,70,${0.08 + r() * 0.12})`; c.fillRect(r() * w, r() * h, 2, 2); }
}));

// frozen surface: pale blue ice with white stress cracks and trapped bubbles
export const iceCracks = () => memo('iceCracks', () => canvasTexture(256, 256, (c, w, h) => {
  const r = rand(83);
  const g = c.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  g.addColorStop(0, '#dceef4');
  g.addColorStop(0.7, '#b9d9e6');
  g.addColorStop(1, '#9fc6da');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i += 1) { c.fillStyle = `rgba(255,255,255,${0.1 + r() * 0.25})`; c.beginPath(); c.arc(r() * w, r() * h, 0.6 + r() * 1.8, 0, 7); c.fill(); }
  const crack = (x, y, angle, len, depth) => {
    if (depth <= 0 || len < 6) return;
    const nx = x + Math.cos(angle) * len;
    const ny = y + Math.sin(angle) * len;
    c.strokeStyle = `rgba(255,255,255,${0.35 + depth * 0.14})`;
    c.lineWidth = 0.6 + depth * 0.4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(nx, ny);
    c.stroke();
    crack(nx, ny, angle + (r() - 0.5) * 0.9, len * 0.62, depth - 1);
    if (r() > 0.45) crack(nx, ny, angle + (r() > 0.5 ? 1 : -1) * (0.5 + r() * 0.7), len * 0.5, depth - 1);
  };
  for (let i = 0; i < 7; i += 1) crack(r() * w, r() * h, r() * Math.PI * 2, 34 + r() * 30, 3);
}));

// a soft dark patch to sit under things so they do not float
export const contact = () => memo('contact', () => canvasTexture(128, 128, (c, w, h) => {
  const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.6, 'rgba(0,0,0,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
}));

// museum label: brass with the name engraved, or a paper card in his handwriting
export function labelTexture(text, { brass = false, w = 512, h = 160 } = {}) {
  return memo(`label:${brass}:${text}`, () => canvasTexture(w, h, (c) => {
    if (brass) {
      const g = c.createLinearGradient(0, 0, w, h);
      g.addColorStop(0, '#d9b968');
      g.addColorStop(0.5, '#f0d78e');
      g.addColorStop(1, '#b8934a');
      c.fillStyle = g;
    } else c.fillStyle = '#efe2c0';
    c.fillRect(0, 0, w, h);
    if (!brass) {
      c.fillStyle = 'rgba(120,90,40,0.08)';
      for (let i = 0; i < 160; i += 1) c.fillRect(Math.random() * w, Math.random() * h, 3, 3);
    } else { c.strokeStyle = 'rgba(80,55,20,0.5)'; c.lineWidth = 3; c.strokeRect(8, 8, w - 16, h - 16); }
    c.fillStyle = brass ? '#4a3210' : '#33261a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const words = String(text).split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      if ((line + ' ' + word).trim().length > 20) { lines.push(line.trim()); line = word; } else line += ` ${word}`;
    }
    lines.push(line.trim());
    const use = lines.slice(0, 3);
    const size = Math.min(54, (h - 28) / use.length);
    c.font = `${brass ? '' : 'italic '}${size}px Georgia, serif`;
    use.forEach((l, i) => c.fillText(l, w / 2, h / 2 + (i - (use.length - 1) / 2) * size * 1.05));
  }));
}
