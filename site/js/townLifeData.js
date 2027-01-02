// Phase 1 town life (Dec 25): Mabel's Café and The Daily Crumb
// bakery are enterable, every counter has a named keeper who
// remembers Noodle, and small paid jobs let him earn his coins
// (earning stays primary; gifts stay a capped top-up). Pure data
// + pure state transitions, shared by the brain (Node), the 3D
// page and the tests, like shopData.js.
//
// Geometry is read off the named town specs (townLayout NAMED):
// both stand on Main Street's north side facing south (+z).
//   café   cx 44 cz 18.965 w 7.6 d 7.608, front z 22.769
//   bakery cx 56 cz 18.985 w 7.2 d 7.054, front z 22.512
// The town builder shells these two (walls with a real door gap,
// upper storey solid) and cafe.js furnishes the ground floor;
// the blockers below are the same boxes the visitor slides along
// and the nav audit sweeps.

import { shopLocal } from './shopData.js?v=20270102e';

export const VENUES = {
  cafe: {
    id: 'cafe', name: "Mabel's Café", keeper: 'mabel',
    cx: 44, cz: 18.965, w: 7.6, d: 7.608, floors: 2,
    doorX: 42.1, // cx - w/4, where town.js has always put the door
    windowCx: 45.064, windowW: 4.18, // cx + w*0.14, w*0.55
    counter: { x0: 44.6, x1: 47.5, z0: 16.1, z1: 17.0 },
    tables: [[41.2, 21.5], [44.2, 21.6], [46.3, 20.4]], // clear of door/order/sweep legs (audit)
    menu: [
      { id: 'coffee', name: 'a coffee', price: 2 },
      { id: 'cocoa', name: 'a hot cocoa', price: 2 },
      { id: 'tea', name: 'a pot of tea', price: 2 },
      { id: 'soup', name: 'a bowl of soup', price: 3 },
      { id: 'bun', name: 'a cinnamon bun', price: 2 },
      { id: 'toast', name: 'buttered toast', price: 1 },
    ],
  },
  bakery: {
    id: 'bakery', name: 'The Daily Crumb', keeper: 'petra',
    cx: 56, cz: 18.985, w: 7.2, d: 7.054, floors: 2,
    doorX: 54.2,
    windowCx: 57.008, windowW: 3.96,
    counter: { x0: 56.4, x1: 59.3, z0: 16.3, z1: 17.2 },
    tables: [[53.4, 19.6]], // west wall, clear of door/order legs (audit)
    menu: [
      { id: 'bun', name: 'a cinnamon bun', price: 2 },
      { id: 'loaf', name: 'a small loaf', price: 3 },
      { id: 'muffin', name: 'a bran muffin', price: 2 },
      { id: 'roll', name: 'a dinner roll', price: 1 },
    ],
  },
};
export const VENUE_IDS = Object.keys(VENUES);
export const venueFrontZ = (id) => VENUES[id].cz + VENUES[id].d / 2;
export const venueBackZ = (id) => VENUES[id].cz - VENUES[id].d / 2;
export const VENUE_FLOOR_Y = 0.12;
export const inVenue = (id, x, z) => {
  const v = VENUES[id];
  return Math.abs(x - v.cx) < v.w / 2 && Math.abs(z - v.cz) < v.d / 2;
};
export const venueFloorY = (x, z) => (VENUE_IDS.some((id) => inVenue(id, x, z)) ? VENUE_FLOOR_Y : null);

// where Noodle stands inside: ordering at the counter, seated at a
// table, at the window table, browsing the bakery case, sweeping
export const VENUE_SPOTS = {
  cafeOrder: { pos: [46.0, VENUE_FLOOR_Y, 18.18], face: Math.PI, node: 'cafeIn', pose: 'examine' },
  cafeSit: { pos: [44.2, 0.62, 22.02], face: Math.PI, node: 'cafeIn', pose: 'sit', seated: true },
  cafeWindowSeat: { pos: [46.3, 0.62, 21.25], face: 0, node: 'cafeIn', pose: 'sit', seated: true },
  cafeComputer: { pos: [41.9, VENUE_FLOOR_Y, 18.0], face: Math.PI / 2, node: 'cafeIn', pose: 'examine' }, // the public computer booth
  cafeSweep: { pos: [42.3, VENUE_FLOOR_Y, 19.6], face: 0.6, node: 'cafeIn', pose: 'tinker' },
  bakeryOrder: { pos: [57.8, VENUE_FLOOR_Y, 18.38], face: Math.PI, node: 'bakeryIn', pose: 'examine' },
  bakeryBrowse: { pos: [55.2, VENUE_FLOOR_Y, 18.6], face: Math.PI, node: 'bakeryIn', pose: 'browse' },
};
export const venueDoor = (id) => {
  const v = VENUES[id];
  const front = venueFrontZ(id);
  return {
    outside: [v.doorX, front + 1.1],
    threshold: [v.doorX, front],
    inside: [v.doorX, front - 1.0],
  };
};

