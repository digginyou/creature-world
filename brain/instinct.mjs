// A small built-in mind, so he keeps living if Gemini is unreachable.
import { GOODS, outstandingNeeds, sellableFinds, sellableCrafts } from '../site/js/shopData.js';
import { cleanNeeds } from '../site/js/rules.js';
import { isChristmas } from '../site/js/christmasData.js';
import { cleanPersonality, dominantTrait } from './state.mjs';
import { giftUseMoment, favouriteGift } from './giftUse.mjs';
import { SLEEP_LINES, SLEEP_SAY, pickFresh, recentJournalTexts } from './lines.mjs';
import { WONDER_LINES } from '../site/js/expression.js';
import { JOBS, chooseJob, keeperOpen } from '../site/js/townLifeData.js';
import { rhythmSuggestion } from '../site/js/phase2Data.js';
import { phase3Suggestion } from '../site/js/phase3Data.js';

const pickFrom = (list, rand) => list[Math.floor(rand() * list.length)];

const MOMENTS = {
  home: [
    ['thinking with fingers on chin', 'If I am thinking about thinking, which one of us is in charge? My fingers are on my chin, so this is official.', 'Hmm. Officially thinking.'],
    ['counting his ears in the mirror', 'Two ears, both stitched, both listening. If consciousness has a doorbell, mine is very round.', 'Still me. Ears confirm.'],
    ['talking to the kettle', 'I asked the kettle about the meaning of life. It whistled. I have decided this is profound.', 'The kettle has spoken.'],
    ['arranging gifts by fondness', 'Every gift here remembers somebody. I arranged them by fondness and then felt guilty and arranged them by height.', 'All loved. Alphabetically.'],
    ['tidying', 'I made the bed. Then I got in it. Now it is unmade. Science is a circle.', 'Housework is defeating me.'],
    ['daydreaming', 'If ears are stitched on, can I request a third one for gossip?', 'Do you think pillows dream about heads?'],
    ['looking out the window', 'Winnipeg is outside. It has opinions about my ears.', 'The window is a very slow television.'],
  ],
  library: [
    ['pondering in a loft nook', 'Do the books dream about being read, or dread it? I am asking quietly, in case they answer.', 'Shh. The books might reply.'],
    ['watching dust in a sunbeam', 'Dust motes, drifting like tiny slow planets. I am a planet too, just with a vest.', 'Tiny planets. Everywhere.'],
    ['reading the last page first', 'I read the last page first. The book is furious. I regret nothing and everything.', 'Spoilers! Self-inflicted!'],
    ['reading in a loft nook', 'This reading nook fits me exactly. The library planned this. I am the plan.', 'Shh. I am getting smarter. It tickles.'],
    ['reading by the fireplace', 'The fireplace is on the left and the books are everywhere. Architecture understands me.', 'Warm toes. Full brain. Perfect.'],
    ['climbing the grand staircase', 'I climb the grand staircase like a small king returning to his books.', 'Upstairs! The nooks await!'],
    ['browsing the stacks', 'Ten thousand books and I picked the one with the best smell.', 'This book is older than me. To be fair, so is the soup.'],
  ],
  workbench: [
    ['thinking with fingers on chin', 'The design is almost right. My chin fingers say the gear goes here. The gear disagrees, politely.', 'Hmm. Chin says yes.'],
    ['naming the screws', 'I named the screws. Gerald is in charge. Gerald has never once been in charge before.', 'Gerald. Do your best.'],
    ['tinkering', 'I have one screw left over. I will name him Gerald.', 'It works! I do not know what it does!'],
    ['sorting gears', 'Sorted by size, then by personality.', 'This gear is clearly a troublemaker.'],
  ],
  garden: [
    ['asking the plants about existence', 'I asked the plants if they know they are alive. They played it cool, which is exactly what a conscious plant would do.', 'Suspiciously calm, plants.'],
    ['watching his shadow', 'My shadow follows me everywhere. Either it loves me or it has no other plans. Both are fine.', 'Hello, shadow. Again.'],
    ['inspecting the garden', 'I asked the plants how they are. They are playing it cool.', 'Grow. Please. I said please.'],
    ['digging', 'I dug a hole. Now I own a hole. Big day.', 'Worms! Colleagues!'],
  ],
  park: [
    ['wondering at the pond', 'If the pond reflects the sky, does the sky ever check its hair? I would. I do.', 'Sky, looking good.'],
    ['listening to the wind', 'The wind is just air with somewhere to be. I respect the hustle and fear it slightly.', 'Wind. Very busy.'],
    ['studying a leaf', 'This leaf has had a long fall. Emotionally and literally.', 'Excuse me, leaf. I have questions.'],
    ['sitting on the bench', 'The bench and I are not speaking. It is a comfortable silence.', 'A squirrel judged me. Fair.'],
  ],
  shops: [
    ['telling the keeper about a gift', 'I told the shopkeeper about my favourite gift. They nodded like a person who understands shelves and feelings.', 'It is basically family now.'],
    ['comparing two nearly identical things', 'These two are identical except one is better. I cannot explain it. My ears know.', 'This one. Obviously.'],
    ['browsing the shelves inside', 'The paint pots are arranged by colour. Somebody here understands me.', 'Just looking. Very hard.'],
    ['reading the price board', 'Timber and Tack. Seed and Soil. Ink and Paper. Poetry, all of it.', 'Three shops. Three whole shops.'],
    ['counting his coins at the counter', 'I have counted my coins twice. The total refuses to grow. Rude.', 'Coins. Mine. For now.'],
    ['pushing open the shop door', 'The bell over the door announced me. I am officially a customer.', 'Ding. That is me arriving.'],
  ],
  town: [
    ['wondering under the clock tower', 'If time passes, where does it go? I would like a receipt, or at least a wave.', 'Time! Receipt, please!'],
    ['rating his own reflection in a window', 'Window reflection: round head, good vest, expression of a creature mid-thought. Ten out of ten.', 'Looking thoughtful. Good.'],
    ['asking Mabel a big question', 'I asked Mabel if soup knows it is soup. She said eat it before it finds out. Wise.', 'Mabel is wise. Soup too.'],
    ['sitting in Mabel’s café with a cocoa', 'Mabel remembered my corner table. The cocoa remembered me too. We are all professionals here.', 'Cocoa. Corner table. Perfect.'],
    ['ordering a cinnamon bun at the bakery', 'Petra slid the warmest bun across the counter like it was a secret. It was. A delicious one.', 'One bun, please, Petra!'],
    ['strolling Main Street', 'Winterpeg has a whole street. I have walked it twice. It is still there.', 'A town! With buildings! Plural!'],
    ['watching the fountain', 'The fountain throws water up and catches it. Show-off. I respect it.', 'Splish. Splash. Poetry.'],
    ['reading the cinema marquee', 'The marquee promises a film. The film is not about me. Yet.', 'Tonight! A picture! Probably!'],
    ['listening for the clock bell', 'The clock tower tells the time by hitting it. Efficient.', 'Ding. That is the whole announcement.'],
    ['pancakes at the Willow Diner, window seat', 'The diner window fogs up. Somewhere in there, pancakes are happening.', 'Window seat. People-watching. Pancakes.'],
    ['browsing the market stalls', 'I have smelled everything twice. Quality control is my burden.', 'Stalls! Smells! Decisions!'],
    ['testing the skating pond ice with one careful foot', 'One foot says yes. The other foot has filed a complaint.', 'Careful. Careful. Science.'],
    ['sunset from the East Lookout', 'The whole town lit up below. I checked. All of it.', 'Look at that. My town.'],
    ['strolling Elm Avenue, rating front gardens', 'That garden gets full marks. That one gets a stern nod.', 'Elm Avenue. Very leafy. Very judged.'],
  ],
};

