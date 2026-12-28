// Using the gifts (Dec 24, at the user's direction): he talks about
// gifts slightly more often and actually uses them — radio on, teddy
// cuddled, mug in both hands — bounded so it never turns spammy.
// A use moment can happen at home at most once per COOLDOWN ticks
// (ticks are 5-minute wakes; decisions land roughly every 9), and
// the least-recently-used usable gift goes first, so everything on
// the shelf gets its turn. Sentimentality raises the odds a little.
import { cleanPersonality } from './state.mjs';
import { giftRenderKind, giftKindLabel } from '../site/js/giftKinds.js';
import { isBlockedText, cleanUntrusted, safeVisitorName } from './safety.mjs';

// H1: journal lines never carry a raw blocked/instruction gift name or giver.
export const safeGiftForLine = (gift) => ({
  ...gift,
  name: typeof gift?.name === 'string' && gift.name.trim() && !isBlockedText(gift.name)
    ? cleanUntrusted(gift.name, 60) : `a ${giftKindLabel(gift ?? {})}`,
  from: safeVisitorName(gift?.from),
});

export const GIFT_USE_COOLDOWN_TICKS = 18; // ~1.5 hours between gift moments
export const GIFT_USE_BASE_CHANCE = 0.3;
export const GIFT_PER_GIFT_COOLDOWN_TICKS = 288; // ~24h before same gift again if others wait
// Meaningful impact (Dec 25): each use deepens sentiment (slow decay
// between uses, so favourites stay favourites), the most-loved gift
// becomes part of his self-concept, and reflections/gratitude surface
// in the journal. Bounded: no coins, earning stays primary.
export const favouriteGift = (state) => [...(state.gifts ?? [])]
  .filter((g) => g && (g.sentiment ?? 0) > 0)
  .sort((a, b) => (b.sentiment ?? 0) - (a.sentiment ?? 0))[0] ?? null;
export function giftReflection(rawGift) {
  const gift = safeGiftForLine(rawGift);
  const uses = gift.uses ?? 0;
  if (uses >= 8) return `${gift.name} has been part of this house so long I cannot picture the shelf without it. ${gift.from} changed the shape of my days a little.`;
  if (uses >= 4) return `I keep coming back to ${gift.name}. ${gift.from} gave me a thing, and somehow it became a habit, and the habit became part of me.`;
  if (uses >= 2) return `${gift.name} again. Some gifts are objects. This one is becoming a small ritual. Thank you, ${gift.from}.`;
  return `Used ${gift.name} properly today. ${gift.from} thought of me, and now the house thinks of them too.`;
}
// Repeat uses get fresh lines instead of the same joke (the spinning
// top problem): variant rotates by use count.
const VARIANT_LINES = [
  (g) => [`${g.name} again, differently. ${g.from} sent something that keeps unfolding.`, 'Again. Still good.'],
  (g) => [`I have a whole routine around ${g.name} now. ${g.from} started a tradition in my house.`, 'Tradition. Mine now.'],
  (g) => [`${g.name} and I understand each other. ${g.from} would be smug about this, correctly.`, 'We understand each other.'],
];

