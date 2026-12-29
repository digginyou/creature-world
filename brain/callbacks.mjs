// Tomorrow-proof callbacks (Dec 29), viral-scale edition: a letter, a
// gift, or a gift he actually used today is remembered tomorrow — but
// a hundred visitors must never become a hundred thank-yous. Caps are
// hard: at most TWO named diary entries and ONE named social thank-you
// per Winnipeg day; everything beyond that folds into ONE aggregate
// line ("12 visitors left things today. I have filed them under
// important.") in the diary and, once, in the daily post. Named
// records expire after a short grace window and fold into the
// aggregate rather than thanking someone weeks late. Priority:
// gift-use > gift > letter, then oldest first. Coin gifts never queue
// (money is never posted about). Names/items pass the mailbox
// moderation walls; dedupe keys make a re-run wake harmless.
import { safeVisitorName, isBlockedText, cleanUntrusted } from './safety.mjs';
import { giftKindLabel } from '../site/js/giftKinds.js';

export const CALLBACK_QUEUE_KEPT = 12;
export const CALLBACK_SEEN_KEPT = 600;
export const CALLBACK_KINDS = ['letter', 'gift', 'gift-use'];
export const CALLBACK_DIARY_NAMED_PER_DAY = 2;
export const CALLBACK_SOCIAL_NAMED_PER_DAY = 1;
export const CALLBACK_EXPIRY_DAYS = 2;
export const CALLBACK_CARRYOVER_KEPT = 2;
const PRIORITY = { 'gift-use': 3, gift: 2, letter: 1 };

export const winnipegDay = (now = new Date()) =>
  now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });
const shiftDay = (dayStr, days) => {
  const [y, m, d] = String(dayStr).split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12) + days * 86400000).toISOString().slice(0, 10);
};
export function nextWinnipegDay(now = new Date()) {
  return shiftDay(winnipegDay(now), 1);
}

const safeItem = (item, kind) => {
  if (typeof item !== 'string' || !item.trim()) return null;
  if (isBlockedText(item)) return `a ${giftKindLabel({ name: item, kind })}`;
  return cleanUntrusted(item, 60) || `a ${giftKindLabel({ name: item, kind })}`;
};
const isCoinGift = (item, giftKind) =>
  /^(coins?|money|cash)$/i.test(String(giftKind ?? '').trim()) ||
  /^\s*(a\s+|an\s+|the\s+)?(pile\s+of\s+|jar\s+of\s+|bag\s+of\s+)?coins?\s*$/i.test(String(item ?? ''));

const cleanOverflow = (o) => {
  if (!o || typeof o !== 'object' || !(o.count > 0)) return null;
  const count = Math.min(100000, Math.floor(o.count));
  const told = (v) => Math.max(0, Math.min(count, Math.floor(v) || 0));
  return {
    count,
    letters: told(o.letters), gifts: told(o.gifts), giftUses: told(o.giftUses),
    dueDay: typeof o.dueDay === 'string' ? o.dueDay : null,
    diaryTold: told(o.diaryTold), socialTold: told(o.socialTold),
  };
};

export function ensureCallbacks(state) {
  const c = state?.callbacks && typeof state.callbacks === 'object' ? state.callbacks : {};
  return {
    queue: Array.isArray(c.queue) ? c.queue.filter((q) => q && CALLBACK_KINDS.includes(q.kind) && q.key).slice(-CALLBACK_QUEUE_KEPT) : [],
    seen: Array.isArray(c.seen) ? [...new Set(c.seen.filter((k) => typeof k === 'string'))].slice(-CALLBACK_SEEN_KEPT) : [],
    nextId: Number.isInteger(c.nextId) && c.nextId > 0 ? c.nextId : 1,
    overflow: cleanOverflow(c.overflow),
    diaryDay: typeof c.diaryDay === 'string' ? c.diaryDay : null,
    diaryNamedToday: Number.isInteger(c.diaryNamedToday) ? c.diaryNamedToday : 0,
    diaryAggregateDay: typeof c.diaryAggregateDay === 'string' ? c.diaryAggregateDay : null,
    socialDay: typeof c.socialDay === 'string' ? c.socialDay : null,
  };
}

