// NOAA CO-OPS client. Polite: at most 4 requests in flight, a small gap between request starts,
// retries with backoff. NOAA's gateway answers 403 when a client sends too much too fast (seen on
// 2026-12-10 after ~390 quick requests; it lifted after about a minute), so 403 means "wait, then retry".
// Docs: https://api.tidesandcurrents.noaa.gov/api/prod/
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';

const API = 'https://api.tidesandcurrents.noaa.gov/api/prod/datagetter';
const APP = 'tide_and_bite';
const MAX_IN_FLIGHT = 4;
const GAP_MS = Number(process.env.NOAA_GAP_MS ?? 350); // min time between request starts
const THROTTLE_WAIT_MS = 70000;

/** NOAA answered, but has no predictions of that kind for this station. Not a network failure. */
export class NoData extends Error {}

export const stats = { requests: 0, retries: 0, noDataRetries: 0, throttled: 0, cached: 0, firstThrottleAt: null };
const t0 = Date.now();

let inFlight = 0, lastStart = 0, pausedUntil = 0;
const queue = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function slot() {
  if (inFlight < MAX_IN_FLIGHT) inFlight++;
  else await new Promise((res) => queue.push(res));
  // Space out request starts, and respect a throttle pause.
  for (;;) {
    const now = Date.now();
    const at = Math.max(lastStart + GAP_MS, pausedUntil);
    if (at <= now) { lastStart = now; return; }
    await sleep(at - now);
  }
}
const release = () => { const next = queue.shift(); if (next) next(); else inFlight--; };

// Local development only: TB_CACHE=1 keeps responses in .cache/ so repeated builds don't hit NOAA.
const CACHE = process.env.TB_CACHE ? new URL('../.cache/', import.meta.url) : null;

async function getJson(url, noDataTries = 1) {
  if (!CACHE) return getJsonLive(url, noDataTries);
  const f = new URL(`${createHash('sha1').update(url).digest('hex')}.json`, CACHE);
  if (existsSync(f)) { stats.cached++; return JSON.parse(readFileSync(f, 'utf8')); }
  const j = await getJsonLive(url, noDataTries);
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(f, JSON.stringify(j));
  return j;
}

async function once(url) {
  await slot();
  try {
    stats.requests++;
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (res.status === 403 || res.status === 429) return { throttle: true };
    if (res.status >= 500) return { retry: `HTTP ${res.status}` };
    if (!res.ok) return { fatal: `HTTP ${res.status}` };
    return { json: await res.json() };
  } catch (e) {
    return { retry: e.message };
  } finally {
    release();
  }
}

// NOAA sometimes answers "No Predictions data was found" for a station that does have
// data (seen 2026-12-10 on Render: 8654400 and 9413450 failed, then answered fine).
// High/low requests only go to stations already known to have data, so they get
// noDataTries > 1 and wait before asking again. Curve requests keep 1: most subordinate
// stations really have no 30-minute series.
async function getJsonLive(url, noDataTries = 1) {
  let wait = 2000;
  let noData = 0;
  for (let attempt = 1; attempt <= 8; attempt++) {
    const r = await once(url);
    if (r.json) {
      if (!r.json.error) return r.json;
      if (++noData >= noDataTries) throw new NoData(`${r.json.error.message} (${url})`);
      stats.noDataRetries++;
      await sleep(5000 * noData);
      continue;
    }
    if (r.fatal) throw new Error(`NOAA ${r.fatal} for ${url}`);
    if (r.throttle) {
      stats.throttled++;
      stats.firstThrottleAt ??= { request: stats.requests, seconds: Math.round((Date.now() - t0) / 1000) };
      pausedUntil = Math.max(pausedUntil, Date.now() + THROTTLE_WAIT_MS);
      continue;
    }
    stats.retries++;
    await sleep(wait);
    wait *= 2;
  }
  throw new Error(`NOAA failed after 8 tries: ${url}`);
}

const ymd = (d) => d.replaceAll('-', '');
const base = (station, begin, hours) => `${API}?product=predictions&station=${station}&begin_date=${ymd(begin)}&range=${hours}&datum=MLLW&units=english&time_zone=lst_ldt&format=json&application=${APP}`;

/** High/low predictions from `begin` (YYYY-MM-DD, station-local) for `hours` hours. */
export async function hilo(station, begin, hours) {
  return (await getJson(`${base(station, begin, hours)}&interval=hilo`, 4)).predictions;
}

/**
 * Tidal current predictions: each maximum flood, maximum ebb and slack water, from `begin` for `hours` hours,
 * at the station's default depth. Returns NOAA's rows: { Type: 'flood'|'ebb'|'slack', Time, Velocity_Major, ... }.
 */
export async function currents(station, begin, hours) {
  const url = `${API}?product=currents_predictions&station=${station}&begin_date=${ymd(begin)}&range=${hours}&interval=MAX_SLACK&units=english&time_zone=lst_ldt&format=json&application=${APP}`;
  const j = await getJson(url, 4);
  if (!Array.isArray(j.current_predictions?.cp)) throw new Error(`NOAA currents: no rows for ${station}`);
  return j.current_predictions.cp;
}

/** 30-minute predictions. Throws NoData for most subordinate stations, which only have high/low. */
export async function curve(station, begin, hours) {
  return (await getJson(`${base(station, begin, hours)}&interval=30`)).predictions;
}

/**
 * Observed water level (6-minute, preliminary) and the matching 6-minute predictions for `hours` hours from
 * `begin` (YYYY-MM-DD, UTC), both in GMT so rows pair on the timestamp. Returns [{ t: UTC ms, o, p }] for
 * every time step that has both. Throws NoData when the gauge reports nothing (sensor down).
 */
export async function observedVsPredicted(station, begin, hours) {
  const q = (product, extra = '') => `${API}?product=${product}&station=${station}&begin_date=${ymd(begin)}&range=${hours}&datum=MLLW&units=english&time_zone=gmt&format=json&application=${APP}${extra}`;
  const obs = (await getJson(q('water_level'))).data;
  const pred = (await getJson(q('predictions', '&interval=6'))).predictions;
  if (!Array.isArray(obs) || !Array.isArray(pred)) throw new NoData(`water level: no rows for ${station}`);
  const pm = new Map(pred.map((r) => [r.t, Number(r.v)]));
  const rows = [];
  for (const r of obs) {
    const o = Number(r.v);
    if (r.v === '' || !Number.isFinite(o) || !pm.has(r.t)) continue;
    rows.push({ t: Date.parse(`${r.t.replace(' ', 'T')}:00Z`), o, p: pm.get(r.t) });
  }
  if (rows.length < 100) throw new NoData(`water level: only ${rows.length} rows for ${station}`);
  return rows;
}

/**
 * National Weather Service alerts in force at a point: [{ event, start, end }] (UTC ms, end may be null).
 * Returns null when the service does not answer: an alert list must never break the nightly tide build.
 */
export async function nwsAlerts(lat, lon) {
  try {
    const res = await fetch(`https://api.weather.gov/alerts/active?point=${lat},${lon}`, { headers: { 'User-Agent': APP, Accept: 'application/geo+json' }, signal: AbortSignal.timeout(20000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).features.map(({ properties: a }) => ({ event: String(a.event), start: Date.parse(a.onset ?? a.effective), end: Date.parse(a.ends ?? a.expires) || null }));
  } catch (e) {
    console.warn(`NWS alerts ${lat},${lon}: ${e.message}`);
    return null;
  }
}