// kind -> how he uses it. Activity words are chosen so poseLogic
// gives him the right pose (read/garden/browse/think...).
export const GIFT_USES = {
  radio: { activity: 'listening to the radio', pose: 'think', line: (g) => [`${g.name} from ${g.from} is on. The announcer says snow. The snow outside agrees. We are all in this together.`, 'Radio on. Ears up.'] },
  teddy: { activity: 'cuddling his teddy', pose: 'think', line: (g) => [`${g.name}, from ${g.from}, has been promoted to chief of morale. The bear accepts. The bear always accepts.`, 'Bear inspection. Passed.'] },
  critter: { activity: 'talking to a gift', pose: 'think', line: (g) => [`I told ${g.name} everything. ${g.from} chose well; this one is an excellent listener.`, 'We talked. It helped.'] },
  book: { activity: 'reading a gifted book', pose: 'read', line: (g) => [`Reading ${g.name} again. ${g.from} has excellent taste and the book knows it.`, 'One more chapter. Obviously.'] },
  mug: { activity: 'drinking from a gifted mug', pose: 'think', line: (g) => [`Cocoa in ${g.name}. ${g.from} understood the assignment: warm hands, warm ears.`, 'Cocoa. In the good mug.'] },
  scarf: { activity: 'wearing a gifted scarf', pose: 'look', line: (g) => [`Wearing ${g.name} indoors, for morale. ${g.from} would approve of the drama.`, 'Scarf on. Very dashing.'] },
  hat: { activity: 'wearing a gifted hat', pose: 'look', line: (g) => [`${g.name} is on. The ears have negotiated a truce with it. ${g.from} has an eye for headwear.`, 'Hat. Ears. Truce.'] },
  plant: { activity: 'watering a gifted plant', pose: 'garden', line: (g) => [`Watered ${g.name}. ${g.from} trusted me with a living thing and I am taking it extremely seriously.`, 'Drink up, small colleague.'] },
  flower: { activity: 'watering gifted flowers', pose: 'garden', line: (g) => [`${g.name} got fresh water and a compliment. ${g.from} sent spring in a pot.`, 'Flowers. Still showing off.'] },
  lamp: { activity: 'reading by a gifted lamp', pose: 'read', line: (g) => [`${g.name} makes the corner glow exactly right. ${g.from} basically sent portable evening.`, 'Lamp on. Cozy achieved.'] },
  blanket: { activity: 'wrapped in a gifted blanket', pose: 'think', line: (g) => [`Wrapped in ${g.name} like a parcel to myself. ${g.from} knows the way to a creature.`, 'Blanket mode: engaged.'] },
  instrument: { activity: 'playing a gifted instrument', pose: 'think', line: (g) => [`Practising on ${g.name}. The neighbours are the snow. The snow has not complained. Thank you, ${g.from}.`, 'Music! Approximately!'] },
  bell: { activity: 'ringing a gifted bell', pose: 'examine', line: (g) => [`Rang ${g.name} once, for ceremony. ${g.from} sent a tiny announcement machine.`, 'Ding. That is the announcement.'] },
  ball: { activity: 'bouncing a gifted ball', pose: 'examine', line: (g) => [`${g.name} bounces exactly as promised. ${g.from} understands physics and joy.`, 'Bounce. Catch. Bounce.'] },
  blocks: { activity: 'building with gifted blocks', pose: 'tinker', line: (g) => [`Built a small tower from ${g.name}. It fell. We rebuilt. ${g.from} sent architecture.`, 'Tower up. Tower down. Again.'] },
  kite: { activity: 'checking a gifted kite', pose: 'examine', line: (g) => [`${g.name} is ready for a windy day. ${g.from} sent me a piece of sky on a string.`, 'Kite inspected. Sky pending.'] },
  umbrella: { activity: 'practising with a gifted umbrella', pose: 'examine', line: (g) => [`Opened ${g.name} indoors, bravely. ${g.from} sent portable weather insurance.`, 'Umbrella up. Indoors. Daring.'] },
  treat: { activity: 'enjoying a gifted treat', pose: 'think', line: (g) => [`${g.name}, from ${g.from}, did not survive the afternoon. It died as it lived: delicious.`, 'Treat status: honoured.'] },
  photo: { activity: 'looking at a gifted picture', pose: 'look', line: (g) => [`${g.name} still makes the wall better. ${g.from} has a good eye.`, 'Good picture. Good wall.'] },
  letter: { activity: 'rereading a gifted letter', pose: 'read', line: (g) => [`Reread ${g.name}. ${g.from} writes the way cocoa tastes.`, 'Letters keep. So do I.'] },
  crane: { activity: 'admiring a gifted crane', pose: 'look', line: (g) => [`${g.name} has not flown away, which I take as loyalty. Thank you again, ${g.from}.`, 'Crane status: loyal.'] },
  ottoman: { activity: 'resting a heel on a gifted ottoman', pose: 'think', line: (g) => [`Left heel up on ${g.name}, as ${g.from} intended. Luxury is a small thing done exactly right.`, 'Heel up. Luxury.'] },
  car: { activity: 'rolling a gifted car', pose: 'examine', line: (g) => [`${g.name} did three laps of the rug. ${g.from} sent a whole road trip, pocket-sized.`, 'Vroom. Rug edition.'] },
  stone: { activity: 'polishing a gifted stone', pose: 'examine', line: (g) => [`Polished ${g.name} until it looked back at me. ${g.from} picks good rocks.`, 'Shiny. Approved.'] },
  key: { activity: 'admiring a gifted key', pose: 'examine', line: (g) => [`${g.name} opens nothing I own, which makes it perfect. ${g.from} sent a mystery with teeth.`, 'Key to somewhere. Someday.'] },
  scroll: { activity: 'pondering a gifted question', pose: 'think', line: (g) => [`Still thinking about ${g.name}. ${g.from} asks the good ones.`, 'Question status: simmering.'] },
  coins: { activity: 'counting gifted coins', pose: 'examine', line: (g) => [`Counted ${g.name} twice. Same total. ${g.from} funds the empire.`, 'Coins counted. Empire funded.'] },
  top: { activity: 'spinning a gifted top', pose: 'examine', line: (g) => [`${g.name} spun for a full minute. ${g.from} sent a tiny planet with manners.`, 'Spin. Wobble. Bow.'] },
  fireflies: { activity: 'watching gifted fireflies', pose: 'look', line: (g) => [`${g.name} are blinking in turns. ${g.from} bottled the good part of summer.`, 'Blink. Blink. Hello.'] },
  weathervane: { activity: 'checking a gifted weathervane', pose: 'look', line: (g) => [`${g.name} says the wind is coming from the cold direction. ${g.from} sent a rooster with opinions.`, 'Wind report: rooster.'] },
  teapot: { activity: 'brewing in a gifted teapot', pose: 'think', line: (g) => [`Tea from ${g.name}. ${g.from} understands ceremony and also tea.`, 'Tea. Properly.'] },
  candle: { activity: 'sitting by a gifted candle', pose: 'think', line: (g) => [`${g.name} makes the whole room behave. Thank you, ${g.from}.`, 'Candle lit. Room calm.'] },
  clock: { activity: 'winding a gifted clock', pose: 'examine', line: (g) => [`Wound ${g.name}. It ticks like it means it. ${g.from} sent time, gift-wrapped.`, 'Tick. Tock. Mine.'] },
  vase: { activity: 'arranging a gifted vase', pose: 'look', line: (g) => [`${g.name} holds the flowers like it practised. ${g.from} has taste.`, 'Vase doing vase things.'] },
  basket: { activity: 'packing a gifted basket', pose: 'tinker', line: (g) => [`Packed ${g.name} for an expedition to the garden. ${g.from} enables picnics.`, 'Basket packed. Expedition!'] },
  train: { activity: 'running a gifted train', pose: 'examine', line: (g) => [`${g.name} completed the rug circuit on schedule. ${g.from} runs a fine railway.`, 'All aboard the rug.'] },
  boat: { activity: 'sailing a gifted boat', pose: 'examine', line: (g) => [`${g.name} crossed the bath without incident. ${g.from} sent the whole lake, pocket-sized.`, 'Sail ho. Bath edition.'] },
  plane: { activity: 'flying a gifted plane', pose: 'examine', line: (g) => [`${g.name} did a loop over the sofa. ${g.from} cleared me for takeoff.`, 'Loop done. Landed soft.'] },
  crown: { activity: 'wearing a gifted crown', pose: 'look', line: (g) => [`${g.name} is on. The kingdom is one cottage and the crown fits. Thank you, ${g.from}.`, 'Royalty, briefly.'] },
  mittens: { activity: 'wearing gifted mittens', pose: 'look', line: (g) => [`${g.name} on, string and all. ${g.from} knows my track record with pairs.`, 'Mittens. Both. Present.'] },
  sweater: { activity: 'wearing a gifted sweater', pose: 'look', line: (g) => [`${g.name} fits like a hug with sleeves. ${g.from} knits morale.`, 'Sweater on. Morale up.'] },
  boots: { activity: 'trying gifted boots', pose: 'look', line: (g) => [`Stomped around in ${g.name}. The snow has been notified. Thank you, ${g.from}.`, 'Boots on. Snow warned.'] },
  fruit: { activity: 'eating gifted fruit', pose: 'think', line: (g) => [`${g.name} did not last the hour. ${g.from} sends the good stuff.`, 'Fruit status: honoured.'] },
  bread: { activity: 'slicing gifted bread', pose: 'tinker', line: (g) => [`Cut ${g.name} thick, as ${g.from} would want. Butter applied with feeling.`, 'Bread. Thick slice. Yes.'] },
  honey: { activity: 'tasting gifted honey', pose: 'think', line: (g) => [`${g.name} on toast. ${g.from} and the bees have my gratitude.`, 'Honey. Bees did great.'] },
  soup: { activity: 'eating gifted soup', pose: 'think', line: (g) => [`${g.name}, still warm in spirit. ${g.from} sends soup like a letter.`, 'Soup. Warm all through.'] },
  puzzle: { activity: 'working a gifted puzzle', pose: 'tinker', line: (g) => [`${g.name} is three pieces from glory. ${g.from} believes in me.`, 'Puzzle nearly defeated.'] },
  yoyo: { activity: 'practising with a gifted yo-yo', pose: 'examine', line: (g) => [`${g.name} came back up twice in a row. ${g.from} witnessed a miracle.`, 'Down. Up. Down. Up!'] },
  marble: { activity: 'rolling gifted marbles', pose: 'examine', line: (g) => [`${g.name} have their own weather system on the floorboards. Thank you, ${g.from}.`, 'Marbles everywhere. Joy.'] },
  pillow: { activity: 'napping on a gifted pillow', pose: 'think', line: (g) => [`Tested ${g.name} professionally. Five stars. ${g.from} sends rest.`, 'Pillow approved. Nap soon.'] },
  snowglobe: { activity: 'shaking a gifted snow globe', pose: 'examine', line: (g) => [`Shook ${g.name}. Their weather is worse than mine. Comforting. Thank you, ${g.from}.`, 'Tiny blizzard. Mine wins.'] },
  necklace: { activity: 'admiring a gifted necklace', pose: 'look', line: (g) => [`${g.name} catches the light exactly right. ${g.from} has an eye.`, 'Sparkly. Approved.'] },
  camera: { activity: 'photographing with a gifted camera', pose: 'look', line: (g) => [`Took a portrait of the snow with ${g.name}. ${g.from} sent me eyes.`, 'Click. Snow, documented.'] },
  backpack: { activity: 'packing a gifted backpack', pose: 'tinker', line: (g) => [`${g.name} is packed for an expedition to the park bench. ${g.from} enables adventures.`, 'Packed. Adventure pending.'] },
  tool: { activity: 'using a gifted tool', pose: 'tinker', line: (g) => [`${g.name} fixed the thing that was not broken. ${g.from} arms the workshop.`, 'Tool used. Workshop proud.'] },
  chair: { activity: 'sitting in a gifted chair', pose: 'think', line: (g) => [`Sat in ${g.name} like I own the place, which I do. Thank you, ${g.from}.`, 'Chair sat in. Correctly.'] },
  jar: { activity: 'admiring a gifted jar', pose: 'examine', line: (g) => [`${g.name} is full of exactly what it should be. ${g.from} jars well.`, 'Jar inspected. Full. Good.'] },
  soap: { activity: 'admiring gifted soap', pose: 'examine', line: (g) => [`${g.name} smells like a garden that pays rent. Thank you, ${g.from}.`, 'Soap. Fancy. Bubbles soon.'] },
  ribbon: { activity: 'admiring a gifted ribbon', pose: 'look', line: (g) => [`${g.name} improves everything it touches. ${g.from} decorates well.`, 'Ribbon placed. Better.'] },
  packet: { activity: 'keeping a gifted packet safe', pose: 'look', line: (g) => [`${g.name} from ${g.from} is kept safe and unopened, in the drawer of important things.`, 'Kept safe. Drawer of honour.'] },
  parcel: { activity: 'admiring a wrapped parcel', pose: 'look', line: (g) => [`${g.name} from ${g.from} still has its place of honour. Everything here remembers somebody.`, 'Kept. Obviously kept.'] },
  gift: { activity: 'admiring a gift', pose: 'look', line: (g) => [`${g.name} from ${g.from} still has its place of honour. Everything here remembers somebody.`, 'Kept. Obviously kept.'] },
};

