// Gift art cards (Jan 2027).
// After a visitor leaves a gift and Noodle reacts, we generate a trading-card
// style illustration of Noodle with the gift, plus his reaction as a handwritten note.
// The exact card art is shown publicly on the shop gallery.
// Only the visitor who left the gift can purchase it (download or print-ship).
// All cards stay on display whether or not they are bought.
//
// Image generation requires an XAI_API_KEY secret (Grok Imagine).
// Until the key is present, cards are queued with a safe prompt and status "pending".

import { isBlockedText, cleanUntrusted } from './safety.mjs';
import { giftKindLabel } from '../site/js/giftKinds.js';

export const CARD_STYLE = 'soft watercolor illustration, gentle paper texture, warm lighting, hand-drawn feel, trading card composition';

const IMAGE_NEGATIVES = [
  'explicit', 'nude', 'naked', 'sexual', 'porn', 'genital', 'penis', 'vagina',
  'boobs', 'tits', 'dick', 'cock', 'pussy', 'ass', 'arse', 'nipple', 'erotic',
  'fetish', 'dildo', 'condom', 'semen', 'cum', 'masturbat',
];

export function isSafeForImage(text) {
  const t = String(text ?? '').toLowerCase();
  if (isBlockedText(t)) return false;
  return !IMAGE_NEGATIVES.some((w) => t.includes(w));
}

export function buildCardPrompt(gift, reaction) {
  const name = cleanUntrusted(gift?.name ?? 'a gift', 80);
  const kind = giftKindLabel(gift);
  const note = cleanUntrusted(reaction ?? '', 160);
  const safeName = isSafeForImage(name) ? name : kind;
  const safeNote = isSafeForImage(note) ? note : 'Noodle looks pleased.';

  return `A small porcelain creature named Noodle with a round white head, large brown eyes, stitched ears, and a dark vest, holding or standing beside ${safeName}. Soft watercolor illustration, gentle paper texture, warm lighting, hand-drawn feel. Trading-card composition, portrait orientation. At the bottom, a small handwritten-style note that reads: "${safeNote}". No text elsewhere. No explicit content, no nudity, no violence.`;
}

const THANK_YOU_LINES = [
  'Taken home by the visitor who left it. The shelf is quieter, but proud.',
  'Purchased. Noodle has already written a small thank-you on the back of the idea.',
  'It found its person. The other cards are pretending not to be jealous.',
  'Bought. The squirrel has been informed and is composing a formal congratulations.',
  'Claimed by its original visitor. The gallery keeps the picture so everyone can still see it.',
];

export function queueGiftCard(state, { gift, reaction, visitorName, visitorId, issue }) {
  if (!gift || !isSafeForImage(`${gift.name} ${reaction ?? ''}`)) return null;

  const id = `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const card = {
    id,
    giftName: cleanUntrusted(gift.name, 80),
    kind: gift.kind ?? null,
    color: gift.color ?? null,
    reaction: cleanUntrusted(reaction ?? '', 200),
    visitorName: cleanUntrusted(visitorName ?? 'a visitor', 28),
    visitorId: visitorId || null,
    issue: issue ?? null,
    prompt: buildCardPrompt(gift, reaction),
    status: 'pending', // pending | ready | failed
    image: null,
    createdAt: new Date().toISOString(),
    public: true,
    purchased: false,
    thankYou: null,
  };

  state.giftCards ??= [];
  state.giftCards.push(card);
  if (state.giftCards.length > 120) state.giftCards = state.giftCards.slice(-120);
  return card;
}

export function onGiftAccepted(state, mail, reply) {
  if (!mail?.item) return null;
  const gift = {
    name: mail.item,
    kind: mail.kind ?? null,
  };
  return queueGiftCard(state, {
    gift,
    reaction: reply?.note || reply?.reply || '',
    visitorName: mail.name,
    visitorId: mail.visitorId || null,
    issue: mail.number,
  });
}

// Mark a card purchased (only the original visitor should be allowed to trigger this).
// Sets a Noodle-style thank-you line that the public gallery can show.
export function markCardPurchased(state, cardId) {
  const card = (state.giftCards ?? []).find((c) => c.id === cardId);
  if (!card || card.purchased) return card;
  card.purchased = true;
  card.purchasedAt = new Date().toISOString();
  const seed = cardId.split('').reduce((n, c) => n + c.charCodeAt(0), 0);
  card.thankYou = THANK_YOU_LINES[seed % THANK_YOU_LINES.length];
  return card;
}
