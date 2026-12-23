// The three shops at the end of the trail from his front door, and
// the small economy around them. Shared by the brain (Node) and the 3D
// page, like growth.js and rules.js.
//
// Rebuilt Dec 23 at town scale (the user's call: the old shops were
// puny next to Winterpeg). One proportion system everywhere now:
// door 1.9, floor 2.5, two storeys 5.6 with the footing, ridge ~7.3
// — the same numbers the town buildings use (floors*2.5+0.6).
export const SHOP_DIM = {
  w: 6.6, d: 5.6, front: 2.8, wallTop: 5.18, ridge: 7.3,
  window: { x: -1.5, w: 2.6, y0: 0.7, y1: 2.6 },
  door: { x: 1.7, w: 1.0, h: 1.9 },
};

// each shop is its own building around the clearing south of the
// meadow, fronts facing north up the trail; `at` is the building centre
export const SHOPS = {
  hardware: { name: 'Timber & Tack', trade: 'hardware and craft supplies', at: [-13.8, 29.6], wall: 0x9a4a38, trim: 0x5a2e20, awning: ['#b8503c', '#f3ead8'], sign: '#3a2418' },
  garden: { name: 'Seed & Soil', trade: 'garden supplies', at: [-4, 30.2], wall: 0x5f7a44, trim: 0x35482a, awning: ['#5f7a44', '#f3ead8'], sign: '#2e4224' },
  books: { name: 'Ink & Paper', trade: 'books and paper goods', at: [5.8, 29.6], wall: 0x3f5a78, trim: 0x24364a, awning: ['#3f5a78', '#e8dcc0'], sign: '#1d2c3e' },
};
export const SHOP_IDS = Object.keys(SHOPS);

// where each shop's big sign hangs, in building-local terms (the buildings
// face north, so world x = centre x - local x, world z = centre z - local z).
// Centred over the shopfront, between the ground-floor windows and the
// upper storey, where a visitor on foot reads it from the plaza.
export const SIGN_AT = {
  hardware: { x: 0, y: 3.75, z: 2.88 },
  // the glasshouse sign hangs on the eave fascia, proud of the glass
  // and the roof slope: mounted flat on the glass it sat half behind
  // the glowing roof panes and washed out after dark
  garden: { x: 0, y: 5.35, z: 3.22 },
  books: { x: 0, y: 3.65, z: 2.88 },
};
// the glasshouse's front geometry, shared with the tests: the glass
// plane, the eave the roof slopes up from, and the ridge
export const GLASSHOUSE = { glassZ: 2.8, eaveY: 5.0, ridgeY: 6.9, halfSpan: 3.1 };
// the roof slope's height above a building-local z on the front slope
export const roofSlopeY = (z) => GLASSHOUSE.eaveY
  + ((GLASSHOUSE.halfSpan - z) * (GLASSHOUSE.ridgeY - GLASSHOUSE.eaveY)) / GLASSHOUSE.halfSpan;
export const signWorld = (id) => {
  const [cx, cz] = SHOPS[id].at;
  const s = SIGN_AT[id];
  return [cx - s.x, s.y, cz - s.z];
};

// how the signs are lettered and lit, shared with the tests: a big
// board texture so the lettering stays crisp from the plaza, a
// warm emissive so the letters glow after dark (the sign material rides
// the pane curve in main.js: faint by day, bright at night), and a
// little lamp over each sign washing its face
export const SIGN_STYLE = {
  canvasW: 1350, canvasH: 270, namePx: 150, tradePx: 64,
  emissive: 0xffe9c4, boardW: 4.0, boardH: 0.8,
  lampBase: 3.2, lampDist: 7, lampDecay: 2, lampUp: 0.55, lampOut: 0.8,
};
// the solid board behind the glasshouse sign, so it reads against dark
// wood instead of the shop's own glowing glass (offsets from the sign's
// centre, building-local: dz is toward the glass). It frames the sign
// board with a real margin on every side, and its back stands clear of
// the roof slope's front edge (z = GLASSHOUSE.halfSpan)
export const SIGN_BACKING = { w: 4.5, h: 1.15, dz: -0.06, t: 0.05 };
export const signLampWorld = (id) => {
  const [x, y, z] = signWorld(id);
  // the buildings face north, so out in front of the face is -z in world
  return [x, y + SIGN_STYLE.lampUp, z - SIGN_STYLE.lampOut];
};

