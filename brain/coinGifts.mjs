// Money gifts (Dec 24, at the user's direction): coins left in his
// mailbox go into his purse, not on the shelf — but limited, so nobody
// can gift him millions. At most 50 coins are credited per letter and
// at most 100 per Winnipeg day; anything beyond that is kindly not
// kept ("the rest went to the town fountain").

export const COIN_GIFT_PER_LETTER_CAP = 50;
export const COIN_GIFT_PER_DAY_CAP = 100;
export const COIN_GIFT_DEFAULT = 5; // "some coins", no amount stated
export const COIN_PURSE_DEFAULT = 10; // a purse/piggy bank, no amount stated

const ONES = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7,
  eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13,
  fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18,
  nineteen: 19,
};
const TENS = {
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70,
  eighty: 80, ninety: 90,
};
const SCALES = { hundred: 100, thousand: 1000, million: 1_000_000, billion: 1_000_000_000 };

// "twenty-five", "one hundred and fifty", "a million" -> a number, or null
function numberWords(text) {
  const words = String(text).toLowerCase().replace(/-/g, ' ').split(/\s+/).filter(Boolean);
  let total = 0;
  let current = 0;
  let seen = false;
  for (const word of words) {
    if (word === 'and') continue;
    if (word === 'a' || word === 'an') { if (!seen) { current += 1; seen = true; } continue; }
    if (word in ONES) { current += ONES[word]; seen = true; continue; }
    if (word in TENS) { current += TENS[word]; seen = true; continue; }
    if (word in SCALES) {
      const scale = SCALES[word];
      if (scale === 100) current = Math.max(1, current) * 100;
      else { total += Math.max(1, current) * scale; current = 0; }
      seen = true;
      continue;
    }
    return null;
  }
  return seen ? total + current : null;
}

const NUM = String.raw`(?:\d[\d,]*(?:\.\d+)?|(?:a|an|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|billion|and|[- ])+?)`;

// unit -> coins per unit. Dollars/bucks count 1:1 as coins; a loonie is
// a dollar, a toonie two, small change rounds to whole coins.
const UNITS = [
  [/coins?|loonies|loonie|dollars?|bucks?|cash|money/, 1],
  [/toonies|toonie/, 2],
  [/quarters?/, 0.25],
  [/dimes?/, 0.1],
  [/nickels?/, 0.05],
  [/pennies|penny|cents?/, 0.01],
];
const MONEY_WORD = /(\$\s*\d|\b(coins?|cash|money|dollars?|bucks?|loonies|loonie|toonies|toonie|quarters?|dimes?|nickels?|pennies|penny|coin purse|purse of coins|piggy bank|banknotes?|bills?)\b)/;

function amountIn(text) {
  const t = String(text ?? '').toLowerCase();
  // "$20", "$1,000,000" — dollars, 1:1
  const dollar = t.match(/\$\s*([\d,]+(?:\.\d+)?)/);
  if (dollar) return Number(dollar[1].replace(/,/g, ''));
  // "<amount> <unit>": 50 coins, fifty coins, a million dollars, 3 toonies
  for (const [unit, per] of UNITS) {
    const m = t.match(new RegExp(`\\b(${NUM})\\s+(?:gold\\s+|silver\\s+|shiny\\s+)?(?:${unit.source})\\b`));
    if (m) {
      const raw = /^[\d,]/.test(m[1].trim())
        ? Number(m[1].replace(/,/g, ''))
        : numberWords(m[1]);
      if (Number.isFinite(raw)) return raw * per;
    }
  }
  // "coins: 50" / "money - twenty"
  const trailing = t.match(new RegExp(`\\b(?:coins?|cash|money|dollars?)\\b[^a-z0-9]{0,3}(${NUM})\\b`));
  if (trailing) {
    const raw = /^[\d,]/.test(trailing[1].trim())
      ? Number(trailing[1].replace(/,/g, ''))
      : numberWords(trailing[1]);
    if (Number.isFinite(raw)) return raw;
  }
  return null;
}

