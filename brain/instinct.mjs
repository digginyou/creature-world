// A small built-in mind, so he keeps living if Gemini is unreachable.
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

export function instinct({ state, allowed, reason, weather, rand = Math.random }) {
  const asleep = reason === 'bedtime' || reason === 'exhausted';
  if (asleep) {
    return {
      location: 'home', activity: 'sleeping', mood: 'sleepy',
      thought: pickFrom(['zzz... the gears are made of cheese...', 'zzz... no, YOU are a small potato...', 'zzz... five more winters...'], rand),
      say: 'mmnh... library is closed...',
    };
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