// the plaza apron in front of the shops, and how its dirt feathers into
// the meadow instead of ending at a straight rectangle edge
export const APRON = { cx: -4, cz: 24.4, w: 31, d: 6.6, feather: 1.5 };
export function apronAlpha(x, z) {
  const dx = Math.abs(x - APRON.cx) - (APRON.w / 2 - APRON.feather);
  const dz = Math.abs(z - APRON.cz) - (APRON.d / 2 - APRON.feather);
  const t = Math.max(dx, dz) / APRON.feather;
  if (t <= 0) return 1;
  if (t >= 1) return 0;
  const s = 1 - t;
  return s * s * (3 - 2 * s);
}

// where he stands to browse a window or trade at a counter: the buildings
// face north, so the shop window (local x -1.5) stands east of centre
// and the counter shelf (local x -0.4, or the bookshop bay at -1.5)
// just west of it; both a comfortable step back from the glass
export function shopSpotPos(id, kind) {
  const [cx, cz] = SHOPS[id].at;
  if (kind === 'counter') return id === 'books' ? [cx + 1.5, cz - 4.15] : [cx + 0.4, cz - 3.7];
  return [cx + 1.5, cz - 3.7];
}

// the trail: straight away from the front of the house, across the meadow
// to the shops clearing
export const TRAIL = [[-4, 0.6], [-4.05, 3], [-3.95, 6], [-4.1, 9.5], [-4, 13], [-4.05, 16.5], [-4, 20], [-4, 22.8]];
function segDist(x, z, [ax, az], [bx, bz]) {
  const dx = bx - ax;
  const dz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - (ax + dx * t), z - (az + dz * t));
}
export const nearTrail = (x, z, d = 1) => TRAIL.some((p, i) => i > 0 && segDist(x, z, TRAIL[i - 1], p) < d);

// the clearing the shops stand in, so the wild scatter keeps out of it
export const SHOPS_CLEARING = { x0: -19.5, x1: 12, z0: 20, z1: 35 };
export const inShops = (x, z) => x > SHOPS_CLEARING.x0 && x < SHOPS_CLEARING.x1 && z > SHOPS_CLEARING.z0 && z < SHOPS_CLEARING.z1;
// the trail corridor stays clear of trees so the walk south to the
// shops (and the view down it) is open; scatter exclusion only, now
// that the visitor walks instead of orbiting
export const inShopView = (x, z) => x > -8.5 && x < 0.5 && z > -2 && z < 24;

// kind 'supply' goods land in his supplies; kind 'hobby' goods change his life a little
export const GOODS = {
  plank: { name: 'a plank', shop: 'hardware', price: 2, kind: 'supply' },
  nails: { name: 'a tin of nails', shop: 'hardware', price: 1, kind: 'supply' },
  screws: { name: 'a packet of screws', shop: 'hardware', price: 1, kind: 'supply' },
  paint: { name: 'a pot of paint', shop: 'hardware', price: 2, kind: 'supply' },
  hinges: { name: 'a pair of hinges', shop: 'hardware', price: 2, kind: 'supply' },
  glass: { name: 'a pane of glass', shop: 'hardware', price: 3, kind: 'supply' },
  sandpaper: { name: 'a sheet of sandpaper', shop: 'hardware', price: 1, kind: 'supply' },
  glue: { name: 'a bottle of glue', shop: 'hardware', price: 2, kind: 'supply' },
  fabric: { name: 'a bolt of fabric', shop: 'hardware', price: 2, kind: 'supply' },
  string: { name: 'a ball of string', shop: 'hardware', price: 1, kind: 'supply' },
  seeds: { name: 'a packet of seeds', shop: 'garden', price: 1, kind: 'supply' },
  pot: { name: 'a terracotta pot', shop: 'garden', price: 2, kind: 'supply' },
  soil: { name: 'a bag of soil', shop: 'garden', price: 2, kind: 'supply' },
  bulbs: { name: 'a bag of bulbs', shop: 'garden', price: 2, kind: 'supply' },
  labels: { name: 'plant labels', shop: 'garden', price: 1, kind: 'supply' },
  plant: { name: 'a potted plant', shop: 'garden', price: 3, kind: 'hobby' },
  book: { name: 'a book', shop: 'books', price: 4, kind: 'hobby' },
  sketchbook: { name: 'a sketchbook', shop: 'books', price: 3, kind: 'hobby' },
  ink: { name: 'a bottle of ink', shop: 'books', price: 2, kind: 'supply' },
  paper: { name: 'a stack of paper', shop: 'books', price: 1, kind: 'supply' },
  pencils: { name: 'a bundle of pencils', shop: 'books', price: 1, kind: 'supply' },
  bookmark: { name: 'a ribbon bookmark', shop: 'books', price: 2, kind: 'hobby' },
};
export const GOODS_IDS = Object.keys(GOODS);