// walls with the real door/window openings, counter, display case,
// tables and back shelves — visitor collision + nav audit boxes.
export function venueBlockers(id) {
  const v = VENUES[id];
  const x0 = v.cx - v.w / 2; const x1 = v.cx + v.w / 2;
  const z0 = venueBackZ(id); const z1 = venueFrontZ(id);
  const H = 2.6; // ground-floor ceiling; upper storey is one box
  const B = (ax0, ax1, y0, y1, az0, az1) => ({ x0: ax0, x1: ax1, y0, y1, z0: az0, z1: az1 });
  const door0 = v.doorX - 0.5; const door1 = v.doorX + 0.5;
  const win0 = v.windowCx - v.windowW / 2; const win1 = v.windowCx + v.windowW / 2;
  const boxes = [
    B(x0 - 0.12, x1 + 0.12, H, v.floors * 2.5 + 2.8, z0 - 0.12, z1 + 0.12), // upper storey + roof mass
    B(x0, x1, 0, H, z0 - 0.12, z0 + 0.12), // back wall
    B(x0 - 0.12, x0 + 0.12, 0, H, z0, z1), // west wall
    B(x1 - 0.12, x1 + 0.12, 0, H, z0, z1), // east wall
    // front wall pieces around door (door0..door1) and window
    // (win0..win1, sill 0.35, head 1.9)
    B(x0, door0, 0, H, z1 - 0.12, z1 + 0.12),
    B(door1, win0, 0, H, z1 - 0.12, z1 + 0.12),
    B(win1, x1, 0, H, z1 - 0.12, z1 + 0.12),
    B(win0, win1, 0, 0.35, z1 - 0.12, z1 + 0.12),
    B(win0, win1, 1.9, H, z1 - 0.12, z1 + 0.12),
    B(door0, door1, 2.05, H, z1 - 0.12, z1 + 0.12), // door header
    // counter + display case in front of it, back shelf run
    B(v.counter.x0, v.counter.x1, 0, 1.08, v.counter.z0, v.counter.z1),
    B(v.counter.x0 + 0.15, v.counter.x1 - 0.15, 0, 1.02, v.counter.z1, v.counter.z1 + 0.55),
    B(x0 + 0.25, x1 - 0.25, 0, 2.2, z0 + 0.12, z0 + 0.55),
    // tables (chairs are low and slide-under, like shop stools)
    ...v.tables.map(([tx, tz]) => B(tx - 0.55, tx + 0.55, 0, 0.78, tz - 0.45, tz + 0.45)),
    // the computer booth's desk against the café's west wall
    ...(id === 'cafe' ? [B(x0 + 0.1, x0 + 1.05, 0, 1.2, 17.2, 18.8)] : []),
  ];
  return boxes;
}

