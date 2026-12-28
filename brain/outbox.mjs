// His letters. He writes at the post office; nothing leaves until his maker (the repo owner)
// says yes. Approval is a comment "approve" on the GitHub issue the letter arrives as; only a
// comment by the repo's OWNER counts, so no visitor can approve (or forge) a letter.
// An approved letter is pinned on the town noticeboard (public) and, if it is addressed to the
// maker, has already reached them as the issue itself. Real email is a later, separate step.
import { scrub, defang } from './untrusted.mjs';

const REPO = 'digginyou/creature-world';
const API = `https://api.github.com/repos/${REPO}`;
export const MAX_PENDING = 3;
export const LETTERS_PER_DAY = 1;
export const SENT_KEPT = 30;
export const RECIPIENTS = ['noticeboard', 'maker', 'mabel', 'petra', 'walter'];

const day = (now) => now.toLocaleDateString('en-CA', { timeZone: 'America/Winnipeg' });

export function ensureLetters(state) {
  const l = state.letters && typeof state.letters === 'object' ? state.letters : {};
  return { pending: l.pending ?? [], sent: l.sent ?? [], rejected: l.rejected ?? 0, nextId: l.nextId ?? 1, lastDay: l.lastDay ?? null, todayCount: l.todayCount ?? 0 };
}

export function cleanLetter(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const to = RECIPIENTS.includes(String(raw.to).toLowerCase()) ? String(raw.to).toLowerCase() : 'noticeboard';
  const subject = scrub(raw.subject, 70);
  const body = scrub(raw.body, 480);
  if (subject.length < 3 || body.length < 20) return null;
  return { to, subject, body };
}

export function lettersLeft(state, now) {
  const l = ensureLetters(state);
  const today = l.lastDay === day(now) ? l.todayCount : 0;
  return { today: Math.max(0, LETTERS_PER_DAY - today), room: Math.max(0, MAX_PENDING - l.pending.length) };
}

export function queueLetter(state, raw, now) {
  const letter = cleanLetter(raw);
  const left = lettersLeft(state, now);
  if (!letter || left.today < 1 || left.room < 1) return { state, queued: null };
  const next = structuredClone(state);
  const l = ensureLetters(next);
  const entry = { id: l.nextId, ...letter, writtenAt: now.toISOString(), issue: null };
  l.nextId += 1;
  l.pending.push(entry);
  const todayBefore = l.lastDay === day(now) ? l.todayCount : 0;
  l.lastDay = day(now);
  l.todayCount = todayBefore + 1;
  next.letters = l;
  return { state: next, queued: entry };
}

const headers = (token) => ({ 'Content-Type': 'application/json', Accept: 'application/vnd.github+json', 'User-Agent': 'creature-world-outbox', Authorization: `Bearer ${token}` });
const WHO = { noticeboard: 'the town noticeboard', maker: 'you (his maker)', mabel: 'Mabel at the café', petra: 'Petra at the bakery', walter: 'Walter at the hardware shop' };

export const approves = (comment) => comment?.author_association === 'OWNER' && /^\s*(approve|approved|send|yes|ok|okay)\b/i.test(String(comment.body ?? ''));

// Each wake: open an issue for any letter that has none, then see which have been answered.
export async function syncOutbox(state, { fetchImpl = fetch, env = {}, now = new Date(), log = () => {} } = {}) {
  const token = env.GITHUB_TOKEN;
  const l0 = ensureLetters(state);
  if (!token || !l0.pending.length) return { state, changed: false };
  const next = structuredClone(state);
  const l = ensureLetters(next);
  let changed = false;
  for (const letter of [...l.pending]) {
    try {
      if (!letter.issue) {
        const res = await fetchImpl(`${API}/issues`, {
          method: 'POST', headers: headers(token), signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            title: `Letter from Noodle awaiting your OK: ${defang(letter.subject)}`,
            body: `Noodle wrote a letter to **${WHO[letter.to]}**.\n\n> **${defang(letter.subject)}**\n>\n> ${defang(letter.body)}\n\n---\nTo let it go, comment **approve** on this issue. To bin it, just close the issue. Nothing leaves his world until you do. (Only the repo owner's comment counts.)`,
          }),
        });
        if (!res.ok) continue;
        letter.issue = (await res.json()).number;
        changed = true;
        log(`Letter ${letter.id} filed for approval as issue #${letter.issue}.`);
        continue;
      }
      const issueRes = await fetchImpl(`${API}/issues/${letter.issue}`, { headers: headers(token), signal: AbortSignal.timeout(15000) });
      if (!issueRes.ok) continue;
      const issue = await issueRes.json();
      const comRes = await fetchImpl(`${API}/issues/${letter.issue}/comments?per_page=50`, { headers: headers(token), signal: AbortSignal.timeout(15000) });
      const comments = comRes.ok ? await comRes.json() : [];
      const ok = Array.isArray(comments) && comments.some(approves);
      if (ok) {
        l.pending = l.pending.filter((p) => p.id !== letter.id);
        l.sent.push({ id: letter.id, to: letter.to, subject: letter.subject, body: letter.body, sentAt: now.toISOString() });
        l.sent = l.sent.slice(-SENT_KEPT);
        changed = true;
        await fetchImpl(`${API}/issues/${letter.issue}/comments`, { method: 'POST', headers: headers(token), body: JSON.stringify({ body: 'Approved. The letter is pinned on the town noticeboard.' }), signal: AbortSignal.timeout(15000) }).catch(() => {});
        await fetchImpl(`${API}/issues/${letter.issue}`, { method: 'PATCH', headers: headers(token), body: JSON.stringify({ state: 'closed', state_reason: 'completed' }), signal: AbortSignal.timeout(15000) }).catch(() => {});
        log(`Letter ${letter.id} approved and sent.`);
      } else if (issue.state === 'closed') {
        l.pending = l.pending.filter((p) => p.id !== letter.id);
        l.rejected += 1;
        changed = true;
        log(`Letter ${letter.id} was binned.`);
      }
    } catch { /* try again next wake */ }
  }
  next.letters = l;
  return { state: changed ? next : state, changed };
}

export function letterLines(state, allowed, now) {
  const l = ensureLetters(state);
  const left = lettersLeft(state, now);
  const lines = [];
  if (allowed.includes('town')) {
    lines.push(left.today > 0 && left.room > 0
      ? `Winterpeg’s post office takes letters. You may write one a day: set your activity to writing a letter at the post office and add "letter": {"to": one of ${JSON.stringify(RECIPIENTS)}, "subject": up to 70 characters, "body": 20-480 characters}. Your maker reads each letter and must approve it before it is sent; "noticeboard" pins it for the whole town to read.`
      : 'You have already written your letter for today (or three are waiting for approval).');
  }
  if (l.pending.length) lines.push(`Letters waiting for your maker’s approval: ${l.pending.map((p) => `"${p.subject}"`).join(', ')}.`);
  if (l.sent.length) lines.push(`Letters you have sent: ${l.sent.slice(-3).map((p) => `"${p.subject}" to ${p.to}`).join(', ')}.`);
  return lines.join('\n');
}