// what each long-term build needs from the shops (projects started before
// the shops opened carry no needs and finish the old way)
export const STRUCTURE_NEEDS = {
  scarecrow: { fabric: 1, string: 1 },
  birdhouse: { plank: 2, nails: 1 },
  sundial: { screws: 1 },
  pinwheel: { paint: 1, string: 1 },
  signpost: { plank: 2, paint: 1 },
  cairn: {},
  feeder: { plank: 1, string: 1 },
  lamppost: { glass: 1, screws: 1 },
  picnic: { fabric: 1 },
  firepit: {},
};

// a bench creation needs what its parts are made of, up to three things
export function creationNeeds(parts) {
  const list = Array.isArray(parts) ? parts : [];
  const mats = new Set(list.map((p) => p?.material));
  const wants = [];
  if (mats.has('paint')) wants.push('paint');
  if (mats.has('glass')) wants.push('glass');
  if (mats.has('cloth')) wants.push('fabric');
  if (list.filter((p) => p?.material === 'wood').length >= 4) wants.push('plank');
  if (mats.has('iron')) wants.push('screws');
  return Object.fromEntries(wants.slice(0, 3).map((id) => [id, 1]));
}

// ---- selling ---------------------------------------------------------------
// treasures fetch 1-3 coins by kind; the rarest kinds are favourites and
// never sold, and neither are his five newest finds
const FIND_PRICES = { crystal: 3, quartz: 3, coin: 3, shell: 2, button: 2, mushroom: 2, feather: 2, icicle: 2, iceshard: 2 };
const FAVOURITE_KINDS = new Set(['crystal', 'quartz', 'coin']);
export const findPrice = (find) => FIND_PRICES[find?.kind] ?? 1;

export function sellableFinds(state) {
  const finds = state.finds ?? [];
  const recent = new Set(finds.slice(-5).map((f) => f.id));
  return finds
    .filter((f) => !f.used && !FAVOURITE_KINDS.has(f.kind) && !recent.has(f.id))
    .sort((a, b) => String(a.at).localeCompare(String(b.at)));
}

export const craftPrice = (craft) => 3 + Math.min(5, Math.floor((craft?.parts?.length ?? 0) / 3));
export const sellableCrafts = (state) => (state.inventions ?? []).filter((i) => i.progress >= 100);

// ---- needs -----------------------------------------------------------------
// what his current building still wants from the shops, across the active
// projects and the bench creation
export function outstandingNeeds(state) {
  const out = {};
  const add = (item) => {
    if (!item?.needs) return;
    for (const [id, want] of Object.entries(item.needs)) {
      const missing = want - (item.got?.[id] ?? 0);
      if (missing > 0) out[id] = (out[id] ?? 0) + missing;
    }
  };
  for (const p of state.projects ?? []) if (!p.doneAt) add(p);
  const creation = (state.inventions ?? []).find((i) => i.progress < 100);
  if (creation) add(creation);
  return out;
}

// move supplies into one build; returns how much it still wants afterwards
export function consumeNeeds(next, item) {
  if (!item?.needs) return 0;
  next.supplies ??= {};
  item.got ??= {};
  let missing = 0;
  for (const [id, want] of Object.entries(item.needs)) {
    const have = next.supplies[id] ?? 0;
    const take = Math.min(want - (item.got[id] ?? 0), have);
    if (take > 0) {
      next.supplies[id] = have - take;
      item.got[id] = (item.got[id] ?? 0) + take;
    }
    missing += want - (item.got[id] ?? 0);
  }
  return missing;
}

const matchByName = (list, wanted) => {
  if (!wanted || typeof wanted !== 'string') return null;
  const w = wanted.toLowerCase();
  return list.find((x) => x.id === wanted)
    ?? list.find((x) => x.name?.toLowerCase() === w)
    ?? list.find((x) => x.name?.toLowerCase().includes(w) || w.includes(x.name?.toLowerCase() ?? ''))
    ?? null;
};

