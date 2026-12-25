// Using the gifts (Dec 24, at the user's direction): he talks about
// gifts slightly more often and actually uses them — radio on, teddy
// cuddled, mug in both hands — bounded so it never turns spammy.
// A use moment can happen at home at most once per COOLDOWN ticks
// (ticks are 5-minute wakes; decisions land roughly every 9), and
// the least-recently-used usable gift goes first, so everything on
// the shelf gets its turn. Sentimentality raises the odds a little.
import { cleanPersonality } from './state.mjs';

export const GIFT_USE_COOLDOWN_TICKS = 18; // ~1.5 hours between gift moments
export const GIFT_USE_BASE_CHANCE = 0.3;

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
  gift: { activity: 'admiring a gift', pose: 'look', line: (g) => [`${g.name} from ${g.from} still has its place of honour. Everything here remembers somebody.`, 'Kept. Obviously kept.'] },
};

export const usableGifts = (state) => (state.gifts ?? []).filter((g) => g && GIFT_USES[g.kind]);

// Least-recently-used first (never-used before used), so the whole
// shelf rotates instead of one favourite hogging the journal.
export function pickGift(state) {
  const usable = usableGifts(state);
  if (!usable.length) return null;
  return [...usable].sort((a, b) => (a.lastUsedTick ?? -1) - (b.lastUsedTick ?? -1))[0];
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
  const use = GIFT_USES[gift.kind];
  const [thought, say] = use.line(gift);
  return {
    location: 'home', activity: use.activity, thought, say,
    mood: 'content', giftUse: { id: gift.id, kind: gift.kind },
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
  next.giftUse = { lastTick: next.ticks ?? 0, lastGiftId: giftId };
  return true;
}

// Detect a Gemini decision that uses/mentions a gift: activity or
// thought naming the gift, or the use verb for its kind at home.
export function giftMentioned(state, decision) {
  if (!decision || decision.location !== 'home') return null;
  const text = `${decision.activity ?? ''} ${decision.thought ?? ''}`.toLowerCase();
  for (const gift of usableGifts(state)) {
    const name = String(gift.name ?? '').toLowerCase().replace(/^(a|an|the)\s+/, '');
    if (name.length >= 4 && text.includes(name)) return gift;
  }
  return null;
}
