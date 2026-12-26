// Phase 3 (Dec 25): full-year seasons, multi-week story arcs and a
// year-long goal Noodle picks for himself. Pure data + pure state
// transitions shared by brain, page and tests, like phase2Data.js.
//
// Rules that shape everything here:
// - One season state everywhere: seasonForDate() is the single
//   derivation (Winnipeg calendar date + real weather input), read
//   by the brain prompt, instinct, diary and the seasonal builder.
// - Christmas Dec 1-Jan 2 is preserved exactly (christmasData.js
//   still owns the dressing; the window check here is test-pinned
//   against isChristmas for every day of the year).
// - Arcs and the goal are soft: needs override, one main arc at a
//   time, chapters advance on relevant activity over days, never a
//   timetable. About Noodle shows words and bars, never raw numbers.

const clamp01 = (v) => Math.max(0, Math.min(1, Number.isFinite(v) ? v : 0));
const ramp = (d, a, b) => clamp01((d - a) / (b - a));
const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== null && v !== '' ? Number(v) : d);
const stampOk = (v) => typeof v === 'string' && !Number.isNaN(new Date(v).getTime());
const DAY_MS = 86400e3;

// ---- seasons ---------------------------------------------------------------
// Winnipeg-shaped boundaries (day-of-year, non-leap reckoning):
// winter Nov 16-Mar 20, spring Mar 21-May 31, summer Jun 1-Aug 31,
// autumn Sep 1-Nov 15. Transitions are gradual: a 28-day shoulder
// centred on each boundary blends the outgoing season into the next.
export const SEASON_BOUNDS = [
  { id: 'spring', starts: 80 }, // Mar 21
  { id: 'summer', starts: 152 }, // Jun 1
  { id: 'autumn', starts: 244 }, // Sep 1
  { id: 'winter', starts: 320 }, // Nov 16
];
export const SHOULDER_DAYS = 28;

export function dayOfYear({ month, day = 15 } = {}) {
  const m = Math.max(1, Math.min(12, Math.round(num(month, 1))));
  const d = Math.max(1, Math.min(31, Math.round(num(day, 15))));
  return Math.round((Date.UTC(2001, m - 1, d) - Date.UTC(2001, 0, 1)) / DAY_MS) + 1;
}

// Exactly christmasData.isChristmas, restated so this module stays
// light; tests pin the two together for all 365 days.
export const christmasWindow = ({ month, day } = {}) =>
  Boolean(month && day) && ((month === 12 && day >= 1) || (month === 1 && day <= 2));

export const SEASONS = {
  spring: {
    id: 'spring', label: 'Spring', notice: 'SPRING: meltwater, buds, seed trays at the market.',
    descriptor: 'meltwater running, buds thinking about it, puddles everywhere',
    keeperSpecials: {
      mabel: 'nettle soup and the first rhubarb crumble', petra: 'hot cross buns, still warm',
      walter: 'garden stakes and repaired fence boards', june: 'seed trays and prairie crocus bulbs',
      ellis: 'a window of spring poetry and fresh sketchbooks',
    },
    foods: ['rhubarb crumble', 'nettle soup', 'hot cross buns', 'the first green onions'],
    jobs: ['clearing meltwater from the market drains', 'carrying seed trays for June'],
    projects: ['starting seedlings on the windowsill', 'mending the garden fence'],
    props: ['puddles', 'crocus dots', 'seed trays', 'budding shrubs'],
    activity: 'hopping between meltwater puddles', location: 'park',
    thought: 'The snow is leaving in a hurry and leaving puddles as forwarding addresses. Every bud in Winterpeg is pretending it was not asleep.',
    say: 'Puddles! Buds! Spring is leaking in!',
  },
  summer: {
    id: 'summer', label: 'Summer', notice: 'SUMMER: market stalls out, pond open, long evenings.',
    descriptor: 'green everywhere, market stalls out, the pond open and shining',
    keeperSpecials: {
      mabel: 'saskatoon pie and iced tea on the step', petra: 'berry tarts before they sell out',
      walter: 'parasol poles and porch paint', june: 'tomato starts and cut flowers',
      ellis: 'summer reading lists and postcards',
    },
    foods: ['saskatoon pie', 'berry tarts', 'iced tea', 'garden peas eaten standing up'],
    jobs: ['shading the market stalls at noon', 'watering the plaza planters'],
    projects: ['building a shady reading corner', 'training beans up a trellis'],
    props: ['market parasols', 'lily pads', 'picnic blankets', 'flower planters'],
    activity: 'browsing the summer market stalls', location: 'town',
    thought: 'Winterpeg in summer is showing off: green trees, open pond, stalls full of berries. I have checked twice. Still summer.',
    say: 'Summer! Berries! Long evenings!',
  },
  autumn: {
    id: 'autumn', label: 'Autumn', notice: 'AUTUMN: harvest crates, leaf piles, first frosts.',
    descriptor: 'leaves turning, harvest crates stacked, the air going crisp',
    keeperSpecials: {
      mabel: 'pumpkin soup and apple butter toast', petra: 'cinnamon loaves for cold mornings',
      walter: 'firewood bundles and storm windows', june: 'pumpkins, squash and saved seeds',
      ellis: 'a reading list for the dark evenings',
    },
    foods: ['pumpkin soup', 'apple butter toast', 'cinnamon loaves', 'roasted squash'],
    jobs: ['stacking harvest crates at the market', 'raking leaf piles in the park'],
    projects: ['preserving the garden harvest in jars', 'weatherproofing the cottage windows'],
    props: ['leaf piles', 'pumpkin crates', 'hay bales', 'harvest bunting'],
    activity: 'kicking through the autumn leaves', location: 'park',
    thought: 'The trees are handing in their leaves like homework. The market smells of pumpkins and cinnamon. Autumn has excellent paperwork.',
    say: 'Leaves! Pumpkins! Crisp air!',
  },
  winter: {
    id: 'winter', label: 'Winter', notice: 'WINTER: skating pond, snowbanks, soup weather.',
    descriptor: 'snowbanks, skating ice, and soup weather until further notice',
    keeperSpecials: {
      mabel: 'the big soup pot, always on', petra: 'ginger buns for cold hands',
      walter: 'sled runners and lamp oil', june: 'seed catalogues to dream over',
      ellis: 'lamplit reading and ribbon bookmarks',
    },
    foods: ['the big soup pot', 'ginger buns', 'hot cocoa', 'porridge with jam'],
    jobs: ['sweeping snow from the café step', 'carrying firewood for Walter'],
    projects: ['knitting a scarf with many colours', 'sorting the seed catalogue dreams'],
    props: ['snowbanks', 'a snowman', 'skating markers', 'frozen puddles'],
    activity: 'testing the skating pond ice', location: 'park',
    thought: 'Winterpeg has put its white coat on and buttoned it to the chin. The pond is a floor now. I respect a season with commitment.',
    say: 'Snow! Ice! Soup weather!',
  },
};
export const SEASON_IDS = Object.keys(SEASONS);