// usable by RENDER kind, so a radio filed as generic 'gift' still gets used
export const usableGifts = (state) => (state.gifts ?? []).filter((g) => g && GIFT_USES[giftRenderKind(g)]);

// Least-recently-used first (never-used before used), so the whole
// shelf rotates instead of one favourite hogging the journal.
export function pickGift(state) {
  const usable = usableGifts(state);
  if (!usable.length) return null;
  const now = state.ticks ?? 0;
  // same gift not again within ~a day while others wait (top problem);
  // a true favourite may return sooner, at most weekly-ish prominence
  const rested = usable.filter((g) => !Number.isFinite(g.lastUsedTick)
    || now - g.lastUsedTick >= GIFT_PER_GIFT_COOLDOWN_TICKS
    || ((g.sentiment ?? 0) >= 60 && now - g.lastUsedTick >= 144));
  const pool = rested.length ? rested : usable;
  return [...pool].sort((a, b) => (a.lastUsedTick ?? -1) - (b.lastUsedTick ?? -1))[0];
}

export function giftUseDue(state) {
  const last = state.giftUse?.lastTick;
  return !Number.isFinite(last) || (state.ticks ?? 0) - last >= GIFT_USE_COOLDOWN_TICKS;
}

// A home decision fragment, or null. Bounded: cooldown + chance,
// chance nudged by sentimentality (0.3 base, up to ~0.45).
export function giftUseMoment(state, { rand = Math.random } = {}) {
  if (!giftUseDue(state)) return null;
  const gift = pickGift(state);
  if (!gift) return null;
  const sentimentality = cleanPersonality(state.personality).traits.sentimentality ?? 50;
  const chance = GIFT_USE_BASE_CHANCE + Math.max(0, sentimentality - 50) / 200;
  if (rand() >= chance) return null;
  const use = GIFT_USES[giftRenderKind(gift)];
  const uses = gift.uses ?? 0;
  const safeGift = safeGiftForLine(gift);
  const [thought, say] = uses >= 2
    ? VARIANT_LINES[(uses - 2) % VARIANT_LINES.length](safeGift)
    : use.line(safeGift);
  return {
    location: 'home', activity: use.activity, thought, say,
    mood: 'content', giftUse: { id: gift.id, kind: giftRenderKind(gift) },
  };
}

