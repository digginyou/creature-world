// Run every few minutes by GitHub Actions: `node brain/tick.mjs`.
// He wakes often, but only chooses a new activity once his current stretch is over,
// so a five minute wake does not turn into a five minute attention span.
import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { fetchWeather, localTime, snowpackAfter } from './weather.mjs';
import { processMail } from './mail.mjs';
import { applyAgency } from './agency.mjs';
import { syncOutbox } from './outbox.mjs';
import { draftPost, syncSocial } from './social.mjs';
import { applyCamera } from './camera.mjs';
import { migrateShelfCoins } from './coinGifts.mjs';
import { lookUp } from './library.mjs';
import { think, redact } from './gemini.mjs';
import { instinct } from './instinct.mjs';
import { newWorld, wipeOddInventions, renameCreature, ensureNeeds, ensurePersonality } from './state.mjs';
import { nextNeeds } from '../site/js/rules.js';
import { SYSTEM, buildPrompt, buildReflection, applyReflection, needsReflection, applyDecision, allowedLocations, maxStay, currentStay, shapeDay, echo } from './mind.mjs';
import { ensurePhase3 } from '../site/js/phase3Data.js';

export const STATE_FILE = fileURLToPath(new URL('../site/state/world.json', import.meta.url));

export async function loadState(file) {
  try {
    return { ...newWorld(), ...JSON.parse(await readFile(file, 'utf8')) };
  } catch (error) {
    if (error.code === 'ENOENT') return newWorld();
    throw error; // never overwrite a life we failed to read
  }
}

// How long one decision lasts. Wakes inside that window are quiet: no new journal
// entry, no AI call, just the weather outside moving. 0 disables the gate entirely.
export const decideEveryMinutes = (env = {}) => {
  const minutes = Number(env.DECIDE_EVERY_MINUTES ?? 60);
  return Number.isFinite(minutes) && minutes > 0 ? minutes : 0;
};

// When he last chose what to do. A state saved before this field existed falls back
// to his last journal entry, and a world that has never lived at all returns null.
export function lastDecisionAt(state) {
  const stamp = state.lastDecisionAt ?? state.journal?.at(-1)?.at ?? null;
  const at = stamp ? new Date(stamp) : null;
  return at && !Number.isNaN(at.getTime()) ? at : null;
}

// Would a visitor notice? Only the words in the sidebar and the sky over the world.
export function weatherChanged(was, is) {
  if (!was || !is) return Boolean(was) !== Boolean(is);
  return was.summary !== is.summary || was.sky !== is.sky
    || (was.alerts ?? []).join() !== (is.alerts ?? []).join()
    || Math.round((was.snowDepth ?? 0) * 50) !== Math.round((is.snowDepth ?? 0) * 50);
}

async function save(file, state) {
  await writeFile(`${file}.tmp`, `${JSON.stringify(state, null, 1)}\n`);
  await rename(`${file}.tmp`, file);
}

