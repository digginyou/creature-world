// Survival instincts shared by the brain (Node) and the viewer (browser).
// These are enforced in code: the AI cannot talk him into a blizzard.
export const LOCATIONS = ['home', 'library', 'workbench', 'garden', 'park', 'shops', 'town'];
export const INDOORS = ['home', 'library', 'workbench'];
const KEEPS_HIM_IN = ['blizzard', 'extreme cold', 'thunderstorm', 'freezing rain', 'violent wind', 'wildfire smoke'];

export function dangerOutside(weather) {
  return (weather?.alerts ?? []).filter((a) => KEEPS_HIM_IN.includes(a));
}

export function allowedLocations(weather, time, energy) {
  if (energy < 15) return { allowed: ['home'], reason: 'exhausted' };
  const night = time.hour >= 23 || time.hour < 6;
  // a rested night owl may stay up for the 11 o'clock hour, then it is bed until morning
  if (night && !(time.hour === 23 && energy >= 85)) return { allowed: ['home'], reason: 'bedtime' };
  const danger = dangerOutside(weather);
  if (danger.length) return { allowed: [...INDOORS], reason: danger.join(' and ') };
  if (night) return { allowed: [...INDOORS], reason: 'dark outside' };
  if (weather?.alerts?.includes('extreme heat')) return { allowed: [...INDOORS, 'garden'], reason: 'extreme heat' };
  if (weather?.sky === 'rain') return { allowed: [...INDOORS, 'garden', 'shops', 'town'], reason: 'rain' };
  return { allowed: [...LOCATIONS], reason: null };
}

export function nextEnergy(energy, asleep) {
  return Math.max(0, Math.min(100, energy + (asleep ? 9 : -3)));
}

export function outdoorPlanting(weather, time) {
  return time.month >= 5 && time.month <= 9 && (weather?.temp ?? 0) > 5;
}

// ---- his needs (Dec 23): hunger, happiness, curiosity ---------------------
// 0-100 each. Hunger high means very hungry; happiness and curiosity
// high mean full of them. Energy keeps its own dynamics above.
// Shared by the brain (which evolves them) and the page (which shows
// the meters), so the numbers mean the same thing in both places.
export const DEFAULT_NEEDS = { hunger: 35, happiness: 65, curiosity: 70 };
const clamp100 = (v, d) => (Number.isFinite(Number(v)) ? Math.max(0, Math.min(100, Math.round(Number(v)))) : d);

export function cleanNeeds(needs) {
  const n = needs && typeof needs === 'object' ? needs : {};
  return {
    hunger: clamp100(n.hunger, DEFAULT_NEEDS.hunger),
    happiness: clamp100(n.happiness, DEFAULT_NEEDS.happiness),
    curiosity: clamp100(n.curiosity, DEFAULT_NEEDS.curiosity),
  };
}

const EATING = /\b(eat|eating|cook|cooking|breakfast|lunch|dinner|supper|snack|soup|tea|toast|porridge|cafe|café|bakery|pastry|bun|meal|kitchen)\b/i;
const COMFORT = /\b(rest|nap|sit|sitting|bench|fire|warm|window|daydream|sketch|tidy)\b/i;

// one decision stretch of needs. Events the caller knows about (a
// gift arrived, a creation finished, a book was read) nudge
// happiness/curiosity; place and activity do the rest.
export function nextNeeds(needs, { location = 'home', activity = '', asleep = false, weather = null, gift = false, finished = false, read = false, christmas = false } = {}) {
  const n = cleanNeeds(needs);
  const act = String(activity);
  if (asleep) {
    n.hunger += 2;
    n.happiness += 1;
    n.curiosity -= 1;
  } else {
    n.hunger += 6;
    if (EATING.test(act)) n.hunger -= 48;
    else if (location === 'town' && /cafe|café|bakery|crumb|diner|grocery|pancakes/i.test(act)) n.hunger -= 30;
    // happiness drifts toward a contented middle, place and weather push it
    n.happiness += Math.sign(58 - n.happiness) * Math.min(2, Math.abs(58 - n.happiness));
    if (location === 'park' || location === 'garden') n.happiness += weather?.sky === 'clear' ? 7 : 3;
    if (location === 'town') n.happiness += 5;
    if (location === 'shops') n.happiness += 4;
    if (COMFORT.test(act)) n.happiness += 4;
    if (weather?.alerts?.length) n.happiness -= 5;
    if (n.hunger > 85) n.happiness -= 4;
    // curiosity feeds on new places and reading, fades with routine
    if (location === 'town' || location === 'library') n.curiosity += 7;
    else if (location === 'park' || location === 'garden' || location === 'shops') n.curiosity += 4;
    else if (location === 'home' || location === 'workbench') n.curiosity -= 4;
    if (read) n.curiosity += 6;
    // Christmas in Winterpeg: the tree, the lights and the dressed
    // market lift him a little extra (Dec 24) — a nudge, not a script
    if (christmas && location === 'town') { n.happiness += 3; n.curiosity += 3; }
    if (christmas && /christmas|tree lighting|wreath|garland|string lights/.test(act.toLowerCase())) {
      n.happiness += 4; n.curiosity += 2;
    }
  }
  if (gift) { n.happiness += 10; n.curiosity += 5; }
  if (finished) { n.happiness += 12; n.curiosity += 3; }
  return cleanNeeds(n);
}

export function needsLine(needs) {
  const n = cleanNeeds(needs);
  const hungerWord = n.hunger >= 80 ? 'very hungry' : n.hunger >= 60 ? 'hungry' : n.hunger >= 35 ? 'peckish' : 'well fed';
  const happyWord = n.happiness >= 75 ? 'cheerful' : n.happiness >= 50 ? 'content' : n.happiness >= 30 ? 'a bit flat' : 'unhappy';
  const curiousWord = n.curiosity >= 75 ? 'burning with curiosity' : n.curiosity >= 50 ? 'curious' : n.curiosity >= 30 ? 'mildly interested' : 'bored';
  return `Hunger ${n.hunger}/100 (${hungerWord}). Happiness ${n.happiness}/100 (${happyWord}). Curiosity ${n.curiosity}/100 (${curiousWord}).`;
}
