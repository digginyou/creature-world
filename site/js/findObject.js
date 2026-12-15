// What a find actually is, read from its name. Gemini names the treasure and
// guesses a kind, and the guess is often wrong ("cracked pinecone" filed as an
// acorn). The name is the truth: the site renders from it, the brain stores
// kinds from it, and the tests pin the real mismatches. Pure logic, no THREE.
export const FIND_OBJECTS = [
  'leaf', 'stone', 'feather', 'acorn', 'mushroom', 'button', 'crystal', 'stick',
  'pinecone', 'bolt', 'shell', 'coin', 'icicle', 'mitten', 'wire', 'washer',
  'bark', 'seedpod', 'needle', 'lint', 'sand', 'raindrop', 'iceshard', 'quartz',
  'puddle', 'shadow',
];

// Ordered, most specific first: "pine needle" before anything pine, "quartz"
// before crystal, "ice shard" before the generic stone.
const NAME_PATTERNS = [
  [/\bpine ?cone\b/, 'pinecone'],
  [/\bpine needles?\b|\bneedle\b/, 'needle'],
  [/\bicicle\b/, 'icicle'],
  [/\bmitten\b/, 'mitten'],
  [/\bwire\b/, 'wire'],
  [/\bwasher\b/, 'washer'],
  [/\bbolt\b/, 'bolt'],
  [/\bbark\b/, 'bark'],
  [/\bseed ?pod\b|\bpod\b/, 'seedpod'],
  [/\blint\b/, 'lint'],
  [/\bsand\b/, 'sand'],
  [/\brain ?drop\b/, 'raindrop'],
  [/\bquartz\b/, 'quartz'],
  [/\bice (shard|chip|fragment|splinter)\b/, 'iceshard'],
  [/\bpuddle\b/, 'puddle'],
  [/\bshadow\b/, 'shadow'],
  [/\bacorn\b/, 'acorn'],
  [/\bmushroom\b|\btoadstool\b/, 'mushroom'],
  [/\bfeather\b/, 'feather'],
  [/\bleaf\b|\bleaves\b/, 'leaf'],
  [/\btwig\b|\bstick\b|\bstem\b|\bbranch\b/, 'stick'],
  [/\bshell\b/, 'shell'],
  [/\bcoin\b/, 'coin'],
  [/\bbutton\b/, 'button'],
  [/\bcrystal\b/, 'crystal'],
  [/\bpebble\b|\bstone\b|\brock\b/, 'stone'],
];

// The object the name clearly names, or null when it names nothing we know.
export function objectForFindName(name) {
  const t = String(name ?? '').toLowerCase();
  for (const [pattern, object] of NAME_PATTERNS) if (pattern.test(t)) return object;
  return null;
}

// Name first, the model's kind as fallback, a stone when neither says anything.
export function objectForFind(name, kind) {
  return objectForFindName(name) ?? (FIND_OBJECTS.includes(kind) ? kind : 'stone');
}

// Winter in the name: frozen, frost-bitten, ice-locked things wear their frost.
const FROST_STRONG = /\b(frozen|frost|frosty|frosted|frost-bitten|frostbitten|ice-crusted|ice-locked|ice-sheathed|ice-glazed|ice-encrusted|frost-glazed)\b/;
const FROST_MILD = /\b(icy|ice|glazed|winter)\b/;

export function frostForFind(name) {
  const t = String(name ?? '').toLowerCase();
  if (FROST_STRONG.test(t)) return 1;
  if (FROST_MILD.test(t)) return 0.6;
  return 0;
}

// Objects that are ice already; frost dressing on them would be gilding.
export const ICY_OBJECTS = new Set(['icicle', 'iceshard', 'quartz', 'raindrop', 'puddle', 'crystal']);