// The one season state. `time` is a Winnipeg {year, month, day}
// (brain localTime / sky winnipegNow + year); `weather` is the real
// report when available ({temp, snowDepth, sky}) and only nudges the
// gradual factors — the calendar still decides the season, so the
// whole world always agrees about what time of year it is.
export function seasonForDate(time = {}, weather = null) {
  const d = dayOfYear(time);
  let idx = SEASON_BOUNDS.length - 1;
  for (let i = 0; i < SEASON_BOUNDS.length; i += 1) {
    if (d >= SEASON_BOUNDS[i].starts) idx = i;
  }
  if (d < SEASON_BOUNDS[0].starts) idx = SEASON_BOUNDS.length - 1; // winter wraps the year
  const current = SEASON_BOUNDS[idx];
  const nextBound = SEASON_BOUNDS[(idx + 1) % SEASON_BOUNDS.length];
  const prevBound = SEASON_BOUNDS[(idx + SEASON_BOUNDS.length - 1) % SEASON_BOUNDS.length];
  const daysSinceStart = (d - current.starts + 365) % 365;
  const daysToNext = (nextBound.starts - d + 365) % 365;
  // shoulder: 14 days either side of a boundary, blend 0 -> 1
  let from = current.id; let to = current.id; let blend = 1;
  if (daysSinceStart < SHOULDER_DAYS / 2) {
    from = prevBound.id; to = current.id;
    blend = 0.5 + daysSinceStart / SHOULDER_DAYS;
  } else if (daysToNext <= SHOULDER_DAYS / 2) {
    from = current.id; to = nextBound.id;
    blend = (SHOULDER_DAYS / 2 - daysToNext) / SHOULDER_DAYS;
  }
  const temp = Number.isFinite(weather?.temp) ? weather.temp : null;
  const warm = temp === null ? 0.5 : clamp01((temp + 8) / 24); // -8C -> 0, +16C -> 1
  // date-shaped factors (0..1), all gradual, then weather nudges
  const melt = clamp01(ramp(d, 62, 105) * (1 - ramp(d, 112, 140)) + (temp !== null && temp > 2 ? 0.25 : 0));
  const puddles = clamp01(melt * (weather?.sky === 'rain' ? 1 : 0.75));
  const buds = clamp01(ramp(d, 100, 140) * (1 - ramp(d, 150, 180)));
  const green = clamp01(ramp(d, 118, 165) * (1 - ramp(d, 262, 312)));
  const leaves = clamp01(ramp(d, 258, 292) * (1 - ramp(d, 300, 330))); // autumn colour + fall
  const harvest = clamp01(ramp(d, 238, 268) * (1 - ramp(d, 292, 318)));
  const dateSnow = clamp01(Math.max(ramp(d, 306, 336), 1 - ramp(d, 58, 102)));
  const depthSnow = Number.isFinite(weather?.snowDepth) ? clamp01(weather.snowDepth / 0.075) : null;
  // snow cover amount: real pack when known, calendar otherwise,
  // melted back by real warmth — same number everywhere it is read
  let snow = depthSnow === null ? dateSnow : Math.max(depthSnow, dateSnow * 0.35);
  if (temp !== null && temp > 4) snow *= clamp01(1 - (temp - 4) / 18);
  if (weather?.sky === 'blizzard') snow = clamp01(snow + 0.35);
  const ice = clamp01(Math.max(ramp(d, 312, 340), 1 - ramp(d, 66, 108)) * (temp === null ? 1 : clamp01(1.15 - warm)));
  return {
    id: current.id, label: SEASONS[current.id].label, day: d,
    christmas: christmasWindow(time),
    from, to, blend: Math.round(blend * 1000) / 1000,
    shoulder: from !== to,
    factors: {
      melt: r3(melt), puddles: r3(puddles), buds: r3(buds), green: r3(green),
      leaves: r3(leaves), harvest: r3(harvest), snow: r3(snow), ice: r3(ice),
      pondOpen: r3(clamp01(1 - ice) * clamp01(green + buds + 0.25)),
      marketOutdoors: r3(clamp01(ramp(d, 92, 130) * (1 - ramp(d, 286, 320)))),
    },
  };
}
const r3 = (v) => Math.round(clamp01(v) * 1000) / 1000;
export const seasonState = seasonForDate;

// ---- story arcs ------------------------------------------------------------
// Multi-week threads, one main arc at a time. Chapters advance on
// relevant activity at least a day apart, so an arc unfolds over
// days/weeks of lived life, never in one afternoon. `prop` names the
// staged world dressing seasonal.js shows for that chapter.
const chapter = (title, location, activity, thought, say, keeper, prop, keywords) =>
  ({ title, location, activity, thought, say, keeper, prop, keywords });
