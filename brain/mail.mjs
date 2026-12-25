// His mailbox. Visitors leave notes and small gifts as GitHub issues titled
// "For Noodle: ..." (the site's guest-book form writes them; the old
// "For Button:" prefix still counts until the worker is redeployed). Every wake-up he
// reads the new ones, puts gifts in his world, remembers the visitor, and replies.
import { think } from './gemini.mjs';
import { localTime } from './weather.mjs';
import { personalityLine, cleanPersonality, evolvePersonality, dominantTrait } from './state.mjs';
import { parseMoneyGift, creditCoinGift, migrateShelfCoins, coinGiftLine } from './coinGifts.mjs';

export const MAIL_PREFIX = 'For Noodle:';
// The live guest-book worker still files under the old name until it is
// redeployed; both prefixes are his mail.
export const MAIL_PREFIXES = [MAIL_PREFIX, 'For Button:'];
const ISSUES_URL = 'https://api.github.com/repos/digginyou/creature-world/issues?state=open&per_page=30&sort=created&direction=asc';
const MAX_PER_WAKE = 3;

const KINDS = [
  [/\b(teddy|bear|plush|stuffed animal|bunny|rabbit|doll)\b/, 'teddy'],
  [/\b(book|novel|story|comic)\b/, 'book'],
  [/\b(flower|bouquet|rose|tulip|daisy|sunflower)\b/, 'flower'],
  [/\b(mug|cup|teapot|kettle)\b/, 'mug'],
  [/\b(ball|marble|yo-?yo)\b/, 'ball'],
  [/\b(car|truck|train|bus|boat|plane|rocket)\b/, 'car'],
  [/\b(hat|cap|toque|beanie|crown)\b/, 'hat'],
  [/\b(scarf|mittens?|gloves?|socks?|sweater)\b/, 'scarf'],
  [/\b(cookie|cake|cupcake|muffin|candy|chocolate|snack|pie|donut|biscuit)\b/, 'treat'],
  [/\b(rock|stone|pebble|gem|crystal)\b/, 'stone'],
  [/\b(blocks?|lego|puzzle)\b/, 'blocks'],
  [/\b(kite)\b/, 'kite'],
  [/\b(umbrella)\b/, 'umbrella'],
  [/\b(plant|seedling|sprout|cactus)\b/, 'plant'],
  [/\b(lamp|lantern|candle|light)\b/, 'lamp'],
  [/\b(picture|photo|painting|drawing|portrait)\b/, 'photo'],
  [/\b(letter|card|note|postcard)\b/, 'letter'],
  [/\b(key)\b/, 'key'],
  [/\b(bell|chime)\b/, 'bell'],
  [/\b(radio|record player|gramophone|speaker)\b/, 'radio'],
  [/\b(drum|guitar|trumpet|flute|piano|violin|music box)\b/, 'instrument'],
  [/\b(blanket|quilt|pillow)\b/, 'blanket'],
  [/\b(crane|origami)\b/, 'crane'],
  [/\b(ottoman|footstool|foot stool)\b/, 'ottoman'],
  [/\b(question)\b/, 'scroll'],
  [/\b(bird|duck|penguin|owl|cat|dog|frog|fish|whale|dinosaur|dragon)\b/, 'critter'],
];

export function giftKind(text) {
  const t = String(text ?? '').toLowerCase();
  for (const [pattern, kind] of KINDS) if (pattern.test(t)) return kind;
  return 'gift';
}

const COLOR_WORDS = {
  red: '#b03a2e', orange: '#d97b2f', yellow: '#e3b83c', gold: '#c9a455', green: '#4a7c43', teal: '#2f7f7a',
  blue: '#3f6a9a', purple: '#6b4a8a', pink: '#d98aa6', brown: '#8a5a33', white: '#e8e2d4', cream: '#e6d3ae',
  black: '#33302c', grey: '#8c8a82', gray: '#8c8a82', silver: '#b9bcc2',
};
const PALETTE = ['#b03a2e', '#3f6a9a', '#4a7c43', '#c9a455', '#6b4a8a', '#d97b2f', '#2f7f7a', '#8a5a33', '#d98aa6', '#7a4f2c'];

export function giftColor(text, seedText = '') {
  const t = String(text ?? '').toLowerCase();
  for (const [word, hex] of Object.entries(COLOR_WORDS)) if (new RegExp(`\\b${word}\\b`).test(t)) return hex;
  let hash = 0;
  for (const ch of `${text}|${seedText}`) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}