// ---- the keepers -----------------------------------------------------------
// One named person behind every counter in Winterpeg. `at` is where
// they stand (behind their counter, facing the room); hours are
// Winnipeg clock hours they are present. Colours dress the figure
// cafe.js builds: coat, apron, hair, skin.
export const KEEPERS = {
  mabel: {
    id: 'mabel', name: 'Mabel', place: "Mabel's Café", venue: 'cafe',
    at: [46.0, 15.75], face: 0, hours: [7, 17],
    coat: 0x7a4a5e, apron: 0xf3ead8, hair: 0x8a8a86, skin: 0xd9a37e, bun: true,
    greetings: [
      'Well now, a customer with excellent ears. Sit anywhere, dear.',
      'Noodle! The usual corner is free. Cocoa weather, I’d say.',
      'There he is. I kept the cinnamon buns where you can see them.',
    ],
  },
  petra: {
    id: 'petra', name: 'Petra', place: 'The Daily Crumb', venue: 'bakery',
    at: [57.8, 15.95], face: 0, hours: [6, 15],
    coat: 0x4a5e7a, apron: 0xf6efe0, hair: 0x4a3220, skin: 0xe3b48f, bun: false,
    greetings: [
      'Morning, Noodle. The buns just came out — mind, they’re warm.',
      'Noodle! Smell that? That’s the second batch behaving itself.',
      'There you are. I saved you the corner bun, the crispy one.',
    ],
  },
  walter: {
    id: 'walter', name: 'Walter', place: 'Timber & Tack', shop: 'hardware',
    at: null, face: null, hours: [8, 17], // placed by shopLocal in cafe.js
    coat: 0x5e4a32, apron: 0x8a6a44, hair: 0x6e6e6a, skin: 0xc98f66, bun: false,
    greetings: [
      'Noodle. Mind the plank stack, it leans with intent.',
      'Back again? The nails missed you. So did I, a bit.',
      'There’s my best customer. What are we building today?',
    ],
  },
  june: {
    id: 'june', name: 'June', place: 'Seed & Soil', shop: 'garden',
    at: null, face: null, hours: [8, 17],
    coat: 0x4a6e4a, apron: 0xd8c9a8, hair: 0x2e2118, skin: 0x8a5a3c, bun: true,
    greetings: [
      'Noodle! The seedlings have been asking after you.',
      'Come in, come in. Smell that soil? That’s the good batch.',
      'There he is. Your garden sent me a list, I swear it did.',
    ],
  },
  ellis: {
    id: 'ellis', name: 'Ellis', place: 'Ink & Paper', shop: 'books',
    at: null, face: null, hours: [9, 18],
    coat: 0x3a4a6e, apron: 0xe8dcc0, hair: 0xb8b0a0, skin: 0xe8c39a, bun: false,
    greetings: [
      'Noodle. A new sketchbook just came in. No pressure.',
      'Ah, my favourite reader. The pencils are sharpened and waiting.',
      'There you are. I put the good paper where you’d find it.',
    ],
  },
};
export const KEEPER_IDS = Object.keys(KEEPERS);
export const keeperForShop = (shopId) => KEEPER_IDS.find((id) => KEEPERS[id].shop === shopId) ?? null;
export const keeperOpen = (id, hour) => {
  const [open, close] = KEEPERS[id]?.hours ?? [0, 24];
  return hour >= open && hour < close;
};

// keeper memory in state.keepers: visits, purchases, jobs done for
// them, last item, familiarity 0..100 (grows slowly, never resets)
export function cleanKeepers(raw) {
  const out = {};
  for (const id of KEEPER_IDS) {
    const k = raw?.[id] && typeof raw[id] === 'object' ? raw[id] : {};
    const num = (v) => (Number.isFinite(Number(v)) ? Math.max(0, Math.round(Number(v))) : 0);
    out[id] = {
      visits: num(k.visits), purchases: num(k.purchases), jobs: num(k.jobs),
      familiarity: Math.min(100, num(k.familiarity)),
      lastAt: typeof k.lastAt === 'string' ? k.lastAt : null,
      lastItem: typeof k.lastItem === 'string' ? k.lastItem.slice(0, 60) : null,
      // Phase 2 friendship memory (phase2Data.friendshipBeat)
      favours: num(k.favours), giftsGiven: num(k.giftsGiven), giftsReceived: num(k.giftsReceived),
      sharedJokes: num(k.sharedJokes),
      preference: typeof k.preference === 'string' ? k.preference.slice(0, 60) : null,
      lastFavourAt: typeof k.lastFavourAt === 'string' ? k.lastFavourAt : null,
      lastGiftAt: typeof k.lastGiftAt === 'string' ? k.lastGiftAt : null,
    };
  }
  return out;
}
export function recordKeeper(next, id, { purchase = null, job = false, stamp = null } = {}) {
  if (!KEEPERS[id]) return null;
  next.keepers = cleanKeepers(next.keepers);
  const k = next.keepers[id];
  k.visits += 1;
  if (purchase) { k.purchases += 1; k.lastItem = String(purchase).slice(0, 60); }
  if (job) k.jobs += 1;
  k.familiarity = Math.min(100, k.familiarity + (purchase || job ? 6 : 3));
  if (stamp) k.lastAt = stamp;
  return k;
}
export function greetingFor(id, memory, favourite = null) {
  const keeper = KEEPERS[id];
  if (!keeper) return '';
  const fam = memory?.familiarity ?? 0;
  const idx = fam >= 40 ? 2 : fam >= 12 ? 1 : 0;
  const base = keeper.greetings[idx];
  // keepers know about his favourite gift once they know him
  if (favourite?.name && fam >= 12) return `${base} How is ${favourite.name} treating you?`;
  return base;
}