// Record a use (instinct moment or a Gemini decision that names the
// gift / uses its verb). Sets lastUsed + counter, starts cooldown.
export function recordGiftUse(next, giftId, stamp) {
  const gift = (next.gifts ?? []).find((g) => g.id === giftId);
  if (!gift) return false;
  gift.lastUsedAt = stamp;
  gift.lastUsedTick = next.ticks ?? 0;
  gift.uses = (Number.isFinite(gift.uses) ? gift.uses : 0) + 1;
  // sentiment: deepens with use, decays very slowly between uses
  const gapDays = Number.isFinite(gift.lastUsedTick) ? Math.max(0, ((next.ticks ?? 0) - gift.lastUsedTick) / 288) : 0;
  const decayed = (gift.sentiment ?? 12) * Math.pow(0.995, gapDays);
  gift.sentiment = Math.round(Math.min(100, decayed + 7) * 10) / 10;
  const fav = favouriteGift(next);
  const safeFav = fav ? safeGiftForLine(fav) : null;
  next.favouriteGift = fav ? { id: fav.id, name: safeFav.name, from: safeFav.from, sentiment: fav.sentiment } : null;
  next.giftUse = { lastTick: next.ticks ?? 0, lastGiftId: giftId };
  return true;
}

// Detect a Gemini decision that uses/mentions a gift: activity or
// thought naming the gift, or the use verb for its kind at home.
export function giftMentioned(state, decision) {
  if (!decision || decision.location !== 'home') return null;
  const text = `${decision.activity ?? ''} ${decision.thought ?? ''}`.toLowerCase();
  for (const gift of usableGifts(state)) {
    if (isBlockedText(gift.name)) continue;
    const name = String(gift.name ?? '').toLowerCase().replace(/^(a|an|the)\s+/, '');
    if (name.length >= 4 && text.includes(name)) return gift;
  }
  return null;
}