export const ARCS = {
  'garden-for-spring': {
    id: 'garden-for-spring', title: 'A Garden for Spring', seasons: ['winter', 'spring'], keeper: 'june',
    notice: 'The garden arc: seed dreams to first sprouts.',
    chapters: [
      chapter('Dreaming over the seed catalogue', 'shops', 'dreaming over seed catalogues with June',
        'June lent me the seed catalogue and I have circled everything. The garden is currently a snowbank with ambitions. We begin with paper.', 'Seed dreams! Circled everything!', 'june', 'seed-catalogue', ['seed', 'catalogue', 'june', 'garden']),
      chapter('Trays on the windowsill', 'home', 'starting seed trays on the windowsill',
        'Seed trays on the windowsill, labelled in my best handwriting. Nothing has sprouted. I check hourly. The seeds are playing it cool.', 'Trays planted. Sprouts pending.', 'june', 'seed-trays', ['seed', 'tray', 'windowsill', 'plant']),
      chapter('First bed, first row', 'garden', 'planting the first garden row',
        'The first row is in. June inspected my spacing and only laughed a little. The soil smells like a promise somebody intends to keep.', 'First row planted! Officially farming!', 'june', 'garden-rows', ['garden', 'plant', 'row', 'soil', 'dig']),
      chapter('Green shoots, witnesses called', 'garden', 'showing June the first green shoots',
        'Shoots! Actual green shoots, standing up like they mean it. I called June as a witness. She brought a watering can and no doubts at all.', 'Shoots! Witnessed! By June!', 'june', 'green-shoots', ['shoot', 'sprout', 'garden', 'water', 'june']),
    ],
    completion: { thought: 'The garden arc is complete: catalogue, trays, first row, green shoots. Winterpeg grew something because I asked it to, politely, for weeks.', say: 'We grew it! From a catalogue!' },
  },
  'library-series': {
    id: 'library-series', title: 'The Long Library Series', seasons: ['winter', 'autumn', 'spring', 'summer'], keeper: 'ellis',
    notice: 'The library arc: one long series, read properly.',
    chapters: [
      chapter('Ellis picks the series', 'shops', 'asking Ellis for a long book series',
        'Ellis slid a thick first volume across the counter like a dare. A whole series. I accepted before my ears could vote.', 'A series! Book one, please!', 'ellis', 'book-stack', ['ellis', 'book', 'series', 'ink']),
      chapter('Deep in book one', 'library', 'reading deep into the series',
        'Book one has me. The loft nook, the lamplight, a hero in trouble. I am not in trouble. I am in a nook. Superior arrangement.', 'Shh. Chapter twelve. Trouble.', 'ellis', 'reading-lamp', ['read', 'book', 'library', 'nook', 'story']),
      chapter('The middle-book wobble', 'library', 'pushing through the middle book',
        'The middle book wobbled and so did I, but we are both still standing. Ellis says the wobble is where the series grows its heart.', 'Middle book. Still standing.', 'ellis', 'book-stack', ['read', 'book', 'library', 'ellis']),
      chapter('The last page, read slowly', 'library', 'reading the final page slowly',
        'I read the last page three times, slowly, the way you finish a good soup. Ellis shelved my feelings under local interest.', 'Finished. All of it. Slowly.', 'ellis', 'reading-lamp', ['read', 'book', 'library', 'finish', 'ellis']),
    ],
    completion: { thought: 'Series finished, every volume, in order, no skipping. I feel taller. The library and I have been through something together.', say: 'Series complete! Every page!' },
  },
  'festival-prep': {
    id: 'festival-prep', title: 'The Town Festival', seasons: ['spring', 'summer'], keeper: 'mabel',
    notice: 'The festival arc: bunting, stalls, one big day.',
    chapters: [
      chapter('Mabel has an idea', 'town', 'hearing Mabel festival idea at the café',
        'Mabel says Winterpeg deserves a festival and I have been volunteered. There will be bunting. I am in charge of enthusiasm and string.', 'A festival! I volunteer!', 'mabel', 'bunting', ['mabel', 'cafe', 'festival', 'town']),
      chapter('Bunting practice', 'home', 'sewing festival bunting at home',
        'I sewed bunting until the cottage looked like a parade was expected. The triangles are mostly triangles. The rest are jazz.', 'Bunting! Mostly triangular!', 'mabel', 'bunting', ['bunting', 'sew', 'festival', 'home', 'make']),
      chapter('Stalls going up', 'town', 'helping raise the festival stalls',
        'Stalls going up on Market Street, June directing cabbages like traffic. My bunting is up and only slightly crooked, which is festive.', 'Stalls up! Bunting flying!', 'june', 'festival-stalls', ['market', 'stall', 'festival', 'june', 'town']),
      chapter('Festival day', 'town', 'dancing at the town festival',
        'Festival day. Music, pie, my bunting overhead, every keeper I know in one street. Winterpeg threw itself a party and I helped.', 'Festival day! We did it!', 'mabel', 'festival-stalls', ['festival', 'market', 'town', 'mabel', 'danc']),
    ],
    completion: { thought: 'The festival happened because a café keeper had an idea and a small creature sewed triangles. I am keeping one bunting flag forever.', say: 'Best festival ever. Ours.' },
  },
  'harvest-share': {
    id: 'harvest-share', title: 'The Harvest Share', seasons: ['summer', 'autumn'], keeper: 'petra',
    notice: 'The harvest arc: grow it, bake it, share it.',
    chapters: [
      chapter('Counting what grew', 'garden', 'counting the garden harvest',
        'I counted everything the garden made and it is more than one creature should eat alone. Petra says that is what neighbours are for.', 'Too much harvest! Sharing required!', 'petra', 'harvest-crates', ['garden', 'harvest', 'count', 'pick']),
      chapter('Crates to the bakery', 'town', 'carrying harvest crates to Petra',
        'Crates of my own vegetables, carried to the bakery like treasure. Petra inspected a squash and nodded the nod of respect.', 'Harvest delivery, Petra!', 'petra', 'harvest-crates', ['petra', 'bakery', 'crate', 'harvest', 'town']),
      chapter('Baking day', 'town', 'helping Petra bake harvest loaves',
        'Baking day at the Daily Crumb: my squash, her ovens, flour on my ears. The loaves came out golden and only slightly ear-shaped.', 'Baking! Flour everywhere!', 'petra', 'harvest-loaves', ['bak', 'petra', 'bun', 'loaf', 'town']),
      chapter('Sharing it round', 'town', 'sharing harvest loaves around town',
        'We shared the loaves round the counters: Mabel, Walter, June, Ellis. Every keeper got a piece of my garden. It tastes like August.', 'Loaves for everyone!', 'mabel', 'harvest-loaves', ['share', 'mabel', 'keeper', 'town', 'loaf']),
    ],
    completion: { thought: 'The harvest went garden to bakery to every counter in town. Sharing, it turns out, is just eating with more witnesses.', say: 'Shared it all. Full heart.' },
  },
  'winter-kindness': {
    id: 'winter-kindness', title: 'Winter Kindness Rounds', seasons: ['autumn', 'winter'], keeper: 'mabel',
    notice: 'The kindness arc: small warm things, delivered.',
    chapters: [
      chapter('Mabel makes a list', 'town', 'making a kindness list with Mabel',
        'Mabel wrote a list of who might need a small warm thing this winter. My name is on it twice: once to help, once to receive.', 'A kindness list. I am on it.', 'mabel', 'kindness-parcels', ['mabel', 'cafe', 'list', 'town', 'soup']),
      chapter('Wrapping small parcels', 'home', 'wrapping kindness parcels at home',
        'Small parcels wrapped at the kitchen table: biscuits, a scarf, seed packets, a pencil stub. Nothing grand. Grand is not the point.', 'Parcels wrapped. Small and warm.', 'mabel', 'kindness-parcels', ['wrap', 'parcel', 'home', 'gift', 'make']),
      chapter('Delivering in the snow', 'town', 'delivering kindness parcels in the snow',
        'Snow up to my ankles, parcels under my arm, doors opening into warm light. Winter is easier when somebody knocks.', 'Delivery! Small warm thing!', 'walter', 'kindness-parcels', ['deliver', 'town', 'snow', 'keeper', 'parcel']),
      chapter('One comes back', 'home', 'finding a kindness parcel on the step',
        'A parcel on my own step this morning, no name, still warm from somebody kitchen. The rounds go both ways. I sat down right there.', 'One came back. For me.', 'mabel', 'kindness-parcels', ['parcel', 'home', 'gift', 'step', 'mabel']),
    ],
    completion: { thought: 'The kindness rounds are done and one came back to my own step. Winterpeg is small enough that warmth can walk the whole way round.', say: 'Warmth went round. Came back.' },
  },
};
export const ARC_IDS = Object.keys(ARCS);
export const ARC_CHAPTER_GAP_MS = 20 * 3600e3; // chapters land on different days
export const ARC_COOLDOWN_MS = 7 * DAY_MS; // a quiet week between arcs