// ---- café / bakery orders --------------------------------------------------
export function menuItem(venueId, itemId) {
  return VENUES[venueId]?.menu.find((m) => m.id === itemId) ?? null;
}
// One order at the counter. Returns { venue, item, price } or null
// when he cannot afford it / the item does not exist.
export function applyOrder(next, venueId, itemId, stamp, clock) {
  const item = menuItem(venueId, itemId);
  if (!item) return null;
  next.coins = Number.isFinite(next.coins) ? next.coins : 12;
  if (next.coins < item.price) return null;
  next.coins -= item.price;
  next.ledger ??= [];
  next.ledger.push({ kind: 'cafe', item: item.id, name: item.name, coins: item.price, shop: venueId, at: stamp, clock });
  recordKeeper(next, VENUES[venueId].keeper, { purchase: item.name, stamp });
  return { venue: venueId, item: item.id, name: item.name, price: item.price };
}

// ---- earning jobs ----------------------------------------------------------
// Small real jobs around town. Pay is bounded (3-6 coins), each
// job cools down for a day or more, at most two jobs a day, and
// the brain only offers them when he is awake, fed enough to work
// and the place is reachable — earning, never a grind loop.
export const JOBS = {
  'bakery-delivery': {
    id: 'bakery-delivery', title: 'delivering buns for Petra', keeper: 'petra',
    location: 'town', spot: 'bakeryOrder', pay: 5, cooldownHours: 36,
    activity: 'delivering a box of buns from the bakery',
    thought: 'Petra trusted me with a whole box of warm buns and an address. I did not eat any. Growth.',
    say: 'Delivery! Warm buns, coming through!',
  },
  'cafe-sweep': {
    id: 'cafe-sweep', title: 'sweeping Mabel’s café', keeper: 'mabel',
    location: 'town', spot: 'cafeSweep', pay: 3, cooldownHours: 24,
    activity: 'sweeping the café floor for Mabel',
    thought: 'Mabel pays in coins and approval. The crumbs never stood a chance.',
    say: 'Sweep sweep. Professional crumb removal.',
  },
  'shop-stocking': {
    id: 'shop-stocking', title: 'stocking shop shelves', keeper: 'walter',
    location: 'shops', spot: 'hardwareBrowse', pay: 4, cooldownHours: 30,
    activity: 'stocking shelves at Timber & Tack for Walter',
    thought: 'Walter let me arrange the paint pots by colour. He pretended not to watch. He watched.',
    say: 'Stocked! Sorted! Slightly smug!',
  },
  'library-shelving': {
    id: 'library-shelving', title: 'shelving books at the library', keeper: null,
    location: 'library', spot: 'libShelf', pay: 4, cooldownHours: 30,
    activity: 'shelving returned books at the library',
    thought: 'Every returned book has a home and I know the way. The stacks approve of me.',
    say: 'Shelved. In order. Beautiful.',
  },
  'park-cleanup': {
    id: 'park-cleanup', title: 'tidying Centennial Park', keeper: null,
    location: 'park', spot: 'parkPond', pay: 3, cooldownHours: 24,
    activity: 'tidying litter around the skating pond',
    thought: 'The park looks better and my purse feels heavier. Both are correct.',
    say: 'Tidy park, tidy Noodle.',
  },
};
export const JOB_IDS = Object.keys(JOBS);
export const JOBS_PER_DAY = 2;

export function cleanJobs(raw) {
  const history = Array.isArray(raw?.history) ? raw.history.filter((h) => h && JOBS[h.id]).slice(-40) : [];
  return { history, earned: Number.isFinite(Number(raw?.earned)) ? Math.max(0, Math.round(Number(raw.earned))) : 0 };
}
const hoursSince = (iso, now) => (iso ? (now - new Date(iso)) / 3600e3 : Infinity);