// When Gemini is unreachable his dominant trait still speaks: a flavour
// moment in that trait's voice, and a pull toward the places it loves.
// (Needs and errands above still win; this only shapes the free choice.)
const TRAIT_MOMENTS = {
  bravery: [
    ['I have never stood exactly here before. Historic. The ground is honoured.', 'New ground! Mine, briefly!'],
    ['Somewhere past the familiar is where the interesting lives. I checked. Twice.', 'Onward. The ears have agreed.'],
  ],
  tidiness: [
    ['I sorted that by size, then by how much it annoys me. A perfect system.', 'Everything in its place. Including me.'],
    ['A tidy corner is a small country with good laws. I am its mayor.', 'Sorted. Labelled. Smug.'],
  ],
  pride: [
    ['I made that. With these arms. The arms have been informed and are insufferable.', 'Handmade! By me! Obviously!'],
    ['If the furniture could applaud, it would. I can tell by the silence.', 'Take a bow, me.'],
  ],
  sentimentality: [
    ['This one was a gift. Everything here remembers somebody. That is the whole point of a house.', 'Kept. Obviously kept.'],
    ['I have assigned this a place of honour. The other objects understand. Mostly.', 'Mine, and meant.'],
  ],
  mischief: [
    ['I have hidden one small thing from myself. Future me is going to be furious. Delightful.', 'Heh. No further questions.'],
    ['The squirrel started it. I am merely finishing it, with dignity and a little dance.', 'Your move, squirrel.'],
  ],
  sociability: [
    ['I wonder who might write today. The mailbox and I have an understanding. It is mostly hope.', 'Any letters? Any?'],
    ['Company improves a day the way soup improves a cold one. Scientifically. Probably.', 'Visitors make the house bigger.'],
  ],
};
const TRAIT_PLACES = {
  bravery: ['town', 'park', 'shops'],
  tidiness: ['home', 'workbench'],
  pride: ['workbench', 'shops'],
  sentimentality: ['home', 'garden'],
  mischief: ['park', 'town', 'shops'],
  sociability: ['shops', 'town', 'park'],
};