function foldOverflow(box, kind, dueDay) {
  const o = box.overflow ?? { count: 0, letters: 0, gifts: 0, giftUses: 0, dueDay: null, diaryTold: 0, socialTold: 0 };
  o.count += 1;
  if (kind === 'letter') o.letters += 1;
  else if (kind === 'gift-use') o.giftUses += 1;
  else o.gifts += 1;
  if (!o.dueDay || (dueDay && dueDay < o.dueDay)) o.dueDay = dueDay ?? o.dueDay;
  box.overflow = o;
}
function settleOverflow(box) {
  const o = box.overflow;
  if (o && o.diaryTold >= o.count && o.socialTold >= o.count) box.overflow = null;
}
const byPriority = (a, b) =>
  (PRIORITY[b.kind] - PRIORITY[a.kind]) ||
  String(a.dueDay).localeCompare(String(b.dueDay)) ||
  (a.id - b.id);

export function enqueueCallback(next, { kind, name, item = null, giftKind = null, issue = null, giftId = null, now = new Date() } = {}) {
  if (!CALLBACK_KINDS.includes(kind)) return null;
  if (kind === 'gift' && !item) return null;
  if (kind !== 'letter' && isCoinGift(item, giftKind)) return null;
  const day = winnipegDay(now);
  const key = kind === 'gift-use'
    ? `gift-use:${giftId ?? safeItem(item, giftKind) ?? 'gift'}:${day}`
    : `${kind}:${issue ?? `${safeVisitorName(name)}:${day}`}`;
  const box = ensureCallbacks(next);
  if (box.seen.includes(key) || box.queue.some((q) => q.key === key)) {
    next.callbacks = box;
    return null;
  }
  box.seen = [...box.seen, key].slice(-CALLBACK_SEEN_KEPT);
  const record = {
    id: box.nextId, key, kind,
    name: safeVisitorName(name),
    item: safeItem(item, giftKind),
    giftKind: typeof giftKind === 'string' ? giftKind.slice(0, 30) : null,
    queuedDay: day, dueDay: nextWinnipegDay(now),
    diarisedDay: null, socialisedDay: null,
  };
  box.nextId += 1;
  if (box.queue.length >= CALLBACK_QUEUE_KEPT) {
    const lowest = [...box.queue].sort(byPriority).at(-1);
    if (PRIORITY[kind] <= PRIORITY[lowest.kind]) {
      foldOverflow(box, kind, record.dueDay);
      next.callbacks = box;
      return null;
    }
    box.queue = box.queue.filter((q) => q.key !== lowest.key);
    foldOverflow(box, lowest.kind, lowest.dueDay);
  }
  box.queue = [...box.queue, record];
  next.callbacks = box;
  return record;
}

const bare = (item) => String(item ?? 'a gift').replace(/^(a|an|the)\s+/i, '');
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
export function callbackAggregateLine(count) {
  if (!(count > 0)) return '';
  if (count === 1) return 'One more visitor left something today. I have filed it under important.';
  return `${count} visitors left things today. I have filed them under important.`;
}
export function callbackPostLine(record) {
  if (!record) return '';
  const first = record.name === 'a visitor' ? 'a visitor' : record.name.split(' ')[0];
  const what = record.kind === 'letter'
    ? `a kind letter from ${first} yesterday`
    : `the ${bare(record.item)} ${first} left you, which you used again`;
  return `CALLBACK (include this in today's post, deadpan and brief): thank ${first} by name for ${what}. One short sentence is plenty. Do not ask anyone for anything, do not mention coins or money, and do not turn it into an advertisement for your mailbox.`;
}
export function callbackAggregatePostLine(count) {
  if (!(count > 0)) return '';
  return `CALLBACK CROWD (include this in today's post, deadpan and brief, no names): many visitors left letters or gifts. Say something like "${callbackAggregateLine(count)}" One short sentence is plenty. Do not ask anyone for anything and do not mention coins or money.`;
}
export function callbackPhotoCaption(record, activity) {
  if (!record || record.kind === 'letter' || !record.item) return null;
  const first = record.name === 'a visitor' ? 'a visitor' : record.name.split(' ')[0];
  return `Me, ${activity || 'at home'}, with the ${bare(record.item)} ${first} left me. It has seniority now.`;
}

function expireStale(box, today) {
  const cutoff = shiftDay(today, -CALLBACK_EXPIRY_DAYS);
  const stale = box.queue.filter((q) => q.dueDay < cutoff);
  if (!stale.length) return 0;
  box.queue = box.queue.filter((q) => q.dueDay >= cutoff);
  for (const q of stale) foldOverflow(box, q.kind, today);
  return stale.length;
}