// one trade at the counter. Returns { id, action } for the renderer, or null
// when the decision held no trade. A buy he cannot afford becomes browsing.
export function applyShop(next, decision, stamp, clock) {
  const s = decision?.shop;
  if (!s || typeof s !== 'object') return null;
  next.coins = Number.isFinite(next.coins) ? next.coins : 12;
  next.supplies ??= {};
  next.ledger ??= [];
  const at = SHOP_IDS.includes(s.at) ? s.at : null;

  if (typeof s.buy === 'string' && GOODS[s.buy]) {
    const goods = GOODS[s.buy];
    if (next.coins < goods.price) return { id: goods.shop, action: 'browse' };
    next.coins -= goods.price;
    next.parcel ??= { items: [], at: stamp };
    next.parcel.items.push(s.buy);
    next.ledger.push({ kind: 'buy', item: s.buy, name: goods.name, coins: goods.price, shop: goods.shop, at: stamp, clock });
    return { id: goods.shop, action: 'buy' };
  }

  if (s.sell && typeof s.sell === 'object') {
    if (s.sell.find) {
      const find = matchByName(sellableFinds(next), s.sell.find);
      if (find) {
        const price = findPrice(find);
        next.finds = next.finds.filter((f) => f !== find);
        next.coins += price;
        next.ledger.push({ kind: 'sell', item: 'find', name: find.name, coins: price, shop: at ?? 'books', at: stamp, clock });
        return { id: at ?? 'books', action: 'sell' };
      }
    }
    if (s.sell.craft) {
      const craft = matchByName(sellableCrafts(next), s.sell.craft);
      if (craft) {
        const price = craftPrice(craft);
        next.inventions = next.inventions.filter((i) => i !== craft);
        next.coins += price;
        next.ledger.push({ kind: 'sell', item: 'craft', name: craft.name, coins: price, shop: at ?? 'hardware', at: stamp, clock });
        return { id: at ?? 'hardware', action: 'sell' };
      }
    }
  }
  return at ? { id: at, action: 'browse' } : null;
}

// ---- the parcel home --------------------------------------------------------
const SHOP_PLANTS = [
  ['a shop geranium', '#c8586a'], ['a shop fern', '#7fae5a'], ['a shop violet', '#9a7ac8'], ['a shop herb pot', '#6a9a4a'],
];
const BOOK_TOPICS = ['Honey bee', 'Moon', 'Octopus', 'Snowflake', 'Clockwork', 'Candle', 'Origami', 'Prairie crocus', 'Mycorrhiza', 'Black-capped chickadee', 'Cheese', 'Northern lights'];

// he unpacks at home: supplies to the shelf, hobby things into his life
export function deliverParcel(next, stamp) {
  const parcel = next.parcel;
  if (!parcel?.items?.length) { next.parcel = null; return; }
  next.supplies ??= {};
  for (const id of parcel.items) {
    const goods = GOODS[id];
    if (!goods) continue;
    if (goods.kind === 'supply') {
      next.supplies[id] = (next.supplies[id] ?? 0) + 1;
    } else if (id === 'plant') {
      next.plants ??= [];
      const pots = next.plants.filter((p) => p.place === 'pot');
      if (pots.length >= 7) next.plants.splice(next.plants.indexOf(pots[0]), 1);
      const [name, color] = SHOP_PLANTS[next.plants.length % SHOP_PLANTS.length];
      next.plants.push({ id: `plant-${next.ticks ?? 0}-${next.plants.length}`, name, color, place: 'pot', growth: 25, at: stamp });
    } else if (id === 'book') {
      next.books ??= [];
      const topic = BOOK_TOPICS.find((t) => !next.books.some((b) => b.topic === t)) ?? 'Moon';
      next.books.push({ id: `book-${next.ticks ?? 0}`, topic, url: '', at: stamp, learned: 'Bought at Ink & Paper. Still unread.', joke: '', bought: true, read: false });
    } else if (id === 'sketchbook') {
      next.sketchbook = true;
    } else if (id === 'bookmark') {
      next.bookmark = true;
    }
  }
  next.parcel = null;
}

// prompt-sized summaries ------------------------------------------------------
const bare = (id) => GOODS[id].name.replace(/^an? /, '').replace(/^a /, '');
export const suppliesText = (state) => Object.entries(state.supplies ?? {})
  .filter(([, n]) => n > 0)
  .map(([id, n]) => `${bare(id)} x${n}`)
  .join(', ') || 'none';

export const needsText = (needs) => Object.entries(needs).map(([id, n]) => `${bare(id)} x${n}`).join(', ');

export function catalogText() {
  return SHOP_IDS.map((id) => {
    const goods = GOODS_IDS.filter((g) => GOODS[g].shop === id).map((g) => `${g} ${GOODS[g].price}`).join(', ');
    return `${SHOPS[id].name}: ${goods}`;
  }).join('; ');
}
