// What a visitor's gift actually IS (Dec 25, user's direction: gifts
// render as the real object, not a generic gift box). One shared
// inference table used by the mailbox (filing new gifts), the shelf
// renderer (gifts already in state, some filed as generic 'gift'),
// gift-use moments, and the diary. The NAME is the truth: a radio
// filed as 'gift' is a radio. Only a name nothing recognises falls
// back to a wrapped parcel, name-card and all.
//
// Order matters: specific before general (music box before box,
// fireflies before jar, snow globe before globe, cocoa before mug
// is fine either way — both render a mug).
export const GIFT_KIND_RULES = [
  [/\b(condom|comdom)\b/, 'packet'],
  [/\b(firefl(y|ies)|glow ?worms?|lightning bugs?)\b/, 'fireflies'],
  [/\b(snow ?globe|snowglobe)\b/, 'snowglobe'],
  [/\b(weathervane|weather vane|wind vane)\b/, 'weathervane'],
  [/\b(spinning top|wooden top|toy top)\b/, 'top'],
  [/\b(coins?|loonie|toonie|quarters?|dimes?|nickels?|pennies|money|dollars?|cash)\b/, 'coins'],
  [/\b(radio|record player|gramophone|turntable|speaker|boombox)\b/, 'radio'],
  [/\b(crane|origami)\b/, 'crane'],
  [/\b(ottoman|footstool|foot stool)\b/, 'ottoman'],
  [/\b(question|riddle)\b/, 'scroll'],
  [/\b(scroll|map|treasure map)\b/, 'scroll'],
  [/\b(music box|musicbox)\b/, 'instrument'],
  [/\b(teddy( bear)?|stuffed bear)\b/, 'teddy'],
  [/\b(bunny|rabbit|cat|dog|puppy|kitten|duck|penguin|owl|bird|frog|fish|whale|dinosaur|dino|dragon|fox|bear|mouse|pig|elephant|giraffe|monkey|lion|tiger|horse|unicorn|doll|puppet)\b/, 'critter'],
  [/\b(plush|stuffed (animal|toy)|soft toy)\b/, 'teddy'],
  [/\b(book|novel|storybook|comic|magazine|journal|diary|notebook|atlas|dictionary|cookbook|poetry|poems?)\b/, 'book'],
  [/\b(bouquet|flowers?|roses?|tulips?|dais(y|ies)|sunflowers?|lil(y|ies)|dandelions?|violets?|orchids?)\b/, 'flower'],
  [/\b(teapot|kettle)\b/, 'teapot'],
  [/\b(cocoa|hot chocolate|coffee|tea|mug|cup|thermos|flask)\b/, 'mug'],
  [/\b(yo-?yo)\b/, 'yoyo'],
  [/\b(marbles?)\b/, 'marble'],
  [/\b(ball|soccer|basketball|baseball|tennis|football)\b/, 'ball'],
  [/\b(train|locomotive)\b/, 'train'],
  [/\b(boat|ship|sailboat|canoe|kayak|submarine)\b/, 'boat'],
  [/\b(plane|airplane|jet|helicopter|rocket|spaceship)\b/, 'plane'],
  [/\b(car|truck|bus|tractor|bicycle|bike|scooter|skateboard|sled|toboggan|wagon|cart)\b/, 'car'],
  [/\b(crown|tiara)\b/, 'crown'],
  [/\b(hat|cap|toque|beanie|bonnet|helmet)\b/, 'hat'],
  [/\b(mittens?|gloves?)\b/, 'mittens'],
  [/\b(sweater|jumper|cardigan|hoodie|coat|jacket|dress|shirt)\b/, 'sweater'],
  [/\b(boots?|shoes?|sneakers?|slippers?|skates?)\b/, 'boots'],
  [/\b(scarf|socks?|shawl|wrap)\b/, 'scarf'],
  [/\b(apple|pear|orange|banana|lemon|peach|plum|berries|strawberr(y|ies)|grapes?|melon)\b/, 'fruit'],
  [/\b(bread|loaf|buns?|croissant|bagel|pretzel)\b/, 'bread'],
  [/\b(honey|jam|jelly|preserves?)\b/, 'honey'],
  [/\b(soup|stew|bowl of)\b/, 'soup'],
  [/\b(cookies?|biscuits?|cakes?|cupcakes?|muffins?|cand(y|ies)|chocolate|snacks?|pies?|donuts?|doughnuts?|brownies?|fudge|lollipop|sweets?|treats?|cheese|pizza|sandwich)\b/, 'treat'],
  [/\b(gem|crystal|diamond|ruby|emerald|sapphire|amethyst|quartz)\b/, 'stone'],
  [/\b(rock|stone|pebble|shell|seashell|fossil|acorn|pinecone|feather)\b/, 'stone'],
  [/\b(puzzle|jigsaw)\b/, 'puzzle'],
  [/\b(blocks?|lego|building blocks|bricks?)\b/, 'blocks'],
  [/\b(kite)\b/, 'kite'],
  [/\b(umbrella|parasol)\b/, 'umbrella'],
  [/\b(plant|seedling|sprout|cactus|succulent|bonsai|herb|seeds?|sapling|tree)\b/, 'plant'],
  [/\b(candle|candlestick)\b/, 'candle'],
  [/\b(lamp|lantern|flashlight|torch|night ?light|light)\b/, 'lamp'],
  [/\b(clock|watch|hourglass|timer)\b/, 'clock'],
  [/\b(vase|jug|pitcher|pottery)\b/, 'vase'],
  [/\b(basket|hamper)\b/, 'basket'],
  [/\b(picture|photo|painting|drawing|portrait|poster|print|artwork)\b/, 'photo'],
  [/\b(letter|card|note|postcard|envelope|valentine)\b/, 'letter'],
  [/\b(key|padlock|lock)\b/, 'key'],
  [/\b(bell|chime|wind ?chimes?)\b/, 'bell'],
  [/\b(guitar|violin|ukulele|banjo|mandolin|cello|harp)\b/, 'instrument'],
  [/\b(drum|trumpet|flute|piano|keyboard|harmonica|tambourine|xylophone|horn|clarinet|saxophone)\b/, 'instrument'],
  [/\b(pillow|cushion)\b/, 'pillow'],
  [/\b(blanket|quilt|afghan|throw)\b/, 'blanket'],
  [/\b(necklace|bracelet|ring|earrings?|pendant|locket|jewellery|jewelry|beads?)\b/, 'necklace'],
  [/\b(camera|binoculars?|telescope|magnifying glass|compass)\b/, 'camera'],
  [/\b(backpack|bag|satchel|purse|tote|knapsack)\b/, 'backpack'],
  [/\b(hammer|wrench|screwdriver|saw|tool|tools|toolbox|pliers|drill|shovel|rake|watering can|trowel)\b/, 'tool'],
  [/\b(chair|stool|bench|rocking chair)\b/, 'chair'],
  [/\b(table|desk|shelf|shelves|bookcase|cabinet|drawer)\b/, 'chair'],
  [/\b(jar|bottle|vial)\b/, 'jar'],
  [/\b(soap|toothbrush|comb|brush|mirror|towel)\b/, 'soap'],
  [/\b(ribbon|bow|balloon|flag|banner|garland|wreath|ornament|bauble|star)\b/, 'ribbon'],
  [/\b(box|chest|trunk|crate|parcel|package|present|gift)\b/, 'parcel'],
];

