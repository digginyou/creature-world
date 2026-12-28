import { isBlockedText, cleanUntrusted, safeVisitorName } from './safety.mjs';
import { giftKindLabel } from '../site/js/giftKinds.js';
// Humour that develops over time (Dec 25): style unlocks with age,
// experience, keeper familiarity and gift fondness; callbacks to past
// events and running jokes, both with cooldowns so they stay funny.
// Bounded drift, like personality: level moves slowly, never resets.
export const RUNNING_JOKES = [
  { id: 'gerald-screw', line: 'Gerald the screw remains in charge. Morale is mixed.' },
  { id: 'soup-philosophy', line: 'Soup has solved this before. Soup can solve it again.' },
  { id: 'ear-committee', line: 'The ears voted. It was unanimous and slightly crooked.' },
  { id: 'squirrel-rivalry', line: 'The squirrel knows what it did. So do I. We nod.' },
  { id: 'kettle-oracle', line: 'The kettle whistled. I choose to hear wisdom.' },
];
export function humourLevel(state) {
  const ageDays = Math.max(0, ((state.ticks ?? 0) / 288));
  const keeperFam = Object.values(state.keepers ?? {}).reduce((a, k) => a + (k?.familiarity ?? 0), 0);
  const giftFond = Math.max(0, ...(state.gifts ?? []).map((g) => g.sentiment ?? 0));
  const mischief = state.personality?.traits?.mischief ?? 50;
  const raw = 1 + ageDays / 14 + keeperFam / 120 + giftFond / 90 + Math.max(0, mischief - 50) / 60;
  return Math.round(Math.min(5, Math.max(1, raw)) * 10) / 10;
}
export function humourStyle(state) {
  const level = humourLevel(state);
  const styles = ['literal misunderstandings'];
  if (level >= 1.8) styles.push('deadpan documentary narration');
  if (level >= 2.6) styles.push('callbacks to past events');
  if (level >= 3.4) styles.push('running jokes, sparingly');
  if (level >= 4.2) styles.push('funny existential wonder');
  return { level, styles };
}
export function humourLine(state) {
  const { level, styles } = humourStyle(state);
  return `Humour development: level ${level}/5 — styles unlocked: ${styles.join(', ')}. Let jokes grow with experience; callbacks and running jokes only occasionally (cooldowns), never the same joke twice in a row.`;
}
// A callback to a real past event (old journal entry / gift / keeper),
// only when humour is developed enough and cooldown has passed.
export function callbackMoment(state, { rand = Math.random } = {}) {
  const h = state.humour ?? {};
  if (humourLevel(state) < 2.6) return null;
  if (Number.isFinite(h.lastCallbackTick) && (state.ticks ?? 0) - h.lastCallbackTick < 576) return null;
  const old = (state.journal ?? []).slice(0, -40);
  const gift = state.favouriteGift;
  const options = [];
  if (gift) {
    const giftName = typeof gift.name === 'string' && gift.name.trim() && !isBlockedText(gift.name)
      ? cleanUntrusted(gift.name, 60) : `a ${giftKindLabel(gift)}`;
    options.push(`Callback: ${giftName} from ${safeVisitorName(gift.from)} is still running this house. I merely live here.`);
  }
  if (old.length) {
    const entry = old[Math.floor(rand() * old.length)];
    if (entry?.location) options.push(`I still think about that day in the ${entry.location}. Past me had no idea. Present me barely does.`);
  }
  const joke = RUNNING_JOKES.find((j) => {
    const rec = (h.runningJokes ?? []).find((r) => r.id === j.id);
    return !rec || (state.ticks ?? 0) - rec.lastTick >= 864;
  });
  if (joke && humourLevel(state) >= 3.4) options.push(joke.line);
  if (!options.length) return null;
  return options[Math.floor(rand() * options.length)];
}
export function evolveHumour(next, { callbackUsed = false } = {}) {
  const prev = next.humour ?? {};
  const level = Math.max(prev.level ?? 1, humourLevel(next)); // never regresses
  next.humour = {
    level,
    styles: humourStyle(next).styles,
    lastCallbackTick: callbackUsed ? (next.ticks ?? 0) : (prev.lastCallbackTick ?? null),
    callbacks: (prev.callbacks ?? 0) + (callbackUsed ? 1 : 0),
    runningJokes: prev.runningJokes ?? [],
  };
  return next.humour;
}
