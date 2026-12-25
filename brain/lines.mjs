// Anti-repetition for his spoken/thought lines (Dec 25, user:
// bubbles repetitive; Ryf's spinning top came up way too much, and
// the journal audit showed 3 sleep lines repeated 30-48x each).
// pickFresh avoids anything in the recent journal / a caller window.
export const SLEEP_LINES = [
  'zzz... the gears are made of cheese...',
  'zzz... no, YOU are a small potato...',
  'zzz... five more winters...',
  'zzz... the library is closed, even to me...',
  'zzz... tell the snow I said maybe...',
  'zzz... my ears are dreaming separately...',
  'zzz... soup... soup with a hat...',
  'zzz... I counted the stars. They moved...',
  'zzz... the moon owes me a biscuit...',
  'zzz... shh, the furniture is sleeping...',
  'zzz... I am a warm rock with opinions...',
  'zzz... the kettle knows everything...',
  'zzz... do not poke the porcelain...',
  'zzz... dreams are just night soup...',
  'zzz... the stairs go up in my sleep too...',
  'zzz... a tiny parade, just for me...',
  'zzz... my fingers are filing a report...',
  'zzz... winter is outside. I am not...',
];
export const SLEEP_SAY = [
  'mmnh... library is closed...', 'mmf... five more winters...',
  'zzz... tell the snow later...', 'mmnh... soup first, questions after...',
  'zzz... the ears are off duty...', 'mmf... I am a closed book...',
];

// Pick a line that is not in the recent window. Pool items may be
// strings or [activity, thought, say] tuples (thought is compared).
export function pickFresh(pool, recentTexts = [], rand = Math.random) {
  if (!pool?.length) return null;
  const recent = new Set(recentTexts.map((t) => String(t).trim().toLowerCase()));
  const key = (item) => String(Array.isArray(item) ? item[1] : item).trim().toLowerCase();
  const fresh = pool.filter((item) => !recent.has(key(item)));
  const from = fresh.length ? fresh : pool;
  return from[Math.floor(rand() * from.length)];
}
export const recentJournalTexts = (state, n = 24) =>
  (state?.journal ?? []).slice(-n).map((j) => j.text).filter(Boolean);
// Topic cooldown: a topic word (gift name, 'spinning top', a keeper)
// should not dominate consecutive entries.
export function topicRecentlyUsed(state, topic, n = 6) {
  if (!topic) return false;
  const needle = String(topic).toLowerCase();
  return recentJournalTexts(state, n).some((t) => t.toLowerCase().includes(needle));
}
