// Gift art cards (Jan 2027).
// After a visitor leaves a gift and Noodle reacts, we generate a trading-card
// style illustration of Noodle with the gift, plus his reaction as a handwritten note.
// Cards are personal to the visitor who left the gift (purchase options later),
// but a public gallery of examples is shown on the shop page.
//
// Image generation requires an XAI_API_KEY secret (Grok Imagine).
// Until the key is present, cards are queued with a safe prompt and status "pending".

import { isBlockedText, cleanUntrusted } from './safety.mjs';
import { giftKindLabel } from '../site/js/giftKinds.js';

export const CARD_STYLE = 'soft watercolor illustration, gentle paper texture, warm lighting, hand-drawn feel, trading card composition';

// Extra image-prompt negatives on top of the existing text safety filter.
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

// Queue a card for generation. Returns the card record (or null if unsafe).
export function queueGiftCard(state, { gift, reaction, visitorName, issue }) {
  if (!gift || !isSafeForImage(`${gift.name} ${reaction ?? ''}`)) return null;

  const id = `card-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const card = {
    id,
    giftName: cleanUntrusted(gift.name, 80),
    kind: gift.kind ?? null,
    color: gift.color ?? null,
    reaction: cleanUntrusted(reaction ?? '', 200),
    visitorName: cleanUntrusted(visitorName ?? 'a visitor', 28),
    issue: issue ?? null,
    prompt: buildCardPrompt(gift, reaction),
    status: 'pending', // pending | ready | failed
    image: null, // path or URL once generated
    createdAt: new Date().toISOString(),
    public: true, // shown in the gallery (examples only)
  };

  state.giftCards ??= [];
  state.giftCards.push(card);
  // keep the list bounded
  if (state.giftCards.length > 120) state.giftCards = state.giftCards.slice(-120);
  return card;
}

// Call this from processMail after a gift is accepted and a reply exists.
// It only queues; actual image generation happens in a later step that has the API key.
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
    issue: mail.number,
  });
}
