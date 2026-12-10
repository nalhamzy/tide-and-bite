// Fetch and compute everything one place page needs.
import { hilo, curve, NoData } from './noaa.mjs';
import { parseHilo, parseCurve, cosineCurve, between } from './tides.mjs';
import { fishingDay } from './fishing.mjs';
import { localDate, addDays, midnight } from './time.mjs';
import { CURVE_SOURCE } from './config.mjs';

export const DAYS = 7; // the week table
export const KING_DAYS = 60; // the king-tide window

/**
 * The page's "today" is the station-local date 6 hours after the build. The nightly build runs at
 * about 03:00 US Eastern, which is still the evening before in Hawaii and Alaska; this way their
 * pages show the day that is about to start.
 */
export const pageDay = (now, zone) => localDate(now + 6 * 36e5, zone);

export const curveWarnings = [];

/** raw = { hilo: NOAA predictions, curve: NOAA predictions | null } (null = draw from high/low). */
export async function fetchRaw(p, day) {
  // From the day before (so the first hours have a previous turning point) to 61 days ahead.
  const h = await hilo(p.station.id, addDays(day, -1), (KING_DAYS + 2) * 24);
  let c = null;
  if (p.station.curve && CURVE_SOURCE === 'noaa') {
    try { c = await curve(p.station.id, day, 48); } catch (e) {
      if (!(e instanceof NoData)) throw e;
      curveWarnings.push(`${p.name}: no 30-min data any more, drew it from high/low`);
    }
  }
  return { hilo: h, curve: c };
}

export function computePlace(p, day, raw) {
  const ext = parseHilo(raw.hilo, p.zone);
  const t0 = midnight(day, p.zone), t2 = midnight(addDays(day, 2), p.zone);
  if (!(ext[0].t < t0) || !(ext.at(-1).t > midnight(addDays(day, KING_DAYS), p.zone))) throw new Error(`${p.name}: NOAA high/low data does not cover the window`);
  const points = raw.curve ? parseCurve(raw.curve, p.zone) : cosineCurve(ext, t0, t2);
  const curveFrom = raw.curve ? 'noaa' : 'hilo';

  const days = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(day, i);
    const f = fishingDay({ date, zone: p.zone, lat: p.lat, lon: p.lon, ext });
    f.ext = between(ext, f.start, f.end);
    days.push(f);
  }
  const today = days[0];

  const windowEnd = midnight(addDays(day, KING_DAYS), p.zone);
  const ahead = ext.filter((e) => e.t >= t0 && e.t < windowEnd);
  const highs = ahead.filter((e) => e.type === 'H');
  const lows = ahead.filter((e) => e.type === 'L');
  const top = highs.reduce((a, b) => (b.v > a.v ? b : a));
  const bottom = lows.reduce((a, b) => (b.v < a.v ? b : a));
  // "Average high" for the king-tide ranking: mean of each day's higher high in the window.
  const byDay = new Map();
  for (const e of highs) { const d = e.stamp.slice(0, 10); if (!byDay.has(d) || byDay.get(d).v < e.v) byDay.set(d, e); }
  const meanHigherHigh = [...byDay.values()].reduce((s, e) => s + e.v, 0) / byDay.size;

  // Ranges over the week: each low-to-high or high-to-low swing.
  const weekExt = ext.filter((e) => e.t >= t0 && e.t < days.at(-1).end);
  let biggest = null;
  for (let i = 1; i < weekExt.length; i++) {
    const r = Math.abs(weekExt[i].v - weekExt[i - 1].v);
    if (!biggest || r > biggest.range) biggest = { range: r, at: weekExt[i] };
  }
  const swings = weekExt.slice(1).map((e, i) => Math.abs(e.v - weekExt[i].v));

  return {
    p, day, ext, points, curveFrom, days, today,
    king: { top, bottom, meanHigherHigh, above: top.v - meanHigherHigh },
    week: { biggest, minSwing: Math.min(...swings), maxSwing: Math.max(...swings) },
  };
}
