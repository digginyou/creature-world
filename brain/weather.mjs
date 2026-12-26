// Winnipeg's real weather, from Open-Meteo (free, no key).
import { seasonForDate } from '../site/js/phase3Data.js';
export const WINNIPEG = { lat: 49.8951, lon: -97.1384, tz: 'America/Winnipeg' };

const FORECAST = `https://api.open-meteo.com/v1/forecast?latitude=${WINNIPEG.lat}&longitude=${WINNIPEG.lon}` +
  '&current=temperature_2m,apparent_temperature,precipitation,snowfall,weather_code,cloud_cover,' +
  'wind_speed_10m,wind_gusts_10m,visibility,is_day,snow_depth' +
  '&hourly=snowfall,temperature_2m&past_days=7&timezone=America%2FWinnipeg';
const AIR = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${WINNIPEG.lat}&longitude=${WINNIPEG.lon}&current=us_aqi`;

export function localTime(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: WINNIPEG.tz, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', weekday: 'long',
  }).formatToParts(date).map((p) => [p.type, p.value]));
  const month = Number(parts.month);
  // Phase 3: the one season state (phase3Data) decides, everywhere
  const season = seasonForDate({ year: Number(parts.year), month, day: Number(parts.day) }).id;
  return {
    month, day: Number(parts.day), year: Number(parts.year), season, weekday: parts.weekday,
    hour: Number(parts.hour), minute: Number(parts.minute),
    date: `${parts.year}-${parts.month}-${parts.day}`,
    clock: `${parts.hour}:${parts.minute}`,
  };
}

const SNOW_CODES = [71, 73, 75, 77, 85, 86];
const RAIN_CODES = [51, 53, 55, 61, 63, 65, 80, 81, 82];
const num = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback);

export function interpret(current, aqi = null) {
  const code = num(current.weather_code);
  const temp = num(current.temperature_2m);
  const feels = num(current.apparent_temperature, temp);
  const wind = num(current.wind_speed_10m);
  const gust = num(current.wind_gusts_10m, wind);
  const visibility = num(current.visibility, 20000);
  const snowDepth = num(current.snow_depth);
  const snowfall = num(current.snowfall); // cm in the last hour; the code alone misses light snow
  const snowing = SNOW_CODES.includes(code) || snowfall > 0;
  const raining = RAIN_CODES.includes(code);
  const storm = code >= 95;
  const freezingRain = [56, 57, 66, 67].includes(code);
  const fog = code === 45 || code === 48;
  // Falling snow, or loose snow on the ground that wind can lift.
  const snowInAir = snowing || (snowDepth > 0.02 && temp < 0);
  const blizzard = snowInAir && ((wind >= 40 && visibility <= 1500) || (snowing && (wind >= 45 || gust >= 65)));

  const alerts = [];
  if (blizzard) alerts.push('blizzard');
  if (feels <= -35) alerts.push('extreme cold');
  if (storm) alerts.push('thunderstorm');
  if (freezingRain) alerts.push('freezing rain');
  if (gust >= 80) alerts.push('violent wind');
  if (feels >= 35) alerts.push('extreme heat');
  if (aqi !== null && aqi >= 151) alerts.push('wildfire smoke');
  if (code === 75 || code === 86) alerts.push('heavy snow');

  let sky = 'clear';
  if (blizzard) sky = 'blizzard';
  else if (storm) sky = 'storm';
  else if (snowing) sky = 'snow';
  else if (raining || freezingRain) sky = 'rain';
  else if (fog) sky = 'fog';
  else if (num(current.cloud_cover) > 60) sky = 'cloudy';

  const words = { blizzard: 'blizzard', storm: 'thunderstorm', snow: 'snowing', rain: freezingRain ? 'freezing rain' : 'raining', fog: 'foggy', cloudy: 'cloudy', clear: 'clear' };
  return {
    temp, feels, wind, gust, visibility, snowDepth, snowfall, code, aqi,
    cloud: num(current.cloud_cover), isDay: current.is_day !== 0,
    sky, alerts,
    summary: `${words[sky]}, ${Math.round(temp)}°C (feels ${Math.round(feels)}°C), wind ${Math.round(wind)} km/h`,
  };
}

// His snowpack has a memory: the model's instant snow_depth reads 0 for Winnipeg
// even in December, so the ground keeps what actually fell and melts it back slowly.
export function snowpackAfter(pack, weather, hours) {
  const span = Math.max(0, Math.min(6, Number(hours) || 0));
  let next = Math.max(0, Number(pack) || 0);
  next += ((weather?.snowfall ?? 0) / 100) * span; // cm/h -> m
  if ((weather?.temp ?? 0) > 0) next -= weather.temp * 0.0005 * span;
  next *= 1 - 0.002 * span; // gentle settling
  return Math.round(Math.max(0, Math.min(1.5, next)) * 10000) / 10000;
}

// A first guess at the pack already on the ground: the last week of hourly snowfall,
// compacted. Only seeds a world that has no pack of its own yet.
export function seedSnowpack(hourly) {
  const falls = hourly?.snowfall ?? [];
  const temps = hourly?.temperature_2m ?? [];
  let cm = 0;
  for (let i = 0; i < falls.length; i += 1) {
    const fall = num(falls[i]);
    if (fall > 0 && num(temps[i], -1) <= 1) cm += fall;
  }
  return Math.round(Math.min(0.4, (cm / 100) * 0.7) * 10000) / 10000;
}

export async function fetchWeather(fetchImpl = fetch) {
  const get = async (url) => {
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(15000) });
    if (!res.ok) throw new Error(`weather service answered ${res.status}`);
    return res.json();
  };
  const forecast = await get(FORECAST);
  if (!forecast?.current) throw new Error('weather service sent no current conditions');
  let aqi = null;
  try { aqi = (await get(AIR))?.current?.us_aqi ?? null; } catch { /* air quality is optional */ }
  return { ...interpret(forecast.current, aqi), seedSnowpack: seedSnowpack(forecast.hourly), fetchedAt: new Date().toISOString(), stale: false };
}