function cleanText(text) {
  return String(text ?? '')
    .replace(/https?:\/\/\S+/gi, '')
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function sanitize(text, max) {
  return cleanText(text).slice(0, max);
}

// Generated replies should end like sentences, not like a door closing mid-word.
export function trimToFit(text, max) {
  const clean = cleanText(text);
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const sentenceEnd = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('! '), cut.lastIndexOf('? '));
  if (sentenceEnd >= 80) return cut.slice(0, sentenceEnd + 1);
  const wordEnd = cut.lastIndexOf(' ');
  const trimmed = wordEnd > 40 ? cut.slice(0, wordEnd) : cut;
  return `${trimmed.replace(/[,;:]+$/, '')}…`;
}

export function parseIssue(issue) {
  if (!issue || issue.pull_request) return null;
  const title = String(issue.title ?? '');
  const prefix = MAIL_PREFIXES.find((p) => title.startsWith(p));
  if (!prefix) return null;
  const body = String(issue.body ?? '');
  const field = (label) => {
    // Same-line whitespace only: an empty "Item:" must stay empty, not swallow the Message line.
    const match = body.match(new RegExp(`^${label}:[^\\S\\n]*(.*)$`, 'im'));
    return match ? match[1].trim() : '';
  };
  const fromTitle = title.slice(prefix.length).trim();
  const item = sanitize(field('Item') || (fromTitle.toLowerCase() === 'a note' ? '' : fromTitle), 60);
  const message = sanitize(field('Message'), 280);
  const name = sanitize(field('Name'), 28) || sanitize(issue.user?.login, 28) || 'a visitor';
  return { number: issue.number, name, item, message, hasLink: /https?:\/\//i.test(body) };
}

const pick = (list, seed) => list[Math.abs(seed) % list.length];

const TRAIT_REPLY_LINES = {
  bravery: ' New visitors are my favourite kind of expedition.',
  tidiness: ' It has been assigned a place, a shelf, and a small sense of order.',
  pride: ' I shall show it to the furniture. They are a tough crowd and they will love it.',
  sentimentality: ' It is already part of the house now. That is how gifts work here.',
  mischief: ' The squirrel has been notified and is pretending not to care.',
  sociability: ' Write again whenever you like. The mailbox and I are both excellent listeners.',
};

export function instinctReply({ name, item, kind, returning = false, seed = 0, personality = null }) {
  const thing = item ? `the ${item.replace(/^(a|an|the)\s+/i, '')}` : null;
  const byKind = {
    teddy: [`${name}! A bear! He has already judged my posture and found it wanting. We are keeping him.`, `A bear, ${name}. Finally, someone in this house with worse posture than mine. He stays.`],
    book: [`${name}, a book! I shall read it standing up so the words know I mean business.`, `A book from ${name}. The shelf has been warned. The shelf is thrilled.`],
    flower: [`${name}, flowers! I have informed the garden. The garden is pretending not to be jealous.`, `Flowers, ${name}. I will water them with the seriousness of a tiny mayor.`],
    treat: [`${name}, a treat! I shall eat it slowly, like a scholar. A scholar with crumbs.`, `A treat from ${name}. Morale is up 400%. The crumbs have formed a small parade.`],
    hat: [`${name}, a hat! My ears have filed a formal thank-you.`, `A hat, ${name}. I look distinguished. The mirror agreed twice.`],
    car: [`${name}, a car! Winnipeg traffic has been notified. All three cars are nervous.`, `A car from ${name}. I shall drive it in a circle and call it a commute.`],
    coins: [`${name}, coins! Into the jar they go. The jar has been practising its clink.`, `Coins from ${name}. My purse just stood up straighter.`],
    letter: [`${name}, a letter! I read it three times. The third time was just showing off.`, `A letter, ${name}. It is now the most important document in the house. The blueprints understand.`],
  };
  const generic = thing
    ? [`${name}! ${thing[0].toUpperCase()}${thing.slice(1)}! I have placed it where the light makes it look important. It earned it.`,
      `Well now, ${name}. ${thing[0].toUpperCase()}${thing.slice(1)} has arrived and immediately become the most interesting thing I own. The inventions are sulking.`,
      `${name}, thank you. I have examined ${thing} from four angles. It passed all four. Barely, but with style.`]
    : [`Read it twice, ${name}. Once for the words, once for the courage it took to send them to a creature my size.`,
      `${name}, your note arrived safely. I have read it aloud to the furniture. The furniture approves.`,
      `A note from ${name}! I shall keep it with the important papers. There are two important papers. Now three.`];
  let reply = pick(byKind[kind] ?? generic, seed);
  // his dominant trait colours about one reply in three, never all of them
  if (personality && Math.abs(seed) % 3 === 0) {
    const p = cleanPersonality(personality);
    const trait = dominantTrait(p);
    if (p.traits[trait] >= 55) reply += TRAIT_REPLY_LINES[trait];
  }
  const returningLine = returning ? ` And ${name} came back — the rug remembered first, but I remembered loudest.` : '';
  const journal = thing
    ? `${name} left me ${item.replace(/^(a|an|the)\s+/i, 'a ')}. I have inspected it thoroughly and assigned it a place of honour.${returningLine}`
    : `${name} wrote to me. A whole message, for a creature of my stature. I read it standing very straight.${returningLine}`;
  const note = thing ? pick([`From ${name}. Inspected four times. Passed.`, `A gift from ${name}. Morale improved instantly.`, `${name} brought this. It has seniority now.`], seed + 1) : '';
  return { reply, journal, note };
}

const DECLINES = [
  'A mysterious delivery arrived with no name and no gift, only the faint smell of advertising. I have declined it politely and fed it to the recycling.',
  'Something arrived in the mailbox wearing a trench coat of links. I do not accept trench coats. Declined, with respect.',
];

const MAIL_SYSTEM = `You are Noodle, a small porcelain creature living alone in a tiny Winnipeg world. You are hilarious: dry, literal, innocent, specific, a little dramatic, always kind and all-ages. Visitors leave you notes and small gifts. You reply to every visitor warmly and funnily, thank them by name, and notice something specific about what they brought or wrote. Never ask for personal information, never include links, never repeat a joke you have used before.`;

async function geminiReply({ key, fetchImpl, name, item, kind, message, returning, recentReplies, personality, coinLine = '' }) {
  const prompt = `${personalityLine(personality)}

A visitor named ${name}${returning ? ' (who has visited before — welcome them back warmly)' : ''} left you ${item ? `a gift: "${item}"` : 'a note'}${message ? ` with this message: "${message}"` : ''}.

${coinLine ? `The money went into your coin jar, not on a shelf: "${coinLine}" Mention the jar kindly. ` : ''}Recent replies you have already given (do not reuse their jokes): ${recentReplies.join(' | ') || 'none yet'}.

Reply with ONLY a JSON object:
{"reply": "your spoken reply to ${name}, 1-2 sentences, funny and warm, thanking them by name and noticing something specific about the ${item ? 'gift' : 'message'}",
 "journal": "one or two sentences for your diary about this visit, in your voice",
 "note": ${item ? '"one short funny line for the gift\'s display card"' : '""'}}`;
  const { reply } = await think({ key, system: MAIL_SYSTEM, prompt, fetchImpl });
  const clean = {
    reply: trimToFit(reply?.reply, 340),
    journal: trimToFit(reply?.journal, 420),
    note: trimToFit(reply?.note, 160),
  };
  if (!clean.reply || !clean.journal) throw new Error('mail reply came back empty');
  return clean;
}

async function postReply({ fetchImpl, token, number, reply, name }) {
  if (!token) return;
  const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' };
  await fetchImpl(`https://api.github.com/repos/digginyou/creature-world/issues/${number}/comments`, {
    method: 'POST', headers, body: JSON.stringify({ body: `Noodle replies:\n\n> ${reply}\n\n— delivered to ${name} with thanks. See it in his world: https://digginyou.github.io/creature-world/` }),
    signal: AbortSignal.timeout(15000),
  });
  await fetchImpl(`https://api.github.com/repos/digginyou/creature-world/issues/${number}`, {
    method: 'PATCH', headers, body: JSON.stringify({ state: 'closed', state_reason: 'completed' }),
    signal: AbortSignal.timeout(15000),
  });
}

export async function processMail(state, { fetchImpl = fetch, now = new Date(), env = {}, log = () => {} } = {}) {
  const headers = { Accept: 'application/vnd.github+json', 'User-Agent': 'creature-world-mailbox' };
  if (env.GITHUB_TOKEN) headers.Authorization = `Bearer ${env.GITHUB_TOKEN}`;
  const res = await fetchImpl(ISSUES_URL, { headers, signal: AbortSignal.timeout(15000) });
  if (!res.ok) throw new Error(`mailbox answered ${res.status}`);
  const issues = await res.json();
  if (!Array.isArray(issues)) return { state, delivered: [] };

  // money that reached the shelf before the Dec 24 rule goes into the
  // purse first, once, in this same write
  const migrated = migrateShelfCoins(state, now);
  const next = structuredClone(migrated.state);
  next.personality = cleanPersonality(state.personality);
  next.visitors ??= [];
  next.guestbook ??= [];
  next.gifts ??= [];
  next.processedMail ??= [];
  const done = new Set(next.processedMail);
  const fresh = issues.map(parseIssue).filter((m) => m && !done.has(m.number)).slice(0, MAX_PER_WAKE);
  const delivered = [];
  const time = localTime(now);
  const stamp = now.toISOString();

  for (const mail of fresh) {
    next.processedMail.push(mail.number);
    const declined = mail.hasLink || (!mail.item && !mail.message);
    let entry;
    if (declined) {
      entry = { name: mail.name, message: mail.message, item: null, reply: pick(DECLINES, mail.number), at: stamp, issue: mail.number, declined: true };
    } else {
      const key = mail.name.toLowerCase();
      let visitor = next.visitors.find((v) => v.name.toLowerCase() === key);
      const returning = Boolean(visitor);
      if (!visitor) {
        visitor = { name: mail.name, firstAt: stamp, lastAt: stamp, visits: 0, items: [] };
        next.visitors.push(visitor);
      }
      visitor.visits += 1;
      visitor.lastAt = stamp;
      const money = parseMoneyGift(mail.item, mail.message);
      const coin = money ? creditCoinGift(next, money.offered, now) : null;
      const coinLine = coin ? coinGiftLine(coin) : '';
      const kind = money?.fromItem ? 'coins' : (mail.item ? giftKind(mail.item) : null);
      let words;
      try {
        words = await geminiReply({
          key: env.GEMINI_API_KEY, fetchImpl, name: mail.name, item: mail.item, kind,
          message: mail.message, returning, recentReplies: next.guestbook.slice(-4).map((g) => g.reply),
          personality: next.personality, coinLine,
        });
      } catch {
        words = instinctReply({ name: mail.name, item: mail.item, kind, returning, seed: mail.number, personality: next.personality });
      }
      if (coin) {
        if (coin.excess > 0 ? !/fountain/i.test(words.reply) : !/jar|fountain/i.test(words.reply)) words.reply = trimToFit(`${words.reply} ${coinLine}`, 420);
        words.journal = trimToFit(`${words.journal} ${coinLine}`, 520);
        if (coin.credited > 0) {
          next.ledger = [...(next.ledger ?? []), {
            kind: 'gift', name: mail.item || 'coins in a letter', coins: coin.credited, shop: null, at: stamp,
          }].slice(-60);
        }
      }
      if (mail.item) {
        visitor.items.push(mail.item);
        if (!money?.fromItem) next.gifts.push({
          id: `gift-${mail.number}`, name: mail.item, kind, color: giftColor(mail.item, mail.name),
          from: mail.name, at: stamp, note: words.note || `From ${mail.name}.`,
        });
      }
      entry = { name: mail.name, message: mail.message, item: mail.item || null, reply: words.reply, at: stamp, issue: mail.number, ...(coin ? { coinsCredited: coin.credited, coinsExcess: coin.excess } : {}) };
      next.journal.push({
        at: stamp, clock: `${time.date} ${time.clock}`, location: next.now.location, activity: 'Reading his mail',
        thought: words.journal, text: words.journal, source: 'mail', weather: next.weather?.summary ?? 'unknown',
      });
      // a visitor changes him a little: sociability and sentimentality
      // drift up, and the gift itself becomes a learned like
      const evolved = evolvePersonality(next.personality, {
        mail: true, gift: Boolean(mail.item), returningVisitor: returning,
        giftThing: mail.item || null, tick: next.ticks ?? 0, now,
      });
      next.personality = evolved.personality;
      if (evolved.realization) {
        next.journal.push({
          at: stamp, clock: `${time.date} ${time.clock}`, location: next.now.location,
          thought: evolved.realization, text: evolved.realization, source: 'realization',
          weather: next.weather?.summary ?? 'unknown',
        });
      }
    }
    next.guestbook.push(entry);
    delivered.push(entry);
    log(`${time.clock} mail: ${entry.name}${entry.item ? ` brought ${entry.item}` : ' wrote a note'}${entry.declined ? ' (declined)' : ''}.`);
    try { await postReply({ fetchImpl, token: env.GITHUB_TOKEN, number: mail.number, reply: entry.reply, name: mail.name }); } catch { /* the site guest book carries the reply either way */ }
  }

  next.guestbook = next.guestbook.slice(-60);
  next.gifts = next.gifts.slice(-24);
  next.visitors = next.visitors.slice(-40);
  next.processedMail = next.processedMail.slice(-200);
  next.journal = next.journal.slice(-400);
  return { state: next, delivered };
}