export function cleanStoryArc(raw) {
  if (!raw || typeof raw !== 'object' || !ARCS[raw.id]) return null;
  const arc = ARCS[raw.id];
  const chapterIndex = Math.max(0, Math.min(arc.chapters.length - 1, Math.round(num(raw.chapter, 0))));
  return {
    id: raw.id, chapter: chapterIndex,
    startedAt: stampOk(raw.startedAt) ? raw.startedAt : null,
    chapterAt: stampOk(raw.chapterAt) ? raw.chapterAt : (stampOk(raw.startedAt) ? raw.startedAt : null),
    chaptersDone: Array.isArray(raw.chaptersDone)
      ? [...new Set(raw.chaptersDone.filter((n) => Number.isInteger(n) && n >= 0 && n < arc.chapters.length))] : [],
    completedAt: stampOk(raw.completedAt) ? raw.completedAt : null,
  };
}
export const cleanArcHistory = (raw) => (Array.isArray(raw)
  ? raw.filter((h) => h && ARCS[h.id]).slice(-12).map((h) => ({
    id: h.id, completedAt: stampOk(h.completedAt) ? h.completedAt : null,
  })) : []);

// Pick the next arc: season-fitting first, never the one just
// finished, deterministic order so brain/page/tests agree.
export function chooseArc(state, { time = {}, now = new Date() } = {}) {
  if (cleanStoryArc(state?.storyArc) && !cleanStoryArc(state.storyArc).completedAt) return null; // one at a time
  const cooldownUntil = state?.arcCooldownUntil;
  if (stampOk(cooldownUntil) && now.getTime() < new Date(cooldownUntil).getTime()) return null;
  const season = seasonForDate(time).id;
  const history = cleanArcHistory(state?.arcHistory);
  const lastId = history.at(-1)?.id;
  const fitting = ARC_IDS.filter((id) => ARCS[id].seasons.includes(season) && id !== lastId);
  const rest = ARC_IDS.filter((id) => !fitting.includes(id) && id !== lastId);
  return fitting[0] ?? rest[0] ?? null;
}
export function startArc(next, { time = {}, now = new Date(), stamp = null } = {}) {
  const id = chooseArc(next, { time, now });
  if (!id) return null;
  const at = stamp ?? now.toISOString();
  next.storyArc = { id, chapter: 0, startedAt: at, chapterAt: at, chaptersDone: [], completedAt: null };
  next.arcCooldownUntil = null;
  return { kind: 'arc-started', arc: id, chapter: 0, say: 'A new story begins!', thought: 'A new story begins.',
    journal: `A new thread begins: ${ARCS[id].title}. First chapter: ${ARCS[id].chapters[0].title}. No rush. Stories here take weeks and that is the good part.` };
}
const arcRelevant = (arcChapter, { location, activity = '', join = false }) =>
  Boolean(arcChapter) && (join
    || (location === arcChapter.location
      && arcChapter.keywords.some((k) => String(activity).toLowerCase().includes(k))));

