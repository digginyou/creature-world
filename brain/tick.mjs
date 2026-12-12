// Run once every 30 minutes by GitHub Actions: `node brain/tick.mjs`
import { readFile, writeFile, rename } from 'node:fs/promises';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { fetchWeather, localTime } from './weather.mjs';
import { lookUp } from './library.mjs';
import { think, redact } from './gemini.mjs';
import { instinct } from './instinct.mjs';
import { newWorld } from './state.mjs';
import { SYSTEM, buildPrompt, buildReflection, applyReflection, needsReflection, applyDecision, allowedLocations, maxStay, currentStay, shapeDay, echo } from './mind.mjs';

export const STATE_FILE = fileURLToPath(new URL('../site/state/world.json', import.meta.url));

export async function loadState(file) {
  try {
    return { ...newWorld(), ...JSON.parse(await readFile(file, 'utf8')) };
  } catch (error) {
    if (error.code === 'ENOENT') return newWorld();
    throw error; // never overwrite a life we failed to read
  }
}

export async function tick({ file = STATE_FILE, env = process.env, fetchImpl = fetch, now = new Date(), log = console.log } = {}) {
  const state = await loadState(file);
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

  const base = allowedLocations(weather, time, state.energy);
  const { reason } = base;
  const canGoOut = base.allowed.some((l) => l === 'garden' || l === 'park');
  const shaped = shapeDay({ base, state, weather, time });
  let { allowed } = shaped;
  const asleep = reason === 'bedtime' || reason === 'exhausted';
  // restlessness: after two half hours in a row in one place he must go somewhere else
  const stay = currentStay(state.journal);
  const stuck = !asleep && stay.place && stay.halfHours >= maxStay(stay.place, canGoOut) && allowed.length > 1 ? stay.place : null;
  if (stuck) allowed = allowed.filter((l) => l !== stuck);
  const book = !asleep && allowed.includes('library') ? await lookUp(state.nextCuriosity, fetchImpl) : null;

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
  decision ??= instinct({ state, allowed, reason, weather });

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

  const next = applyDecision({ state: remembered, decision, weather, time, allowed, reason, book, source, now });
  if (!asleep) next.mindProblem = problem;
  await writeFile(`${file}.tmp`, `${JSON.stringify(next, null, 1)}\n`);
  await rename(`${file}.tmp`, file);
  log(`${time.clock} ${next.now.location}: ${next.now.thought}`);
  return next;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await tick();
}
