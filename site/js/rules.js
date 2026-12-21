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