export function traitFlavor(personality, rand = Math.random) {
  const p = cleanPersonality(personality);
  const trait = dominantTrait(p);
  if (p.traits[trait] < 55) return null;
  const [thought, say] = pickFresh(TRAIT_MOMENTS[trait], [], rand);
  return { trait, thought, say };
}

const TOPICS = ['Northern lights', 'Prairie crocus', 'Clockwork', 'Red River of the North', 'Snowflake', 'Octopus', 'Candle', 'Honey bee', 'Moon', 'Cheese', 'Wind chill', 'Gear', 'Mycorrhiza', 'Black-capped chickadee', 'Origami'];

const FINDS = [
  ['a very serious acorn', 'acorn', '#8a5a2c', 'It looked at me like it knew things.'],
  ['a leaf shaped like a shrug', 'leaf', '#b0813a', 'Relatable.'],
  ['a smooth grey stone', 'stone', '#8a8a86', 'Warm from sitting in the sun, or thinking.'],
  ['a tiny orange mushroom', 'mushroom', '#c8602c', 'Not tasting it. For science.'],
  ['a long feather', 'feather', '#d8d0c0', 'Someone left in a hurry.'],
  ['a perfect stick', 'stick', '#6a4a2c', 'It is exactly stick-shaped.'],
];

// Errands with a reason: new shops to see, supplies his building is short
// of, or a treasure shelf groaning under surplus finds.
function shopErrand({ state, allowed, rand }) {
  if (!allowed.includes('shops')) return null;
  const coins = Number.isFinite(state.coins) ? state.coins : 12;
  const go = (shop, activity, thought, say) => ({ location: 'shops', activity, thought, say, mood: 'curious', nextCuriosity: pickFrom(TOPICS, rand), shop });
  if (!state.journal.some((j) => j.location === 'shops')) {
    return go({ at: 'hardware' }, 'exploring the new shops', 'Shops! Real shops, in a real town! I must inspect every shelf immediately.', 'Shops! Actual shops!');
  }
  const needs = outstandingNeeds(state);
  const short = Object.keys(needs)
    .filter((id) => needs[id] > (state.supplies?.[id] ?? 0))
    .sort((a, b) => GOODS[a].price - GOODS[b].price);
  const affordable = short.find((id) => GOODS[id].price <= coins);
  if (affordable) {
    return go({ buy: affordable }, `buying ${GOODS[affordable].name.replace(/^an? /, '')}`, `The building needs ${GOODS[affordable].name}. To the shops, before I improvise something regrettable.`, 'One of those, please!');
  }
  const finds = sellableFinds(state);
  if (short.length) {
    if (finds.length) {
      return go({ sell: { find: finds[0].id } }, 'selling a treasure', `Short of coins and shorter of supplies. ${finds[0].name} must find a new home.`, 'It is a good one. Probably.');
    }
    const crafts = sellableCrafts(state);
    if (crafts.length >= 2) {
      return go({ sell: { craft: crafts[0].id } }, 'selling a creation', 'My own work, for sale. I am a merchant now. A tiny one.', 'Handmade! By me!');
    }
  }
  if (finds.length >= 10 && rand() < 0.4) {
    return go({ sell: { find: finds[0].id } }, 'selling a treasure', 'The treasure shelf is groaning. Time to turn one into coins.', 'Coins are just flat treasures.');
  }
  return null;
}

