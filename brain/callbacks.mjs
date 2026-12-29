// Tomorrow-proof callbacks (Dec 29): a letter, a gift, or a gift he
// actually used today is remembered BY NAME tomorrow — once in the
// diary, and (for the daily post) once in public. The queue lives in
// state.callbacks so it survives wakes; dedupe keys make a re-run
// wake harmless; names/items pass the same moderation walls as the
// mailbox (safeVisitorName / blocked gift names become their kind
// label), and coin gifts never queue (money is never posted about).
import { safeVisitorName, isBlockedText, cleanUntrusted } from './safety.mjs';
import { giftKindLabel } from '../site/js/giftKinds.js';

export const CALLBACK_QUEUE_KEPT = 12;
export const CALLBACK_SEEN_KEPT = 160;
export const CALLBACK_KINDS = ['letter', 'gift', 'gift-use'];

export const winnipegDay = (now = new Date()) =>
  now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });
// the Winnipeg day after `now` (noon-UTC arithmetic dodges DST edges)
export function nextWinnipegDay(now = new Date()) {
  const [y, m, d] = winnipegDay(now).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12) + 86400000).toISOString().slice(0, 10);
}

const safeItem = (item, kind) => {
  if (typeof item !== 'string' || !item.trim()) return null;
  if (isBlockedText(item)) return `a ${giftKindLabel({ name: item, kind })}`;
  return cleanUntrusted(item, 60) || `a ${giftKindLabel({ name: item, kind })}`;
};

export function ensureCallbacks(state) {
  const c = state?.callbacks && typeof state.callbacks === 'object' ? state.callbacks : {};
  return {
    queue: Array.isArray(c.queue) ? c.queue.filter((q) => q && CALLBACK_KINDS.includes(q.kind) && q.key).slice(-CALLBACK_QUEUE_KEPT) : [],
    seen: Array.isArray(c.seen) ? [...new Set(c.seen.filter((k) => typeof k === 'string'))].slice(-CALLBACK_SEEN_KEPT) : [],
    nextId: Number.isInteger(c.nextId) && c.nextId > 0 ? c.nextId : 1,
  };
}

// Queue one named callback for tomorrow. Returns the record, or null
// when deduped / not queueable. Mutates `next` (like recordGiftUse).
// key: letter/gift dedupe on the mail issue; gift-use on gift+day, so
// using the same gift twice in a day still earns one tomorrow line.
export function enqueueCallback(next, { kind, name, item = null, giftKind = null, issue = null, giftId = null, now = new Date() } = {}) {
  if (!CALLBACK_KINDS.includes(kind)) return null;
  if (kind === 'gift' && !item) return null;
  const day = winnipegDay(now);
  const key = kind === 'gift-use'
    ? `gift-use:${giftId ?? safeItem(item, giftKind) ?? 'gift'}:${day}`
    : `${kind}:${issue ?? `${safeVisitorName(name)}:${day}`}`;
  const box = ensureCallbacks(next);
  if (box.seen.includes(key) || box.queue.some((q) => q.key === key)) {
    next.callbacks = box;
    return null;
  }
  const record = {
    id: box.nextId, key, kind,
    name: safeVisitorName(name),
    item: safeItem(item, giftKind),
    giftKind: typeof giftKind === 'string' ? giftKind.slice(0, 30) : null,
    queuedDay: day, dueDay: nextWinnipegDay(now),
    diarisedDay: null, socialisedDay: null,
  };
  box.nextId += 1;
  box.queue = [...box.queue, record].slice(-CALLBACK_QUEUE_KEPT);
  box.seen = [...box.seen, key].slice(-CALLBACK_SEEN_KEPT);
  next.callbacks = box;
  return record;
}

const bare = (item) => String(item ?? 'a gift').replace(/^(a|an|the)\s+/i, '');
// His diary voice, one line per kind, name always in it.
export function callbackDiaryLine(record) {
  if (!record) return '';
  if (record.kind === 'letter') {
    return `Still thinking about ${record.name}'s letter from yesterday. I have read it again, slower. The good parts improved.`;
  }
  if (record.kind === 'gift-use') {
    return `Used the ${bare(record.item)} from ${record.name} again today. Yesterday it was a gift. Today it is furniture with a fan club.`;
  }
  return `The ${bare(record.item)} from ${record.name} has survived its first night here. It has a place, a purpose, and seniority over the spoons.`;
}
// What the daily post is told (reference material for Gemini, already
// moderation-safe): thank by first name, never solicit, never coins.
export function callbackPostLine(record) {
  if (!record) return '';
  const first = record.name === 'a visitor' ? 'a visitor' : record.name.split(' ')[0];
  const what = record.kind === 'letter'
    ? `a kind letter from ${first} yesterday`
    : `the ${bare(record.item)} ${first} left you, which you used again`;
  return `CALLBACK (include this in today's post, deadpan and brief): thank ${first} by name for ${what}. One short sentence is plenty. Do not ask anyone for anything, do not mention coins or money, and do not turn it into an advertisement for your mailbox.`;
}
// Photo caption when the post's picture shows a gift in use.
export function callbackPhotoCaption(record, activity) {
  if (!record || record.kind === 'letter' || !record.item) return null;
  const first = record.name === 'a visitor' ? 'a visitor' : record.name.split(' ')[0];
  return `Me, ${activity || 'at home'}, with the ${bare(record.item)} ${first} left me. It has seniority now.`;
}

// Diary side: every due, not-yet-diarised callback gets its named
// diary entry (at most two a day, oldest first, so a busy mailbox
// never floods the journal). Returns { state, added } — a clone only
// when something changed.
export function applyDueCallbacks(state, { now = new Date(), clock = null, weather = null } = {}) {
  const box = ensureCallbacks(state);
  const today = winnipegDay(now);
  const due = box.queue.filter((q) => !q.diarisedDay && q.dueDay <= today).slice(0, 2);
  if (!due.length) return { state, added: [] };
  const next = structuredClone(state);
  const nbox = ensureCallbacks(next);
  const added = [];
  for (const record of due) {
    const live = nbox.queue.find((q) => q.key === record.key);
    if (!live || live.diarisedDay) continue;
    live.diarisedDay = today;
    const text = callbackDiaryLine(live);
    next.journal = [...(next.journal ?? []), {
      at: now.toISOString(), clock: clock ?? today,
      location: next.now?.location ?? 'home',
      text, weather: weather ?? next.weather?.summary ?? 'unknown',
      source: 'callback-named',
    }].slice(-400);
    added.push(live);
  }
  // fully-told callbacks leave the queue; their keys stay in `seen`
  nbox.queue = nbox.queue.filter((q) => !(q.diarisedDay && q.socialisedDay));
  next.callbacks = nbox;
  return { state: next, added };
}

// Social side: the oldest due callback not yet told in public, or
// null. Intro/event posts never carry one (social.mjs decides).
export function dueSocialCallback(state, now = new Date()) {
  const today = winnipegDay(now);
  return ensureCallbacks(state).queue
    .find((q) => !q.socialisedDay && q.dueDay <= today) ?? null;
}
export function markSocialCallback(next, key, now = new Date()) {
  const box = ensureCallbacks(next);
  const live = box.queue.find((q) => q.key === key);
  if (!live) { next.callbacks = box; return false; }
  live.socialisedDay = winnipegDay(now);
  box.queue = box.queue.filter((q) => !(q.diarisedDay && q.socialisedDay));
  next.callbacks = box;
  return true;
}