export function applyDueCallbacks(state, { now = new Date(), clock = null, weather = null } = {}) {
  const today = winnipegDay(now);
  const probe = ensureCallbacks(state);
  const dueCount = probe.queue.filter((q) => !q.diarisedDay && q.dueDay <= today).length;
  const overflowDue = probe.overflow && probe.overflow.dueDay <= today && probe.overflow.count > probe.overflow.diaryTold;
  const hasStale = probe.queue.some((q) => q.dueDay < shiftDay(today, -CALLBACK_EXPIRY_DAYS));
  if (!dueCount && !overflowDue && !hasStale) return { state, added: [], aggregate: 0 };
  const next = structuredClone(state);
  const box = ensureCallbacks(next);
  if (box.diaryDay !== today) { box.diaryDay = today; box.diaryNamedToday = 0; }
  expireStale(box, today);
  const added = [];
  const journal = (text, source) => {
    next.journal = [...(next.journal ?? []), {
      at: now.toISOString(), clock: clock ?? today,
      location: next.now?.location ?? 'home',
      text, weather: weather ?? next.weather?.summary ?? 'unknown',
      source,
    }].slice(-400);
  };
  const slots = Math.max(0, CALLBACK_DIARY_NAMED_PER_DAY - box.diaryNamedToday);
  const due = box.queue.filter((q) => !q.diarisedDay && q.dueDay <= today).sort(byPriority);
  for (const record of due.slice(0, slots)) {
    record.diarisedDay = today;
    box.diaryNamedToday += 1;
    journal(callbackDiaryLine(record), 'callback-named');
    added.push(record);
  }
  const rest = due.slice(slots).filter((q) => !q.diarisedDay);
  const fold = rest.slice(CALLBACK_CARRYOVER_KEPT);
  if (fold.length) {
    const foldKeys = new Set(fold.map((q) => q.key));
    box.queue = box.queue.filter((q) => !foldKeys.has(q.key));
    for (const q of fold) if (!q.socialisedDay) foldOverflow(box, q.kind, today);
  }
  let aggregate = 0;
  if (box.overflow && box.overflow.dueDay <= today && box.diaryAggregateDay !== today) {
    aggregate = box.overflow.count - box.overflow.diaryTold;
    if (aggregate > 0) {
      journal(callbackAggregateLine(aggregate), 'callback-aggregate');
      box.overflow.diaryTold = box.overflow.count;
      box.diaryAggregateDay = today;
    }
  }
  box.queue = box.queue.filter((q) => !(q.diarisedDay && q.socialisedDay));
  settleOverflow(box);
  next.callbacks = box;
  return { state: next, added, aggregate };
}

export function dueSocialCallback(state, now = new Date()) {
  const today = winnipegDay(now);
  const box = ensureCallbacks(state);
  if (box.socialDay === today) return null;
  const cutoff = shiftDay(today, -CALLBACK_EXPIRY_DAYS);
  return box.queue
    .filter((q) => !q.socialisedDay && q.dueDay <= today && q.dueDay >= cutoff)
    .sort(byPriority)[0] ?? null;
}
export function dueSocialAggregate(state, now = new Date()) {
  const today = winnipegDay(now);
  const box = ensureCallbacks(state);
  if (box.socialDay === today || !box.overflow || box.overflow.dueDay > today) return 0;
  return Math.max(0, box.overflow.count - box.overflow.socialTold);
}
export function markSocialCallback(next, key, now = new Date()) {
  const box = ensureCallbacks(next);
  const live = box.queue.find((q) => q.key === key);
  if (!live) { next.callbacks = box; return false; }
  live.socialisedDay = winnipegDay(now);
  box.socialDay = winnipegDay(now);
  box.queue = box.queue.filter((q) => !(q.diarisedDay && q.socialisedDay));
  next.callbacks = box;
  return true;
}
export function markSocialAggregate(next, now = new Date()) {
  const box = ensureCallbacks(next);
  if (!box.overflow) { next.callbacks = box; return false; }
  box.overflow.socialTold = box.overflow.count;
  box.socialDay = winnipegDay(now);
  settleOverflow(box);
  next.callbacks = box;
  return true;
}
