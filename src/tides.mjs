// Parsing NOAA predictions and the tide maths the pages use.
import { localToUtc } from './time.mjs';

/** NOAA hilo predictions -> [{ stamp: 'YYYY-MM-DD HH:MM' local, t: UTC ms, v: feet, type: 'H'|'L' }] */
export function parseHilo(preds, zone) {
  if (!Array.isArray(preds) || !preds.length) throw new Error('hilo: no predictions');
  const out = preds.map((p) => {
    const v = Number(p.v);
    if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(p.t) || !Number.isFinite(v) || (p.type !== 'H' && p.type !== 'L')) {
      throw new Error(`hilo: bad row ${JSON.stringify(p)}`);
    }
    return { stamp: p.t, t: localToUtc(p.t, zone), v, type: p.type };
  });
  for (let i = 1; i < out.length; i++) if (out[i].t <= out[i - 1].t) throw new Error(`hilo: not in time order at ${out[i].stamp}`);
  return out;
}

/** NOAA 30-minute predictions -> [{ t, v }] */
export function parseCurve(preds, zone) {
  if (!Array.isArray(preds) || preds.length < 10) throw new Error('curve: too few points');
  return preds.map((p) => {
    const v = Number(p.v);
    if (!Number.isFinite(v)) throw new Error(`curve: bad row ${JSON.stringify(p)}`);
    return { t: localToUtc(p.t, zone), v };
  });
}

/**
 * Curve from high/low times alone (for stations NOAA gives no 30-minute series for):
 * half a cosine between each pair of turning points, the classic interpolation.
 */
export function cosineCurve(ext, start, end, stepMs = 18e5) {
  const out = [];
  for (let t = start; t <= end; t += stepMs) out.push({ t, v: cosineAt(ext, t) });
  return out;
}
export function cosineAt(ext, t) {
  let i = ext.findIndex((e) => e.t > t);
  if (i <= 0) throw new Error('cosineAt: time outside the high/low data');
  const a = ext[i - 1], b = ext[i];
  const f = (t - a.t) / (b.t - a.t);
  return a.v + (b.v - a.v) * (1 - Math.cos(Math.PI * f)) / 2;
}

/**
 * Stretches of time when the water is at or below `max` feet, between `start` and `end`, read off a NOAA curve
 * (straight lines between its points). Returns [{ start, end, low: { t, v } }], `low` being the lowest point inside.
 */
export function lowWindows(points, max, start, end) {
  const at = (a, b, t) => a.v + (b.v - a.v) * (t - a.t) / (b.t - a.t);
  const out = [];
  let cur = null;
  const close = () => { if (cur) out.push(cur); cur = null; };
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const s = Math.max(a.t, start), e = Math.min(b.t, end);
    if (s >= e) continue;
    const vs = at(a, b, s), ve = at(a, b, e);
    if (vs > max && ve > max) { close(); continue; }
    const cross = vs === ve ? s : s + (max - vs) / (ve - vs) * (e - s);
    const from = vs <= max ? s : cross, to = ve <= max ? e : cross;
    if (!cur) cur = { start: from, end: to, low: { t: from, v: at(a, b, from) } };
    cur.end = to;
    for (const t of [from, to]) if (at(a, b, t) < cur.low.v) cur.low = { t, v: at(a, b, t) };
    if (ve > max) close();
  }
  close();
  return out;
}

/** Average of measured minus predicted water level over NOAA's 6-minute rows [{ t, o, p }], in feet. */
export const meanGap = (rows) => rows.reduce((s, r) => s + r.o - r.p, 0) / rows.length;

/**
 * When the water moves fastest: the middle third between each low and high (mid-flood)
 * and each high and low (mid-ebb).
 */
export function movingWindows(ext) {
  const out = [];
  for (let i = 1; i < ext.length; i++) {
    const a = ext[i - 1], b = ext[i], third = (b.t - a.t) / 3;
    out.push({ start: a.t + third, end: b.t - third, kind: a.type === 'L' ? 'rising' : 'falling', range: Math.abs(b.v - a.v) });
  }
  return out;
}

export const between = (ext, start, end) => ext.filter((e) => e.t >= start && e.t < end);
export const ft = (v) => { const r = Math.round(v * 10) / 10; return `${r < 0 ? '−' : ''}${Math.abs(r).toFixed(1)} ft`; }; // no "−0.0 ft"
