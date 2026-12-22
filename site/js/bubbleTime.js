// How long Noodle's speech and thought bubbles stay up. On mobile
// they were fine; on web they vanished before they could be read
// (the user's Dec 21 report). So: reading time scales with the
// length of the line, and a fine pointer (mouse/trackpad, the web
// case) gets a 1.6x linger over a coarse pointer (touch), which
// keeps exactly the old feel. Pure maths for the tests.

export function bubbleSeconds(text, requested = 6, { coarse = false, kind = 'say' } = {}) {
  const chars = String(text ?? '').trim().length;
  // ~14 chars a second is a comfortable read for a bubble you also
  // have to find on screen; thoughts are quieter, so a touch slower
  const reading = 2.6 + chars / (kind === 'think' ? 12 : 14);
  const base = Math.max(requested, Math.min(reading, 16));
  return coarse ? base : base * 1.6;
}