// every kind with a real-object builder in gifts.js ('gift'/'parcel'
// is the wrapped-parcel fallback for truly unrecognisable names)
export const GIFT_KINDS = [
  'teddy', 'critter', 'book', 'flower', 'mug', 'teapot', 'ball', 'yoyo', 'marble',
  'car', 'train', 'boat', 'plane', 'hat', 'crown', 'scarf', 'mittens', 'sweater', 'boots',
  'treat', 'fruit', 'bread', 'honey', 'soup', 'stone', 'blocks', 'puzzle', 'kite', 'umbrella',
  'plant', 'lamp', 'candle', 'clock', 'vase', 'basket', 'photo', 'letter', 'key', 'bell',
  'radio', 'instrument', 'blanket', 'pillow', 'crane', 'ottoman', 'scroll', 'coins', 'top',
  'fireflies', 'weathervane', 'snowglobe', 'necklace', 'camera', 'backpack', 'tool', 'chair',
  'jar', 'soap', 'ribbon', 'packet', 'parcel',
];

export function inferGiftKind(name, filedKind = null) {
  const t = String(name ?? '').toLowerCase();
  for (const [pattern, kind] of GIFT_KIND_RULES) if (pattern.test(t)) return kind;
  if (filedKind && filedKind !== 'gift' && GIFT_KINDS.includes(filedKind)) return filedKind;
  return 'parcel';
}

// the kind a stored gift renders/uses as, whatever it was filed under
export const giftRenderKind = (gift) => inferGiftKind(gift?.name, gift?.kind);

const LABELS = {
  teddy: 'teddy bear', critter: 'plush friend', book: 'book', flower: 'flowers', mug: 'mug',
  teapot: 'teapot', ball: 'ball', yoyo: 'yo-yo', marble: 'marbles', car: 'toy vehicle',
  train: 'toy train', boat: 'toy boat', plane: 'toy plane', hat: 'hat', crown: 'crown',
  scarf: 'scarf', mittens: 'mittens', sweater: 'sweater', boots: 'boots', treat: 'treat',
  fruit: 'fruit', bread: 'bread', honey: 'honey jar', soup: 'soup bowl', stone: 'stone',
  blocks: 'blocks', puzzle: 'puzzle', kite: 'kite', umbrella: 'umbrella', plant: 'plant',
  lamp: 'lamp', candle: 'candle', clock: 'clock', vase: 'vase', basket: 'basket',
  photo: 'picture', letter: 'letter', key: 'key', bell: 'bell', radio: 'radio',
  instrument: 'instrument', blanket: 'blanket', pillow: 'pillow', crane: 'paper crane',
  ottoman: 'ottoman', scroll: 'scroll', coins: 'coins', top: 'spinning top',
  fireflies: 'jar of fireflies', weathervane: 'weathervane', snowglobe: 'snow globe',
  necklace: 'necklace', camera: 'camera', backpack: 'backpack', tool: 'tool', chair: 'chair',
  jar: 'jar', soap: 'soap', ribbon: 'ribbon', packet: 'sealed packet', parcel: 'wrapped parcel',
};
export const giftKindLabel = (gift) => LABELS[giftRenderKind(gift)] ?? 'gift';