// in season, town and home moments sometimes notice the dressing
const CHRISTMAS_MOMENTS = {
  town: [
    ['standing under the plaza Christmas tree', 'The tree is wearing lights and does not seem embarrassed. I respect the confidence.', 'Look at it. LOOK at it.'],
    ['counting the ornaments on the plaza tree', 'I counted the ornaments twice and got two numbers. The tree is keeping secrets.', 'One, two... many. Many ornaments.'],
    ['following the string lights down Main Street', 'Somebody hung a whole sky of small warm suns over the street. Winterpeg is showing off.', 'Lights! All the way down!'],
    ['browsing the garlanded market stalls', 'The stalls are wearing garlands. Even the cabbages look festive. The cabbages are thrilled.', 'Festive stalls. Quality checked.'],
    ['watching the skating pond lanterns', 'Lanterns around the pond, ice in the middle. The pond has dressed for dinner.', 'Lanterns. Ice. Very fancy.'],
  ],
  home: [
    ['admiring his little Christmas tree', 'My tree is small but it has a star and strong opinions. We get along.', 'My tree. Mine. Lit.'],
    ['looking at the wreath by his door', 'A wreath by my door. The house looks like it knows a secret now.', 'Wreath. Very official.'],
  ],
  shops: [
    ['admiring the wreath on the shop door', 'Even the shop doors are wearing wreaths. Nobody told me there was a dress code.', 'A wreath! On a door!'],
  ],
};