// Advance the active arc when this stretch genuinely belongs to the
// chapter and a day has passed since the last chapter landed.
// Returns an event (chapter done / arc complete) or null.
export function advanceArc(next, { location, activity = '', join = false, now = new Date(), stamp = null } = {}) {
  const active = cleanStoryArc(next.storyArc);
  if (!active || active.completedAt) return null;
  next.storyArc = active;
  const arc = ARCS[active.id];
  const current = arc.chapters[active.chapter];
  if (!arcRelevant(current, { location, activity, join })) return null;
  const since = active.chapterAt ? now.getTime() - new Date(active.chapterAt).getTime() : Infinity;
  // the first chapter can land the day after the arc starts; later
  // chapters keep the same day-gap so the arc spans real days
  if (since < ARC_CHAPTER_GAP_MS) return null;
  const at = stamp ?? now.toISOString();
  active.chaptersDone = [...new Set([...active.chaptersDone, active.chapter])];
  if (active.chapter >= arc.chapters.length - 1) {
    active.completedAt = at;
    next.arcHistory = [...cleanArcHistory(next.arcHistory), { id: active.id, completedAt: at }].slice(-12);
    next.arcCooldownUntil = new Date(now.getTime() + ARC_COOLDOWN_MS).toISOString();
    next.storyArc = null;
    return { kind: 'arc-complete', arc: active.id, say: arc.completion.say, thought: arc.completion.say,
      journal: arc.completion.thought, milestone: `Finished the story: ${arc.title}` };
  }
  active.chapter += 1;
  active.chapterAt = at;
  const doneChapter = current;
  const nextChapter = arc.chapters[active.chapter];
  return { kind: 'arc-chapter', arc: active.id, chapter: active.chapter, say: doneChapter.say,
    thought: doneChapter.say,
    journal: `${arc.title}, chapter done: ${doneChapter.title}. ${doneChapter.thought} Next, when it comes: ${nextChapter.title}.`,
    milestone: `${arc.title}: ${doneChapter.title}` };
}
export function arcView(state) {
  const active = cleanStoryArc(state?.storyArc);
  if (!active || active.completedAt) return null;
  const arc = ARCS[active.id];
  const current = arc.chapters[active.chapter];
  return {
    id: arc.id, title: arc.title, notice: arc.notice, keeper: arc.keeper,
    chapterTitle: current.title, chapter: active.chapter, chapters: arc.chapters.length,
    fill: (active.chaptersDone.length) / arc.chapters.length,
    prop: current.prop, location: current.location, activity: current.activity,
    descriptor: `in the middle of ${arc.title.toLowerCase()}, currently ${current.title.toLowerCase()}`,
    progressWords: active.chaptersDone.length === 0 ? 'just beginning'
      : active.chaptersDone.length >= arc.chapters.length - 1 ? 'nearly at the end'
        : 'well under way',
  };
}

// ---- the year-long goal ----------------------------------------------------
// He picks it himself, deterministically from who he is becoming:
// each goal is weighted by traits, ties break in listed order, and
// last year's goal is excluded so a new year means a new aim.
export const GOALS = {
  'read-fifty': {
    id: 'read-fifty', title: 'Read fifty books', target: 50, unit: 'books',
    why: 'because the library is full and so, increasingly, am I',
    traits: { tidiness: 0.6, sentimentality: 0.5, bravery: 0.2 }, location: 'library',
    activity: 'reading toward the year goal',
    milestones: ['The first shelf of the year is behind me.', 'A quarter of the way and the nook knows my shape.', 'Halfway. The books are starting to recognise me.', 'Nearly there. The last stretch smells of lamplight.'],
    reflection: 'Fifty books is just one book, fifty times, with snacks.',
    say: 'One more book. For the year.',
  },
  'garden-feeds-cafe': {
    id: 'garden-feeds-cafe', title: 'Grow a garden that feeds the café', target: 12, unit: 'harvests shared',
    why: 'because Mabel soup deserves vegetables with a biography',
    traits: { sentimentality: 0.7, sociability: 0.6, tidiness: 0.3 }, location: 'garden',
    activity: 'tending the garden for the café',
    milestones: ['First harvest shared. The garden has a job now.', 'The café has tasted my soil and approved.', 'Half the year of harvests, carried over proudly.', 'Nearly a full year of feeding the soup pot.'],
    reflection: 'A garden is a slow way of writing a letter to a café.',
    say: 'For Mabel soup pot!',
  },
  'befriend-keepers': {
    id: 'befriend-keepers', title: 'Befriend every keeper in Winterpeg', target: 5, unit: 'keepers befriended',
    why: 'because every counter in town should know my name and my order',
    traits: { sociability: 1.0, sentimentality: 0.4, mischief: 0.2 }, location: 'town',
    activity: 'visiting a keeper friend',
    milestones: ['One keeper is properly my friend now.', 'The counters are getting friendlier by the month.', 'Most of the town knows my name kindly.', 'One counter left to win over, gently.'],
    reflection: 'Friendship is just showing up until it becomes a habit.',
    say: 'Visiting my keeper friends!',
  },
  'save-for-telescope': {
    id: 'save-for-telescope', title: 'Save for a brass telescope', target: 120, unit: 'coins earned and kept',
    why: 'because the East Lookout deserves a proper look at the stars',
    traits: { pride: 0.7, tidiness: 0.6, bravery: 0.4 }, location: 'town',
    activity: 'earning toward the telescope',
    milestones: ['The telescope jar has begun to clink.', 'A quarter saved. The stars are notified.', 'Halfway to brass and starlight.', 'Nearly there. The lookout is waiting.'],
    reflection: 'Saving is just spending, postponed with dramatic tension.',
    say: 'Coins for the telescope jar!',
  },
  'make-twelve': {
    id: 'make-twelve', title: 'Make twelve useful things by hand', target: 12, unit: 'things finished',
    why: 'because my long arms were clearly issued for a reason',
    traits: { pride: 1.0, tidiness: 0.4, mischief: 0.3 }, location: 'workbench',
    activity: 'making something useful by hand',
    milestones: ['First finished thing of the year, standing straight.', 'The shelf of made things is filling up.', 'Half a dozen useful things, all mine.', 'Nearly twelve. The workbench is smug.'],
    reflection: 'Twelve things is one thing, twelve times, with splinters.',
    say: 'Handmade! By me! Again!',
  },
  'sketch-the-town': {
    id: 'sketch-the-town', title: 'Sketch every street in Winterpeg', target: 24, unit: 'sketches',
    why: 'because a town you have drawn is a town you truly live in',
    traits: { bravery: 0.8, mischief: 0.6, sentimentality: 0.4 }, location: 'town',
    activity: 'sketching a Winterpeg street',
    milestones: ['First streets sketched, wobbly and beloved.', 'The sketchbook is becoming a map of home.', 'Half the town, drawn by my own hand.', 'Nearly every street. The town is posing now.'],
    reflection: 'Drawing a street is just walking it with your eyes twice.',
    say: 'Sketching! Hold still, street!',
  },
};
export const GOAL_IDS = Object.keys(GOALS);
export const GOAL_MILESTONES = [0.25, 0.5, 0.75, 1];