export function eligibleJobs(state, { now = new Date(), allowed = [], hour = 12 } = {}) {
  const jobs = cleanJobs(state.jobs);
  // M1: the 2-jobs cap is per Winnipeg day, not UTC (UTC let him work
  // 4 jobs in one Winnipeg evening across the UTC midnight line).
  const winnipegDay = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Winnipeg', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const today = winnipegDay(now);
  const doneToday = jobs.history.filter((h) => h.at && winnipegDay(new Date(h.at)) === today).length;
  if (doneToday >= JOBS_PER_DAY) return [];
  if ((state.energy ?? 80) < 25) return [];
  if ((state.needs?.hunger ?? 0) >= 85) return []; // eat first, work after
  return JOB_IDS.filter((id) => {
    const job = JOBS[id];
    if (!allowed.includes(job.location)) return false;
    if (job.keeper && !keeperOpen(job.keeper, hour)) return false;
    const last = [...jobs.history].reverse().find((h) => h.id === id);
    return hoursSince(last?.at, now) >= job.cooldownHours;
  });
}

// The brain's job picker: needs and personality lean the choice
// (low purse wants work, tidy wants sweeping/shelving, sociable
// wants the delivery round), chance stays bounded so most days
// are still his own.
export function chooseJob(state, { now = new Date(), allowed = [], hour = 12, rand = Math.random } = {}) {
  const eligible = eligibleJobs(state, { now, allowed, hour });
  if (!eligible.length) return null;
  const coins = Number.isFinite(state.coins) ? state.coins : 12;
  const traits = state.personality?.traits ?? {};
  // poor purse looks for work any day; otherwise job offers only
  // surface every few decisions, so most days stay his own
  if (coins >= 8 && (state.ticks ?? 0) % 6 !== 3) return null;
  const appetite = coins < 8 ? 0.55 : 0.5;
  if (rand() >= appetite) return null;
  const score = (id) => {
    let s = rand();
    if (id === 'cafe-sweep' || id === 'library-shelving') s += (traits.tidiness ?? 50) / 120;
    if (id === 'bakery-delivery') s += (traits.sociability ?? 50) / 120;
    if (id === 'park-cleanup') s += (state.needs?.happiness ?? 50) < 45 ? 0.35 : 0;
    return s;
  };
  return eligible.sort((a, b) => score(b) - score(a))[0];
}

// Do the job: pay into the purse, ledger + history, keeper memory.
// Returns the job record or null when ineligible (cooldown, cap,
// closed keeper, wrong place) — the decision then just lives its
// activity without pay, never a double-pay.
export function applyJob(next, jobId, { now = new Date(), allowed = [], hour = 12, stamp = null, clock = null } = {}) {
  const job = JOBS[jobId];
  if (!job) return null;
  if (!eligibleJobs(next, { now, allowed, hour }).includes(jobId)) return null;
  next.coins = (Number.isFinite(next.coins) ? next.coins : 12) + job.pay;
  next.jobs = cleanJobs(next.jobs);
  const record = { id: jobId, title: job.title, pay: job.pay, at: stamp ?? now.toISOString() };
  next.jobs.history.push(record);
  next.jobs.history = next.jobs.history.slice(-40);
  next.jobs.earned += job.pay;
  next.ledger ??= [];
  next.ledger.push({ kind: 'job', item: jobId, name: job.title, coins: job.pay, shop: job.keeper ? (KEEPERS[job.keeper].shop ?? KEEPERS[job.keeper].venue) : null, at: record.at, clock });
  if (job.keeper) recordKeeper(next, job.keeper, { job: true, stamp: record.at });
  return record;
}

// behind-counter spots for the three shop keepers (shop-local),
// shared by cafe.js figures and the collision boxes below
export const SHOP_KEEPER_LOCAL = {
  hardware: [-1.3, 2.52], garden: [-0.4, 2.52], books: [-1.5, 2.52], // behind the counter (z 1.72-2.28), clear of Noodle's counter spot
};
// keepers are solid people (Dec 25 runtime collision)
export function keeperBlockers() {
  return KEEPER_IDS.map((id) => {
    const keeper = KEEPERS[id];
    let x; let z; let y = VENUE_FLOOR_Y;
    if (keeper.venue) { [x, z] = keeper.at; } else {
      const [lx, lz] = SHOP_KEEPER_LOCAL[keeper.shop];
      [x, z] = shopLocal(keeper.shop, lx, lz);
      y = 0.22;
    }
    return {
      name: `keeper ${keeper.name}`,
      x0: x - 0.3, x1: x + 0.3, y0: y, y1: y + 1.85, z0: z - 0.24, z1: z + 0.24,
    };
  });
}
