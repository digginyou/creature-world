// Short bubbles (Dec 25): thought bubbles are a glance, not a
// paragraph — at most 12 words / two short lines. Full expressive
// thoughts live in the diary/journal. Truncation is at clause or
// word boundaries only, never mid-word.
export const THOUGHT_MAX_WORDS = 12;
export const SAY_MAX_WORDS = 14;
export const wordCount = (t) => String(t ?? '').trim().split(/\s+/).filter(Boolean).length;
export function shortBubble(text, maxWords = THOUGHT_MAX_WORDS) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return '';
  if (wordCount(clean) <= maxWords) return clean;
  // prefer a whole first clause/sentence that fits
  const clauses = clean.split(/(?<=[.!?;:])\s+|,\s+/).map((c) => c.trim()).filter(Boolean);
  let out = '';
  for (const clause of clauses) {
    const next = out ? `${out} ${clause}` : clause;
    if (wordCount(next) > maxWords) break;
    out = next;
    if (/[.!?]$/.test(clause)) break;
  }
  if (out && wordCount(out) >= 3) return /[.!?…]$/.test(out) ? out : `${out}…`;
  return `${clean.split(/\s+/).slice(0, maxWords).join(' ')}…`;
}