export function goalScore(id, traits = {}) {
  const weights = GOALS[id].traits;
  return Object.entries(weights).reduce((sum, [trait, w]) => sum + (num(traits[trait], 50) * w), 0);
}
export function chooseGoal(state, { year = new Date().getFullYear(), exclude = [] } = {}) {
  const traits = state?.personality?.traits ?? {};
  const history = cleanGoalHistory(state?.goalHistory);
  const banned = new Set([...exclude, history.at(-1)?.id].filter(Boolean));
  const pool = GOAL_IDS.filter((id) => !banned.has(id));
  const candidates = pool.length ? pool : GOAL_IDS;
  return candidates
    .map((id, i) => ({ id, score: goalScore(id, traits), i }))
    .sort((a, b) => b.score - a.score || a.i - b.i)[0].id;
}

const baselineFor = (state) => ({
  books: (state?.books ?? []).length,
  earned: num(state?.jobs?.earned, 0),
  sketches: num(state?.sketches, 0),
  finished: (state?.inventions ?? []).filter((i) => i.progress >= 100).length
    + (state?.structures ?? []).length,
});
export function cleanYearGoal(raw) {
  if (!raw || typeof raw !== 'object' || !GOALS[raw.id]) return null;
  const base = raw.baseline && typeof raw.baseline === 'object' ? raw.baseline : {};
  return {
    id: raw.id,
    year: Math.round(num(raw.year, new Date().getFullYear())),
    startedAt: stampOk(raw.startedAt) ? raw.startedAt : null,
    baseline: {
      books: Math.max(0, Math.round(num(base.books, 0))),
      earned: Math.max(0, Math.round(num(base.earned, 0))),
      sketches: Math.max(0, Math.round(num(base.sketches, 0))),
      finished: Math.max(0, Math.round(num(base.finished, 0))),
    },
    progress: Math.max(0, num(raw.progress, 0)),
    milestonesSeen: Array.isArray(raw.milestonesSeen)
      ? [...new Set(raw.milestonesSeen.filter((m) => GOAL_MILESTONES.includes(m)))] : [],
    lastProgressDate: typeof raw.lastProgressDate === 'string' ? raw.lastProgressDate.slice(0, 10) : null,
    completedAt: stampOk(raw.completedAt) ? raw.completedAt : null,
  };
}
export const cleanGoalHistory = (raw) => (Array.isArray(raw)
  ? raw.filter((h) => h && GOALS[h.id]).slice(-10).map((h) => ({
    id: h.id, year: Math.round(num(h.year, 0)), completedAt: stampOk(h.completedAt) ? h.completedAt : null,
    finished: h.finished === true,
  })) : []);

// Derived progress where the world already counts it (books, keeper
// friendship, earnings, sketches, finished things); stored progress
// for the garden, which only this module counts, once a day.
export function goalProgress(state, goal = cleanYearGoal(state?.yearGoal)) {
  if (!goal) return 0;
  const spec = GOALS[goal.id];
  let value = goal.progress;
  if (goal.id === 'read-fifty') value = Math.max(goal.progress, (state.books ?? []).length - goal.baseline.books); // stored count survives the books cap
  else if (goal.id === 'befriend-keepers') {
    value = Object.values(state.keepers ?? {}).filter((k) => num(k?.familiarity, 0) >= 25).length;
  } else if (goal.id === 'save-for-telescope') value = Math.max(0, num(state.jobs?.earned, 0) - goal.baseline.earned);
  else if (goal.id === 'make-twelve') value = Math.max(0, baselineFor(state).finished - goal.baseline.finished);
  else if (goal.id === 'sketch-the-town') value = Math.max(0, num(state.sketches, 0) - goal.baseline.sketches);
  return Math.max(0, Math.min(spec.target, value));
}
const progressWords = (fill) => (fill >= 1 ? 'done, and celebrated'
  : fill >= 0.75 ? 'in the home stretch'
    : fill >= 0.5 ? 'past the halfway mark'
      : fill >= 0.25 ? 'well begun'
        : fill > 0 ? 'just getting going' : 'brand new, full of promise');
export function goalView(state) {
  const goal = cleanYearGoal(state?.yearGoal);
  if (!goal) return null;
  const spec = GOALS[goal.id];
  const progress = goalProgress(state, goal);
  const fill = clamp01(progress / spec.target);
  return {
    id: goal.id, title: spec.title, why: spec.why, year: goal.year,
    progress, target: spec.target, unit: spec.unit, fill,
    progressWords: progressWords(fill),
    descriptor: `${spec.title.charAt(0).toLowerCase()}${spec.title.slice(1)}, ${progressWords(fill)}`,
    reflection: spec.reflection, say: spec.say, location: spec.location, activity: spec.activity,
  };
}