export async function tick({ file = STATE_FILE, env = process.env, fetchImpl = fetch, now = new Date(), log = console.log } = {}) {
  let state = await loadState(file);
  // one-time wipe of the odd-invention era, inside the wake so it can never
  // race a scheduled state write; saved at once, updatedAt untouched so the
  // gap gate below still sees the last lived moment
  const wipe = wipeOddInventions(state, now);
  if (wipe.changed) {
    state = wipe.state;
    await save(file, state);
    log(`Odd inventions wiped: ${wipe.report.inventions} inventions, ${wipe.report.journalRemoved} journal entries, ${wipe.report.milestonesRemoved} milestones, ${wipe.report.findsReset} treasures back on the shelf.`);
  }
  const needsReady = ensureNeeds(state);
  if (needsReady.changed) {
    state = needsReady.state;
    await save(file, state);
    log('His needs woke up: hunger, happiness and curiosity are being kept now.');
  }
  const personalityReady = ensurePersonality(state, now);
  if (personalityReady.changed) {
    state = personalityReady.state;
    await save(file, state);
    log('His personality woke up: traits, likes, quirks and a sense of himself are being kept now.');
  }
  // Phase 3 migration: old worlds gain season/arc/year-goal seeded
  // for today's Winnipeg date, inside the wake like personality
  const phase3Ready = ensurePhase3(state, { now, time: localTime(now) });
  if (phase3Ready.changed) {
    state = phase3Ready.state;
    await save(file, state);
    log('Seasons, a story arc and a year goal woke up in his world.');
  }
  // Dec 24 rule: gifted money belongs in his purse, capped. Coins that
  // reached the shelf before the rule convert once, inside the wake.
  const shelfCoins = migrateShelfCoins(state, now);
  if (shelfCoins.changed) {
    state = shelfCoins.state;
    if (shelfCoins.credited > 0) {
      const t = localTime(now);
      state.journal = [...(state.journal ?? []), {
        at: now.toISOString(), clock: `${t.date} ${t.clock}`, location: state.now?.location ?? 'home',
        activity: 'Counting his coins',
        thought: `The ${shelfCoins.removed.join(', ')} came down off the shelf and went into my jar where money belongs. ${shelfCoins.credited} coins. The shelf is pretending not to miss them.`,
        text: `The ${shelfCoins.removed.join(', ')} came down off the shelf and went into my jar where money belongs. ${shelfCoins.credited} coins. The shelf is pretending not to miss them.`,
        source: 'mail', weather: state.weather?.summary ?? 'unknown',
      }].slice(-400);
    }
    await save(file, state);
    log(`Shelf coins converted: ${shelfCoins.credited} coins into his purse (${shelfCoins.removed.join(', ') || 'none on the shelf'}).`);
  }
  const renamed = renameCreature(state);
  if (renamed.changed) {
    state = renamed.state;
    await save(file, state);
    log('He answers to Noodle now.');
  }
  // the backup cron may overlap the self-started chain; never live twice in one half hour
  const gap = Number(env.MIN_GAP_MINUTES) || 0;
  if (gap && state.updatedAt && now - new Date(state.updatedAt) < gap * 60000) {
    log(`He already lived within the last ${gap} minutes; skipping.`);
    return state;
  }
  const time = localTime(now);

  let weather;
  try {
    weather = await fetchWeather(fetchImpl);
  } catch (error) {
    log(`::warning::Weather unavailable (${error.message}); using the last report.`);
    const age = state.weather?.fetchedAt ? now - new Date(state.weather.fetchedAt) : Infinity;
    // An old storm report should not keep him indoors forever.
    weather = state.weather && age < 3 * 3600e3 ? { ...state.weather, stale: true } : null;
  }

  // his mailbox is checked every wake-up, so a visitor's gift lands within minutes
  let mailDelivered = false;
  try {
    const mail = await processMail(state, { fetchImpl, now, env, log });
    if (mail.delivered.length) {
      state = mail.state;
      mailDelivered = true;
      // a visitor's gift or note lifts him right away, mid-stretch or not
      state = { ...state, needs: nextNeeds(state.needs, { gift: true }) };
    }
  } catch (error) {
    log(`::warning::Mailbox unavailable (${error.message}); trying again next wake-up.`);
  }

  const base = allowedLocations(weather, time, state.energy);
  const { reason } = base;

  // He picks a new activity only when the last one has run its course. A closed door,
  // bedtime or a storm overrules that: those need him to move right now.
  const gate = decideEveryMinutes(env);
  const lastChose = lastDecisionAt(state);
  const displaced = !base.allowed.includes(state.now.location);
  const waiting = gate > 0 && lastChose && !displaced
    && now.getTime() - lastChose.getTime() < gate * 60000;
  if (waiting) {
    const minutes = Math.round((now.getTime() - lastChose.getTime()) / 60000);
    // the only things that move while he is absorbed are the weather outside and the snow under it
    if (weather && !weather.stale) {
      const since = state.weather?.fetchedAt ? (now - new Date(state.weather.fetchedAt)) / 3600e3 : 0;
      const pack = snowpackAfter(state.snowpack ?? weather.seedSnowpack ?? weather.snowDepth ?? 0, weather, since);
      const effective = { ...weather, snowDepth: Math.max(weather.snowDepth ?? 0, pack) };
      if (weatherChanged(state.weather, effective)) {
        const drifted = { ...state, weather: effective, snowpack: pack };
        await save(file, drifted);
        log(`${time.clock} ${drifted.now.location}: still ${drifted.now.activity}; outside it turned ${effective.summary}.`);
        return drifted;
      }
    }
    if (mailDelivered) {
      // a gift or a note arrived mid-stretch: put it in his world right away
      await save(file, state);
      return state;
    }
    log(`${time.clock} ${state.now.location}: still ${state.now.activity}; ${minutes} of ${gate} minutes into this stretch, so nothing changes.`);
    return state;
  }
  const canGoOut = base.allowed.some((l) => l === 'garden' || l === 'park');
  const shaped = shapeDay({ base, state, weather, time });
  let { allowed } = shaped;
  const asleep = reason === 'bedtime' || reason === 'exhausted';
  // restlessness: after two half hours in a row in one place he must go somewhere else
  const stay = currentStay(state.journal);
  const stuck = !asleep && stay.place && stay.halfHours >= maxStay(stay.place, canGoOut) && allowed.length > 1 ? stay.place : null;
  if (stuck) allowed = allowed.filter((l) => l !== stuck);
  const book = !asleep && allowed.includes('library')
    ? await lookUp(state.books?.find((b) => b.bought && !b.read)?.topic ?? state.nextCuriosity, fetchImpl)
    : null;

  let decision;
  let source = 'instinct';
  let problem = null;
  if (!asleep) { // no API call needed to snore
    try {
      const ask = (echoNote = '') => think({
        key: env.GEMINI_API_KEY?.trim(), model: env.GEMINI_MODEL?.trim(), system: SYSTEM,
        prompt: buildPrompt({ state, weather, time, allowed, reason, book, stuck, stay, dayNote: shaped.note, echoNote }), fetchImpl,
      });
      let result = await ask();
      if (echo(result.reply?.thought, state.journal) >= 0.4) {
        log('Entry echoed his recent journal; asking once more for something fresh');
        const again = await ask(`Your draft entry was too close to what you already wrote: "${String(result.reply?.thought).slice(0, 160)}". Write a completely different entry about a different subject.`).catch(() => null);
        if (again && echo(again.reply?.thought, state.journal) < echo(result.reply?.thought, state.journal)) result = again;
      }
      decision = result.reply;
      source = 'gemini';
      log(`Mind: ${result.model}`);
    } catch (error) {
      problem = redact(error.message, env.GEMINI_API_KEY?.trim());
      log(`::warning::Gemini unavailable, running on instinct: ${problem}`);
    }
  }
  decision ??= instinct({ state, allowed, reason, weather, time });

  // once a night, before sleeping: he reflects on the day and rewrites who he is
  let remembered = state;
  if (reason === 'bedtime' && needsReflection(state, now) && env.GEMINI_API_KEY?.trim()) {
    try {
      const result = await think({ key: env.GEMINI_API_KEY.trim(), model: env.GEMINI_MODEL?.trim(), system: SYSTEM, prompt: buildReflection({ state, time }), fetchImpl });
      remembered = applyReflection(state, result.reply, now);
      log('He reflected on the day.');
    } catch (error) {
      log(`::warning::No reflection tonight: ${redact(error.message, env.GEMINI_API_KEY?.trim())}`);
    }
  }

  let next = applyDecision({ state: remembered, decision, weather, time, allowed, reason, book, source, now });
  if (!asleep) next.mindProblem = problem;
  // the café computer and the post office (only ever from his own choice, never from outside text)
  if (!asleep && source === 'gemini') {
    try { next = await applyAgency({ state: next, decision, now, key: env.GEMINI_API_KEY?.trim(), fetchImpl, log }); } catch (error) { log(`::warning::Town errand failed: ${redact(error.message, env.GEMINI_API_KEY?.trim())}`); }
  }
  if (!asleep && source === 'gemini') next = applyCamera({ state: next, decision, now, log });
  try { next = (await syncOutbox(next, { fetchImpl, env, now, log })).state; } catch { /* next wake */ }
  // his social page: one draft a day, approval first, then it posts on its own
  try {
    const socialDir = join(dirname(file), '..', 'social');
    next = await draftPost(next, { key: env.GEMINI_API_KEY?.trim(), fetchImpl, env, now, dir: socialDir, log });
    next = (await syncSocial(next, { fetchImpl, env, now, dir: socialDir, log })).state;
  } catch { /* next wake */ }
  await save(file, next);
  log(`${time.clock} ${next.now.location}: ${next.now.thought}`);
  return next;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await tick();
}