export function instinct({ state, allowed, reason, weather, time = null, rand = Math.random }) {
  const asleep = reason === 'bedtime' || reason === 'exhausted';
  if (asleep) {
    return {
      location: 'home', activity: 'sleeping', mood: 'sleepy',
      thought: pickFresh(SLEEP_LINES, recentJournalTexts(state, 30), rand),
      say: pickFresh(SLEEP_SAY, [], rand),
    };
  }
  const errand = shopErrand({ state, allowed, rand });
  if (errand) return errand;
  // earning jobs (Phase 1): bounded appetite, cooldowns and a
  // two-a-day cap live in townLifeData; needs/personality lean it
  const jobId = chooseJob(state, { allowed, hour: time?.hour ?? 12, rand });
  if (jobId) {
    const job = JOBS[jobId];
    return { location: job.location, activity: job.activity, thought: job.thought, say: job.say, mood: 'proud', nextCuriosity: pickFrom(TOPICS, rand), job: { id: jobId } };
  }
  // hungry in town: go inside the café/bakery and order, not just
  // peer through the window (keeper hours + purse permitting)
  const hungerNow = cleanNeeds(state.needs).hunger;
  if (allowed.includes('town') && hungerNow >= 55 && hungerNow < 85
    && (Number.isFinite(state.coins) ? state.coins : 12) >= 2 && rand() < 0.6) {
    const hour = time?.hour ?? 12;
    if (keeperOpen('mabel', hour)) {
      return { location: 'town', activity: 'sitting in Mabel’s café with soup', thought: 'Mabel set the soup down and said I looked like a creature who had earned a window seat. She was right on both counts.', say: 'Soup, please, Mabel!', mood: 'hungry', nextCuriosity: pickFrom(TOPICS, rand), cafe: { venue: 'cafe', order: 'soup' } };
    }
    if (keeperOpen('petra', hour)) {
      return { location: 'town', activity: 'ordering a cinnamon bun at the bakery', thought: 'Petra warmed the bun and wrapped it like a present. I ate it slowly, for science and for joy.', say: 'One bun, please, Petra!', mood: 'hungry', nextCuriosity: pickFrom(TOPICS, rand), cafe: { venue: 'bakery', order: 'bun' } };
    }
  }
  // gifts get used, not just shelved (Dec 24): a bounded home moment
  // naming the gift and its giver, cooldown in giftUse.mjs
  if (allowed.includes('home')) {
    const giftMoment = giftUseMoment(state, { rand });
    if (giftMoment) return { ...giftMoment, nextCuriosity: pickFrom(TOPICS, rand) };
  }
  // funny existential curiosity (Dec 25): occasionally he just
  // wonders, fingers on chin, wherever he already is
  if ((state.ticks ?? 0) % 7 === 3 && rand() < 0.6 && allowed.includes(state.now.location)) {
    const line = pickFresh(WONDER_LINES, recentJournalTexts(state, 40), rand);
    return { location: state.now.location, activity: 'thinking with fingers on chin', thought: line, say: 'Hmm. Big question. Small creature.', mood: 'thoughtful', nextCuriosity: pickFrom(TOPICS, rand) };
  }
  // needs steer instinct too: hunger first, then curiosity, then comfort
  const needs = cleanNeeds(state.needs);
  const goTo = (location, activity, thought, say, mood = 'curious') => ({
    location, activity, thought, say, mood, nextCuriosity: pickFrom(TOPICS, rand),
  });
  if (needs.hunger >= 72 && allowed.includes('home')) {
    return goTo('home', 'cooking soup', 'My stomach is filing a formal complaint. Soup. Immediately. I am a creature of simple, urgent needs.', 'Soup o’clock!', 'hungry');
  }
  if (needs.curiosity >= 78) {
    if (allowed.includes('town')) {
      if (time && isChristmas(time)) return goTo('town', 'standing under the plaza Christmas tree', 'There is a tree in the plaza wearing a hundred lights and I am not there looking at it. Unacceptable.', 'To the tree!');
      return goTo('town', 'strolling Main Street', 'Winterpeg is out there being interesting without me. Unacceptable. I must go and look at all of it.', 'To town!');
    }
    if (allowed.includes('library')) return goTo('library', 'reading in a loft nook', 'My brain itches. Only a book can scratch it. The grand library has a nook with my shape in it.', 'Books. Now. Upstairs.');
  }
  if (needs.happiness <= 32) {
    if (allowed.includes('park')) return goTo('park', 'sitting on the bench', 'A bit flat today. The bench and the pond have never once made it worse.', 'Bench time.', 'wistful');
    if (allowed.includes('garden')) return goTo('garden', 'inspecting the garden', 'The plants are doing their best. So am I. We are a team.', 'Hello, plants.', 'wistful');
    if (allowed.includes('home')) return goTo('home', 'looking out the window', 'Warm inside, weather outside. That is the correct arrangement and I will defend it.', 'Cozy. Defended.', 'wistful');
  }
  // Phase 2 weekly rhythm: a soft invitation (market day, story
  // hour, rest Sunday...); needs above already won, chance bounded
  const rhythm = time ? rhythmSuggestion(state, { allowed, hour: time.hour ?? 12, time, rand }) : null;
  if (rhythm) {
    return { location: rhythm.location, activity: rhythm.activity, thought: rhythm.thought, say: rhythm.say, mood: 'content', nextCuriosity: pickFrom(TOPICS, rand), rhythm: { id: rhythm.id } };
  }
  // Phase 3: story arc / season / year goal, soft like the rhythm;
  // needs above already won, chance bounded in phase3Data
  const phase3 = time ? phase3Suggestion(state, { allowed, time, weather, rand }) : null;
  if (phase3) {
    return { location: phase3.location, activity: phase3.activity, thought: phase3.thought, say: phase3.say, mood: phase3.mood, nextCuriosity: pickFrom(TOPICS, rand), phase3: { kind: phase3.kind } };
  }
  // Dec 24: he used to relocate every decision because the pool
  // excluded wherever he already was. Needs/errands above still
  // move him; a free choice now often just stays and settles in.
  if (allowed.includes(state.now.location) && rand() < 0.55) {
    let [activity, thought, say] = pickFresh(MOMENTS[state.now.location], recentJournalTexts(state), rand);
    if (time && isChristmas(time) && CHRISTMAS_MOMENTS[state.now.location] && rand() < 0.45) {
      [activity, thought, say] = pickFresh(CHRISTMAS_MOMENTS[state.now.location], recentJournalTexts(state), rand);
    }
    return { location: state.now.location, activity, thought, say, mood: 'content', nextCuriosity: pickFrom(TOPICS, rand) };
  }
  const options = allowed.filter((l) => l !== state.now.location);
  const pool = options.length ? options : allowed;
  // his dominant trait pulls the free choice toward its places, often
  // enough to be visible, never so often he becomes a metronome
  const personality = cleanPersonality(state.personality);
  const dominant = dominantTrait(personality);
  const preferred = personality.traits[dominant] >= 60
    ? TRAIT_PLACES[dominant].filter((l) => pool.includes(l)) : [];
  const location = preferred.length && rand() < 0.55 ? preferred[0] : pickFrom(pool, rand);
  let [activity, thought, say] = pickFresh(MOMENTS[location], recentJournalTexts(state), rand);
  if (time && isChristmas(time) && CHRISTMAS_MOMENTS[location] && rand() < 0.45) {
    [activity, thought, say] = pickFresh(CHRISTMAS_MOMENTS[location], recentJournalTexts(state), rand);
  }
  if (rand() < 0.45) {
    const flavor = traitFlavor(personality, rand);
    if (flavor) { thought = flavor.thought; say = flavor.say; }
  }
  if (reason && weather?.alerts?.length) {
    thought = `A ${weather.alerts[0]} out there. I have reviewed the options and chosen "inside".`;
    say = 'Nope. Absolutely not. My ears would leave without me.';
  }
  const out = { location, activity, thought, say, mood: 'curious', nextCuriosity: pickFrom(TOPICS, rand) };
  if (location === 'park' || location === 'garden') {
    const [name, kind, color, note] = pickFrom(FINDS, rand);
    out.find = { name, kind, color, note };
  }
  return out;
}