function startGoal(next, { year, now, stamp, exclude = [] }) {
  const id = chooseGoal(next, { year, exclude });
  const at = stamp ?? now.toISOString();
  next.yearGoal = {
    id, year, startedAt: at, baseline: baselineFor(next), progress: 0,
    milestonesSeen: [], lastProgressDate: null, completedAt: null,
  };
  // befriending counts from where he already stands; seed progress
  // so milestones only celebrate ground gained after choosing
  if (id === 'befriend-keepers') next.yearGoal.progress = goalProgress(next, next.yearGoal);
  const spec = GOALS[id];
  return { kind: 'goal-chosen', goal: id, say: 'A year goal! I chose it!',
    thought: 'A year goal! I chose it!',
    journal: `I have chosen my goal for the year: ${spec.title.toLowerCase()}, ${spec.why}. ${spec.reflection} No deadline panic; a year is a long, kind corridor.` };
}

// ---- clean / migration -----------------------------------------------------
// Old world.json loads untouched: missing or corrupt phase-3 fields
// seed sensibly for the current Winnipeg date (late December means
// winter, Christmas, a winter-fitting arc and a fresh year goal).
export function ensurePhase3(state, { now = new Date(), time = null, stamp = null } = {}) {
  const t = time ?? winnipegParts(now);
  const next = structuredClone(state ?? {});
  const events = [];
  next.storyArc = cleanStoryArc(next.storyArc);
  next.arcHistory = cleanArcHistory(next.arcHistory);
  if (!stampOk(next.arcCooldownUntil)) next.arcCooldownUntil = null;
  next.yearGoal = cleanYearGoal(next.yearGoal);
  next.goalHistory = cleanGoalHistory(next.goalHistory);
  const season = seasonForDate(t, next.weather ?? null);
  if (!next.season || !SEASONS[next.season.id]) {
    next.season = { id: season.id, christmas: season.christmas, blend: season.blend, at: stamp ?? now.toISOString() };
  }
  if (!next.yearGoal || next.yearGoal.completedAt || next.yearGoal.year !== t.year) {
    if (next.yearGoal && next.yearGoal.year !== t.year) {
      next.goalHistory = [...next.goalHistory, {
        id: next.yearGoal.id, year: next.yearGoal.year,
        completedAt: next.yearGoal.completedAt, finished: Boolean(next.yearGoal.completedAt),
      }].slice(-10);
    }
    events.push(startGoal(next, { year: t.year, now, stamp }));
  }
  if (!next.storyArc) {
    const started = startArc(next, { time: t, now, stamp });
    if (started) events.push(started);
  }
  const changed = JSON.stringify(state ?? {}) !== JSON.stringify(next);
  return { state: next, changed, events };
}
export function winnipegParts(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Winnipeg', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'long',
  }).formatToParts(date).map((p) => [p.type, p.value]));
  return {
    year: Number(parts.year), month: Number(parts.month), day: Number(parts.day),
    hour: Number(parts.hour), minute: Number(parts.minute), weekday: parts.weekday,
    date: `${parts.year}-${parts.month}-${parts.day}`, clock: `${parts.hour}:${parts.minute}`,
  };
}

// One lived stretch, applied: season snapshot, year rollover, arc
// chapter, goal progress + milestones. Mutates `next` (like
// friendshipBeat) and returns celebration/journal events. Needs and
// sleep are the caller's business; asleep stretches advance nothing.
export function advancePhase3(next, {
  location, activity = '', asleep = false, joinArc = false, signals = {},
  time = null, weather = null, now = new Date(), stamp = null,
} = {}) {
  const t = time ?? winnipegParts(now);
  const at = stamp ?? now.toISOString();
  const events = [];
  const prevSeasonId = next.season?.id ?? null;
  const ensured = ensurePhase3(next, { now, time: t, stamp: at });
  Object.assign(next, ensured.state);
  // a goal/arc seeded by migration is news, but not every tick: only
  // surface it when the state genuinely lacked one before this call
  events.push(...ensured.events);
  if (asleep) return events;
  const season = seasonForDate(t, weather ?? next.weather ?? null);
  if (prevSeasonId && prevSeasonId !== season.id) {
    events.push({ kind: 'season-turned', season: season.id, say: SEASONS[season.id].say,
      thought: SEASONS[season.id].say, journal: SEASONS[season.id].thought });
  }
  next.season = { id: season.id, christmas: season.christmas, blend: season.blend, at };
  const arcEvent = advanceArc(next, { location, activity, join: joinArc, now, stamp: at });
  if (arcEvent) events.push(arcEvent);
  // garden goal: one counted harvest-share a day, on garden/café work
  const goal = cleanYearGoal(next.yearGoal);
  if (goal && goal.id === 'read-fifty' && signals.books > 0 && !goal.completedAt) {
    goal.progress = Math.min(GOALS[goal.id].target, Math.max(
      (next.books ?? []).length - goal.baseline.books, goal.progress + signals.books));
    next.yearGoal = goal;
  }
  if (goal && goal.id === 'garden-feeds-cafe' && !goal.completedAt) {
    const act = String(activity).toLowerCase();
    const gardenWork = (location === 'garden' && /harvest|pick|tend|water|plant|dig|garden/.test(act))
      || (location === 'town' && /mabel|cafe|café|soup/.test(act));
    const today = t.date ?? at.slice(0, 10);
    if (gardenWork && goal.lastProgressDate !== today) {
      goal.progress = Math.min(GOALS[goal.id].target, goal.progress + 1);
      goal.lastProgressDate = today;
      next.yearGoal = goal;
    }
  }
  if (goal && !goal.completedAt) {
    const spec = GOALS[goal.id];
    const progress = goalProgress(next, cleanYearGoal(next.yearGoal));
    const fill = clamp01(progress / spec.target);
    const fresh = GOAL_MILESTONES.filter((m) => fill >= m && !goal.milestonesSeen.includes(m));
    if (fresh.length) {
      const seen = [...goal.milestonesSeen, ...fresh];
      const top = Math.max(...fresh);
      const line = spec.milestones[GOAL_MILESTONES.indexOf(top)];
      if (fill >= 1) {
        goal.completedAt = at;
        goal.milestonesSeen = seen;
        next.yearGoal = goal;
        next.goalHistory = [...cleanGoalHistory(next.goalHistory), {
          id: goal.id, year: goal.year, completedAt: at, finished: true,
        }].slice(-10);
        events.push({ kind: 'goal-complete', goal: goal.id, say: 'Year goal done! I did it!',
          thought: 'Year goal done! I did it!',
          journal: `Year goal complete: ${spec.title.toLowerCase()}. ${line} ${spec.reflection} I am celebrating with the seriousness this deserves, which is considerable.`,
          milestone: `Year goal complete: ${spec.title}` });
        events.push(startGoal(next, { year: t.year, now, stamp: at, exclude: [goal.id] }));
      } else {
        goal.milestonesSeen = seen;
        next.yearGoal = goal;
        events.push({ kind: 'goal-milestone', goal: goal.id, milestoneAt: top,
          say: spec.say, thought: spec.say,
          journal: `${line} (${spec.title} — ${progressWords(fill)}.) ${spec.reflection}`,
          milestone: `${spec.title}: ${progressWords(fill)}` });
      }
    }
  }
  return events;
}

