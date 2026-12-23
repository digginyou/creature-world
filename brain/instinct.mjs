// A small built-in mind, so he keeps living if Gemini is unreachable.
import { GOODS, outstandingNeeds, sellableFinds, sellableCrafts } from '../site/js/shopData.js';
import { cleanNeeds } from '../site/js/rules.js';

const pickFrom = (list, rand) => list[Math.floor(rand() * list.length)];

const MOMENTS = {
  home: [
    ['tidying', 'I made the bed. Then I got in it. Now it is unmade. Science is a circle.', 'Housework is defeating me.'],
    ['daydreaming', 'If ears are stitched on, can I request a third one for gossip?', 'Do you think pillows dream about heads?'],
    ['looking out the window', 'Winnipeg is outside. It has opinions about my ears.', 'The window is a very slow television.'],
  ],
  library: [
    ['reading', 'This book is older than me. To be fair, so is the soup.', 'Shh. I am getting smarter. It tickles.'],
    ['stacking books', 'The taller the stack, the smarter the chair.', 'Structural reading. Very advanced.'],
  ],
  workbench: [
    ['tinkering', 'I have one screw left over. I will name him Gerald.', 'It works! I do not know what it does!'],
    ['sorting gears', 'Sorted by size, then by personality.', 'This gear is clearly a troublemaker.'],
  ],
  garden: [
    ['inspecting the garden', 'I asked the plants how they are. They are playing it cool.', 'Grow. Please. I said please.'],
    ['digging', 'I dug a hole. Now I own a hole. Big day.', 'Worms! Colleagues!'],
  ],
  park: [
    ['studying a leaf', 'This leaf has had a long fall. Emotionally and literally.', 'Excuse me, leaf. I have questions.'],
    ['sitting on the bench', 'The bench and I are not speaking. It is a comfortable silence.', 'A squirrel judged me. Fair.'],
  ],
  shops: [
    ['browsing the windows', 'The paint pots are arranged by colour. Somebody here understands me.', 'Just looking. Very hard.'],
    ['reading the signs', 'Timber and Tack. Seed and Soil. Ink and Paper. Poetry, all of it.', 'Three shops. Three whole shops.'],
    ['counting his coins', 'I have counted my coins twice. The total refuses to grow. Rude.', 'Coins. Mine. For now.'],
  ],
  town: [
    ['strolling Main Street', 'Winterpeg has a whole street. I have walked it twice. It is still there.', 'A town! With buildings! Plural!'],
    ['watching the fountain', 'The fountain throws water up and catches it. Show-off. I respect it.', 'Splish. Splash. Poetry.'],
    ['reading the cinema marquee', 'The marquee promises a film. The film is not about me. Yet.', 'Tonight! A picture! Probably!'],
    ['listening for the clock bell', 'The clock tower tells the time by hitting it. Efficient.', 'Ding. That is the whole announcement.'],
  ],
};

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
    return go({ at: 'hardware' }, 'exploring the new shops', 'Shops! Real shops, at the end of my own trail! I must inspect every window immediately.', 'Shops! Actual shops!');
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

export function instinct({ state, allowed, reason, weather, rand = Math.random }) {
  const asleep = reason === 'bedtime' || reason === 'exhausted';
  if (asleep) {
    return {
      location: 'home', activity: 'sleeping', mood: 'sleepy',
      thought: pickFrom(['zzz... the gears are made of cheese...', 'zzz... no, YOU are a small potato...', 'zzz... five more winters...'], rand),
      say: 'mmnh... library is closed...',
    };
  }
  const errand = shopErrand({ state, allowed, rand });
  if (errand) return errand;
  // needs steer instinct too: hunger first, then curiosity, then comfort
  const needs = cleanNeeds(state.needs);
  const goTo = (location, activity, thought, say, mood = 'curious') => ({
    location, activity, thought, say, mood, nextCuriosity: pickFrom(TOPICS, rand),
  });
  if (needs.hunger >= 72 && allowed.includes('home')) {
    return goTo('home', 'cooking soup', 'My stomach is filing a formal complaint. Soup. Immediately. I am a creature of simple, urgent needs.', 'Soup o’clock!', 'hungry');
  }
  if (needs.curiosity >= 78) {
    if (allowed.includes('town')) return goTo('town', 'strolling Main Street', 'Winterpeg is out there being interesting without me. Unacceptable. I must go and look at all of it.', 'To town!');
    if (allowed.includes('library')) return goTo('library', 'reading', 'My brain itches. Only a book can scratch it. A big one, with facts.', 'Books. Now.');
  }
  if (needs.happiness <= 32) {
    if (allowed.includes('park')) return goTo('park', 'sitting on the bench', 'A bit flat today. The bench and the pond have never once made it worse.', 'Bench time.', 'wistful');
    if (allowed.includes('garden')) return goTo('garden', 'inspecting the garden', 'The plants are doing their best. So am I. We are a team.', 'Hello, plants.', 'wistful');
    if (allowed.includes('home')) return goTo('home', 'looking out the window', 'Warm inside, weather outside. That is the correct arrangement and I will defend it.', 'Cozy. Defended.', 'wistful');
  }
  const options = allowed.filter((l) => l !== state.now.location);
  const location = pickFrom(options.length ? options : allowed, rand);
  let [activity, thought, say] = pickFrom(MOMENTS[location], rand);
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
