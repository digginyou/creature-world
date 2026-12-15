// The shape of his life, plus strict cleaning of anything an AI proposes.
export const LIMITS = { books: 240, inventions: 40, finds: 60, plants: 14, journal: 400, quips: 14, parts: 16, projects: 30, milestones: 60 };
export const SHAPES = ['box', 'cylinder', 'sphere', 'cone', 'torus'];
export const MATERIALS = ['wood', 'brass', 'iron', 'cloth', 'glass', 'bone', 'snow', 'paint'];
export const FIND_KINDS = ['leaf', 'stone', 'feather', 'acorn', 'mushroom', 'button', 'crystal', 'stick', 'pinecone', 'bolt', 'shell', 'coin', 'icicle', 'mitten', 'wire', 'washer', 'bark', 'seedpod', 'needle', 'lint', 'sand', 'raindrop', 'iceshard', 'quartz', 'puddle', 'shadow'];

export function newWorld(now = new Date()) {
  return {
    born: now.toISOString(), updatedAt: now.toISOString(), lastDecisionAt: null, ticks: 0,
    name: null, energy: 80,
    weather: null,
    now: { location: 'library', activity: 'reading', thought: 'Where am I? Oh. Books. Good start.', say: 'Hello? ...I live here now, apparently.', mood: 'curious', source: 'instinct' },
    nextCuriosity: 'Winnipeg',
    books: [], inventions: [], finds: [], plants: [], journal: [],
    // who he is becoming, what he remembers, what he is working toward, and what he has built
    self: null, story: '', reflectedAt: null, reno: null, wood: 0, forest: { slots: {}, felled: 0 }, projects: [], structures: [], milestones: [],
    snowpack: null, // metres of snow he remembers on the ground; null until the weather seeds it
    visitors: [], guestbook: [], gifts: [], processedMail: [], // his mailbox: who came, what they left, what he said back
    quips: [
      'I poked it. For science.',
      'My hands are very long. Nobody warned the shelves.',
      'I am not drooling. I am watering the pillow.',
    ],
  };
}

export function text(value, max, fallback = '') {
  if (typeof value !== 'string') return fallback;
  const clean = value.replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return fallback;
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

const clamp = (v, lo, hi, d) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Number(v))) : d);
const vec = (v, lo, hi, d) => [0, 1, 2].map((i) => clamp(Array.isArray(v) ? v[i] : undefined, lo, hi, d[i]));
export const color = (v, d = '#8a6a45') => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : d);
const pick = (v, list, d) => (list.includes(v) ? v : d);

export function cleanParts(parts) {
  if (!Array.isArray(parts)) return [];
  return parts.slice(0, LIMITS.parts).filter((p) => p && typeof p === 'object').map((p) => ({
    shape: pick(p.shape, SHAPES, 'box'),
    size: vec(p.size, 0.03, 1.2, [0.2, 0.2, 0.2]),
    pos: [clamp(p.pos?.[0], -0.8, 0.8, 0), clamp(p.pos?.[1], 0, 1.8, 0.2), clamp(p.pos?.[2], -0.8, 0.8, 0)],
    rot: vec(p.rot, -180, 180, [0, 0, 0]),
    material: pick(p.material, MATERIALS, 'wood'),
    color: color(p.color),
    spin: p.spin === true,
    glow: p.glow === true,
  }));
}