// ---- soft suggestions ------------------------------------------------------
// Arc chapter first, then the season, then the goal — always soft:
// hungry/tired wins, the place must be reachable, chance bounded.
export function phase3Suggestion(state, { allowed = [], time = null, weather = null, rand = Math.random } = {}) {
  if ((state?.needs?.hunger ?? 0) >= 72 || (state?.energy ?? 80) < 30) return null;
  const t = time ?? winnipegParts();
  const arc = arcView(state);
  const goal = goalView(state);
  const season = seasonForDate(t, weather ?? state?.weather ?? null);
  const candidates = [];
  if (arc) {
    const current = ARCS[arc.id].chapters[arc.chapter];
    candidates.push({ kind: 'arc', location: current.location, activity: current.activity,
      thought: current.thought, say: current.say, mood: 'content', weight: 0.5 });
  }
  candidates.push({ kind: 'season', location: SEASONS[season.id].location,
    activity: SEASONS[season.id].activity, thought: SEASONS[season.id].thought,
    say: SEASONS[season.id].say, mood: 'curious', weight: 0.25 });
  if (goal) {
    candidates.push({ kind: 'goal', location: goal.location, activity: goal.activity,
      thought: `${goal.reflection} (${goal.title} — ${goal.progressWords}.)`,
      say: goal.say, mood: 'proud', weight: 0.35 });
  }
  for (const c of candidates) {
    if (allowed.includes(c.location) && rand() < c.weight) return c;
  }
  return null;
}

// Funny existential goal reflections: short bubble + rich journal.
export const GOAL_REFLECTIONS = [
  { say: 'Goals: just wishes with calendars.', journal: 'A goal is a wish that agreed to wear a calendar. Mine is behaving. Mostly. It asks after me in the mornings.' },
  { say: 'Future me says thanks, probably.', journal: 'I am doing this for future me. Future me has not written back, but I assume gratitude. He is me, after all. He owes me.' },
  { say: 'A year is long. I am small.', journal: 'A year is a long corridor and I am a small creature with a plan and a vest. The corridor does not stand a chance.' },
  { say: 'Progress smells like soup.', journal: 'Progress, I have decided, smells faintly of soup and library dust. This may be because everything good here does.' },
];
export const reflectionFor = (state) =>
  GOAL_REFLECTIONS[Math.abs(Math.round(num(state?.ticks, 0))) % GOAL_REFLECTIONS.length];

// Prompt/diary lines: season table wired in, arc chapter, goal.
export function phase3Lines(state, time = null, weather = null) {
  const t = time ?? winnipegParts();
  const season = seasonForDate(t, weather ?? state?.weather ?? null);
  const spec = SEASONS[season.id];
  const lines = [
    `SEASON: it is ${season.label.toLowerCase()} in Winterpeg${season.shoulder ? `, turning from ${season.from} toward ${season.to}` : ''}${season.christmas ? ' (Christmas season, Dec 1-Jan 2)' : ''} — ${spec.descriptor}. Keeper specials: ${Object.entries(spec.keeperSpecials).map(([k, v]) => `${k}: ${v}`).join('; ')}. Seasonal foods: ${spec.foods.join(', ')}. Small seasonal jobs around town: ${spec.jobs.join('; ')}. Seasonal projects at home: ${spec.projects.join('; ')}. Notice it the way you notice weather: it colours the day, it is not a task list.`,
  ];
  const arc = arcView(state);
  if (arc) {
    lines.push(`STORY ARC (one at a time, multi-week): "${arc.title}" — current chapter "${arc.chapterTitle}" (${arc.progressWords}). When a stretch genuinely belongs to this chapter, live it and add "arc": {"join": true}; chapters land on different days, so there is never a rush and needs always win.`);
  }
  const goal = goalView(state);
  if (goal) {
    lines.push(`YEAR GOAL (you chose it yourself): ${goal.title}, ${goal.why}. It is ${goal.progressWords}. Let it lean your choices softly — ${goal.activity} when the day is yours — but hunger, tiredness and weather still win. Occasionally reflect on it, funny and existential: "${goal.reflection}"`);
  }
  return lines.join('\n');
}

// About Noodle view: words and bar fills only. No digits in any
// display string (user rule, Dec 23) — test-pinned.
export function aboutPhase3(state, time = null) {
  const season = seasonForDate(time ?? winnipegParts(), state?.weather ?? null);
  const arc = arcView(state);
  const goal = goalView(state);
  return {
    season: { label: SEASONS[season.id].label, descriptor: SEASONS[season.id].descriptor },
    arc: arc ? { title: arc.title, chapterTitle: arc.chapterTitle, descriptor: arc.descriptor, fill: arc.fill } : null,
    goal: goal ? { title: goal.title, descriptor: goal.descriptor, fill: goal.fill } : null,
  };
}
export function diaryPhase3(state, time = null, weather = null) {
  const season = seasonForDate(time ?? winnipegParts(), weather ?? state?.weather ?? null);
  const spec = SEASONS[season.id];
  const arc = arcView(state);
  const goal = goalView(state);
  return {
    season: { ...spec, state: season },
    arc, goal,
  };
}