// Is this gift money, and how much was offered (before caps)?
// Returns { offered } in whole coins, or null for a non-money gift.
// Chocolate/candy coins are a treat, not currency.
export function parseMoneyGift(item, message = '') {
  const itemText = String(item ?? '').toLowerCase();
  const messageText = String(message ?? '').toLowerCase();
  const isMoneyText = (t) => MONEY_WORD.test(t) && !/\b(chocolate|candy)\s+coins?\b/.test(t);
  const inItem = itemText && isMoneyText(itemText);
  const inMessage = isMoneyText(messageText);
  if (!inItem && !inMessage) return null;
  // the item line is the gift; the message only supplies the amount
  // when the item itself names no figure ("some coins" + "here's 20")
  let offered = inItem ? amountIn(itemText) : null;
  if (offered === null) offered = amountIn(messageText);
  if (offered === null && inItem) {
    // "some cash" + "here is 30 for the shops": a bare figure in the
    // message is the amount when the item named none
    const bare = messageText.match(/\b(\d[\d,]*)\b/);
    if (bare) offered = Number(bare[1].replace(/,/g, ''));
  }
  const purse = /\b(coin purse|purse of coins|piggy bank)\b/.test(`${itemText} ${messageText}`);
  // "a coin purse" parses as one coin; a purse with no real figure
  // stated holds the purse default instead
  if (purse && (offered === null || offered <= 1)) offered = COIN_PURSE_DEFAULT;
  if (offered === null) offered = COIN_GIFT_DEFAULT;
  return { offered: Math.max(0, Math.round(offered)), fromItem: Boolean(inItem) };
}

export const winnipegDate = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);

export function cleanCoinGifts(raw) {
  const c = raw && typeof raw === 'object' ? raw : {};
  return {
    date: typeof c.date === 'string' ? c.date : null,
    creditedToday: Number.isFinite(c.creditedToday) ? Math.max(0, Math.min(COIN_GIFT_PER_DAY_CAP, Math.round(c.creditedToday))) : 0,
    shelfCoinsCreditedAt: typeof c.shelfCoinsCreditedAt === 'string' ? c.shelfCoinsCreditedAt : null,
    shelfCoinsCredited: Number.isFinite(c.shelfCoinsCredited) ? Math.max(0, Math.round(c.shelfCoinsCredited)) : 0,
  };
}

// Credit one letter's money gift against the caps. Mutates `state`
// (callers pass their working clone). Returns what landed in the jar
// and what kindly did not.
export function creditCoinGift(state, offered, now = new Date()) {
  const today = winnipegDate(now);
  const track = cleanCoinGifts(state.coinGifts);
  if (track.date !== today) { track.date = today; track.creditedToday = 0; }
  const wanted = Math.max(0, Math.round(Number(offered) || 0));
  const credited = Math.min(wanted, COIN_GIFT_PER_LETTER_CAP, COIN_GIFT_PER_DAY_CAP - track.creditedToday);
  track.creditedToday += credited;
  state.coinGifts = track;
  state.coins = (Number.isFinite(state.coins) ? state.coins : 12) + credited;
  return { credited, excess: wanted - credited, balance: state.coins, creditedToday: track.creditedToday };
}

// One-time retroactive conversion: money that reached the shelf before
// this rule (the "50 coins" of Dec 22) goes into the purse instead.
// State-driven and idempotent — the flag is set in the same write that
// credits, inside the wake, so it can never double-credit or race a
// scheduled state write. The old letter is not charged against
// today's daily cap; it was capped per-letter when it arrived.
export function migrateShelfCoins(state, now = new Date()) {
  const track = cleanCoinGifts(state.coinGifts);
  if (track.shelfCoinsCreditedAt) return { state, changed: false, credited: 0, removed: [] };
  const next = structuredClone(state);
  const kept = [];
  const removed = [];
  let credited = 0;
  for (const gift of next.gifts ?? []) {
    const money = parseMoneyGift(gift?.name);
    if (money) {
      credited += Math.min(money.offered, COIN_GIFT_PER_LETTER_CAP);
      removed.push(gift.name);
    } else kept.push(gift);
  }
  next.gifts = kept;
  next.coins = (Number.isFinite(next.coins) ? next.coins : 12) + credited;
  next.coinGifts = {
    ...track,
    shelfCoinsCreditedAt: now.toISOString(),
    shelfCoinsCredited: credited,
  };
  if (credited > 0) {
    next.ledger = [...(next.ledger ?? []), {
      kind: 'gift', name: removed.join(', '), coins: credited, shop: null, at: now.toISOString(),
    }].slice(-60);
  }
  return { state: next, changed: true, credited, removed };
}

export function coinGiftLine({ credited, excess }) {
  if (credited > 0 && excess > 0) {
    return `I kept ${credited} coin${credited === 1 ? '' : 's'} in my jar — that is all that fits — and the rest went to the town fountain, where it can be lucky for everyone.`;
  }
  if (credited > 0) return `The ${credited} coin${credited === 1 ? '' : 's'} went straight into my jar. It clinked. I clinked back.`;
  return 'My jar is full for today, so the coins went to the town fountain, where they can be lucky for everyone.';
}
