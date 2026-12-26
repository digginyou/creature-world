// What he does with the wider world once he has decided where to be: use the café computer,
// write a letter. Kept apart from applyDecision because a lookup is a network call.
import { webLeft, searchWeb, recordLookup, cleanQuestion } from './web.mjs';
import { queueLetter } from './outbox.mjs';
import { localTime } from './weather.mjs';

const entry = (next, now, activity, text) => {
  const t = localTime(now);
  next.journal = [...(next.journal ?? []), {
    at: now.toISOString(), clock: `${t.date} ${t.clock}`, location: next.now?.location ?? 'town',
    activity, thought: text, text, source: 'web', weather: next.weather?.summary ?? 'unknown',
  }].slice(-400);
};

export async function applyAgency({ state, decision, now = new Date(), key, fetchImpl = fetch, log = () => {} }) {
  let next = state;
  const here = next.now?.location;
  const asleep = /sleep/i.test(next.now?.activity ?? '');
  if (!decision || typeof decision !== 'object' || here !== 'town' || asleep) return next;

  // the café computer
  const ask = cleanQuestion(decision.web?.ask);
  if (ask.length >= 6 && webLeft(next, now) > 0) {
    const result = await searchWeb(ask, { key, fetchImpl });
    next = recordLookup(next, ask, result, now);
    next.now = { ...next.now, activity: 'using the café computer' };
    entry(next, now, 'Using the café computer', result
      ? `At Mabel’s computer booth I asked: "${ask}". It answered, via ${result.via}: ${result.answer.slice(0, 160)}${result.answer.length > 160 ? '…' : ''}`
      : `At Mabel’s computer booth I asked: "${ask}". The Wi-Fi shrugged and gave me nothing. I have written the question down for later.`);
    log(`Café computer: "${ask}" -> ${result ? result.via : 'nothing'}.`);
  }

  // a letter, waiting for his maker's approval
  if (decision.letter) {
    const queued = queueLetter(next, decision.letter, now);
    if (queued.queued) {
      next = queued.state;
      next.now = { ...next.now, activity: 'writing a letter at the post office' };
      entry(next, now, 'Writing a letter', `I wrote a letter called "${queued.queued.subject}" at the post office. It waits for my maker to say yes before it goes anywhere. Manners, even for paper.`);
      log(`Letter queued: "${queued.queued.subject}" to ${queued.queued.to}.`);
    }
  }
  return next;
}
