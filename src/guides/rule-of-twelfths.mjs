// Target: "rule of twelfths" (US band not measured yet: no Keyword Planner on the 2026-12-15 run; measure next time
// Chrome is available). Results checked 2026-12-15 (web search): Wikipedia, SurferToday, PBO, NauticEd, BoatUS,
// Casual Navigation, MBY, a planetcalc calculator. All explain the 1-2-3-3-2-1 steps with a made-up example and a
// warning that it is approximate; none says how far off it is on real tides. Ours: the rule run over every rise
// and fall of the last 7 days at 22 NOAA water-level gauges (the same gauges as /guides/tide-level/), against
// NOAA's 6-minute predicted curve and the real measured water, plus a worked example on today's Boston tide.
// Facts checked 2026-12-15: Wikipedia "Rule of twelfths" (1, 2, 3, 3, 2, 1 twelfths; assumes about 6 hours and a
// sine-like curve; two-hour steps where there is one tide a day; fails where the curve is not sine-like, e.g. the
// double high waters of the Solent and Poole Harbour; rough approximation, caution for navigation); NOAA CO-OPS
// "About harmonic constituents" (predictions sum the effects of 37 cosine curves).
import { localDate } from '../time.mjs';
import { cosineAt } from '../tides.mjs';
import { GAUGES } from './tide-level.mjs';

const STEP = 6 * 6e4; // NOAA 6-minute series
const CUM = [0, 1, 3, 6, 9, 11, 12]; // twelfths reached at the end of each sixth of the rise or fall
const EXAMPLE = 'MA/boston';

/** Fraction of the change the rule of twelfths gives after a fraction f (0..1) of the rise or fall. */
export function twelfths(f) {
  const x = Math.min(Math.max(f, 0), 1) * 6, i = Math.min(Math.floor(x), 5);
  return (CUM[i] + (CUM[i + 1] - CUM[i]) * (x - i)) / 12;
}

/** Highs and lows of a 6-minute predicted series (rows {t, p}), alternating, small wiggles (< 0.3 ft) removed. */
export function turningPoints(rows) {
  const W = 10; // samples each side: one hour
  let ext = [];
  for (let i = W; i < rows.length - W; i++) {
    if (rows[i + W].t - rows[i - W].t !== 2 * W * STEP) continue; // a gap in the series
    const v = rows[i].p;
    let hi = true, lo = true;
    for (let j = i - W; j <= i + W; j++) {
      if (j === i) continue;
      const u = rows[j].p;
      if (j < i ? u >= v : u > v) hi = false;
      if (j < i ? u <= v : u < v) lo = false;
    }
    if (hi || lo) ext.push({ i, t: rows[i].t, v, type: hi ? 'H' : 'L' });
  }
  for (let changed = true; changed;) {
    changed = false;
    for (let n = 1; n < ext.length; n++) {
      const a = ext[n - 1], b = ext[n];
      if (a.type === b.type) { ext.splice((a.type === 'H') === (a.v >= b.v) ? n : n - 1, 1); changed = true; break; }
    }
    if (changed) continue;
    let worst = -1, sw = Infinity;
    for (let n = 1; n < ext.length; n++) { const s = Math.abs(ext[n].v - ext[n - 1].v); if (s < sw) { sw = s; worst = n; } }
    if (worst > 0 && sw < 0.3) { ext.splice(worst - 1, 2); changed = true; }
  }
  return ext;
}

/** The rule of twelfths, the half-cosine and the real water against NOAA's prediction, over one gauge's week. */
function test(k, id) {
  const d = k.by((p) => p.station.id === id)[0];
  if (!d) throw new Error(`rule-of-twelfths: no place page uses station ${id}`);
  const rows = k.level(id);
  if (!rows?.length) return { d, id, down: true };
  const ext = turningPoints(rows);
  let n = 0, sumR = 0, sumC = 0, sumW = 0, sumPct = 0, worst = null, dur = 0, legs = 0;
  for (let m = 1; m < ext.length; m++) {
    const a = ext[m - 1], b = ext[m];
    if (rows[b.i].t - rows[a.i].t !== (b.i - a.i) * STEP) continue; // gap inside this rise or fall
    const range = Math.abs(b.v - a.v);
    legs++; dur += b.t - a.t;
    for (let i = a.i + 1; i < b.i; i++) {
      const r = rows[i], f = (r.t - a.t) / (b.t - a.t);
      const rule = a.v + (b.v - a.v) * twelfths(f), cos = a.v + (b.v - a.v) * (1 - Math.cos(Math.PI * f)) / 2;
      const e = rule - r.p;
      n++; sumR += Math.abs(e); sumC += Math.abs(cos - r.p); sumW += Math.abs(r.o - r.p); sumPct += Math.abs(e) / range;
      if (!worst || Math.abs(e) > Math.abs(worst.e)) worst = { e, t: r.t, range, a, b };
    }
  }
  if (!n) return { d, id, down: true };
  return { d, id, rows, ext, legs, hours: dur / legs / 36e5, rule: sumR / n, cos: sumC / n, weather: sumW / n, pct: sumPct / n, worst };
}

const all = (k) => GAUGES.map((id) => test(k, id));
const pctTxt = (x) => `${Math.round(x * 100)}%`;
const hm = (h) => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };

/** One rise or fall at a gauge: NOAA's predicted curve (solid) and the rule of twelfths (dashed). */
function chart(k, w) {
  const { a, b } = w.worst;
  const rows = w.rows.slice(a.i, b.i + 1);
  const W = 720, H = 240, X0 = 46, X1 = 712, TOP = 16, BOT = 204;
  const lo = Math.min(a.v, b.v), hi = Math.max(a.v, b.v), pad = (hi - lo) * 0.08;
  const x = (t) => X0 + ((t - a.t) / (b.t - a.t)) * (X1 - X0);
  const y = (v) => BOT - ((v - lo + pad) / (hi - lo + 2 * pad)) * (BOT - TOP);
  const f = (n) => n.toFixed(1);
  const noaa = rows.map((r, i) => `${i ? 'L' : 'M'}${f(x(r.t))},${f(y(r.p))}`).join('');
  const rule = rows.map((r, i) => `${i ? 'L' : 'M'}${f(x(r.t))},${f(y(a.v + (b.v - a.v) * twelfths((r.t - a.t) / (b.t - a.t))))}`).join('');
  const zone = w.d.p.zone;
  const ticks = [0, 1, 2, 3, 4, 5, 6].map((s) => { const t = a.t + ((b.t - a.t) * s) / 6; return `<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${TOP}" y2="${BOT}"/><text x="${f(x(t))}" y="${BOT + 20}" text-anchor="middle">${s}/6</text>`; }).join('');
  const levels = [lo, (lo + hi) / 2, hi].map((v) => `<line x1="${X0}" x2="${X1}" y1="${f(y(v))}" y2="${f(y(v))}"/><text x="2" y="${f(y(v) + 4)}">${v.toFixed(1)} ft</text>`).join('');
  const we = w.worst;
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="One ${b.type === 'H' ? 'rising' : 'falling'} tide at ${k.esc(k.name(w.d.p))}: NOAA's predicted curve as a solid line and the rule of twelfths as a dashed line">
<g class="grid">${levels}${ticks}</g>
<path d="${rule}" style="fill:none;stroke:var(--warm);stroke-width:2;stroke-dasharray:6 4"/><path class="line" d="${noaa}"/>
<circle class="ext" cx="${f(x(we.t))}" cy="${f(y(w.rows.find((r) => r.t === we.t).p))}" r="5"/>
</svg>
<figcaption>${k.esc(k.name(w.d.p))}, ${k.esc(k.shortDate(localDate(a.t, zone)))}: the ${b.type === 'H' ? 'rise' : 'fall'} from ${k.esc(k.clock(a.t, zone))} (${k.ft(a.v)}) to ${k.esc(k.clock(b.t, zone))} (${k.ft(b.v)}). Solid: NOAA’s 6-minute predicted tide. Dashed: the rule of twelfths. The dot marks the biggest miss of the week at any of the 22 gauges: ${k.ft(Math.abs(we.e))} ${we.e > 0 ? 'too high' : 'too low'} at ${k.esc(k.clock(we.t, zone))}.</figcaption></figure>`;
}

/** Today's first rise at the example place, hour by hour: the rule and the half-cosine our tide charts draw. */
function example(k) {
  const d = k.get(EXAMPLE), z = d.p.zone;
  const i = d.ext.findIndex((e, n) => e.type === 'L' && e.t >= d.today.start && d.ext[n + 1]?.type === 'H');
  const a = d.ext[i], b = d.ext[i + 1];
  const rows = [0, 1, 2, 3, 4, 5, 6].map((s) => {
    const t = a.t + ((b.t - a.t) * s) / 6;
    return { s, t, rule: a.v + (b.v - a.v) * (CUM[s] / 12), cos: cosineAt(d.ext, Math.min(t, b.t - 1)) };
  });
  rows[6].cos = b.v;
  return { d, z, a, b, rows, step: (b.t - a.t) / 6 };
}

export default {
  slug: 'rule-of-twelfths',
  kind: 'tides',
  published: '2026-12-15',
  nav: 'Rule of twelfths',
  dek: 'The 1-2-3-3-2-1 rule for tide height between high and low, with a worked example and how far off it was this week at 22 NOAA gauges.',
  title: 'Rule of Twelfths: How Accurate Is It on Real Tides?',
  description: 'The rule of twelfths for tide height between high and low water, a worked example on today’s Boston tide, and its real error at 22 NOAA gauges.',
  h1: 'The rule of twelfths, tested on real US tides',
  lede: 'The rule of twelfths is a quick way to estimate the tide height between high and low water. Split the rise or fall into six equal parts, usually about an hour each; the water moves 1, 2, 3, 3, 2 and 1 twelfths of the tide range in those parts. Below is a worked example on today’s tide at Boston, then a test of the rule against NOAA’s 6-minute predicted tide and the real measured water at 22 NOAA gauges over the last seven days.',
  places: (p) => `${p.state}/${p.slug}` === EXAMPLE,
  related: ['ebb-and-flood-tide', 'tide-level'],
  levels: GAUGES,
  live: (k) => {
    const ex = example(k);
    const ws = all(k), ok = ws.filter((w) => !w.down);
    if (!ok.length) return `<p>NOAA’s water-level gauges did not answer during tonight’s build, so there is no test today.</p>`;
    const worst = ok.reduce((x, y) => (Math.abs(y.worst.e) > Math.abs(x.worst.e) ? y : x));
    const swamped = ok.filter((w) => w.weather > w.rule).length;
    const range = ex.b.v - ex.a.v;
    const pl = (w) => `<a href="${k.href(w.d.p.path)}">${k.esc(k.name(w.d.p))}</a>${k.dupNames.has(w.d.p.name) ? '' : `, ${w.d.p.state}`}`;
    return `<h2>Worked example: today’s rising tide at Boston</h2>
<p>NOAA predicts low water at ${k.esc(k.clock(ex.a.t, ex.z))} (${k.ft(ex.a.v)}) and high water at ${k.esc(k.clock(ex.b.t, ex.z))} (${k.ft(ex.b.v)}) at <a href="${k.href(ex.d.p.path)}">Boston</a> today. The range is ${k.ft(range)}, so one twelfth is ${k.ft(range / 12)}. The rise takes ${hm((ex.b.t - ex.a.t) / 36e5)}, so each sixth is ${hm(ex.step / 36e5)} rather than exactly an hour.</p>
<div style="overflow-x:auto"><table><thead><tr><th>Time</th><th class="num">Twelfths so far</th><th class="num">Rule of twelfths</th><th class="num">Half-cosine</th></tr></thead><tbody>${ex.rows.map((r) => `<tr><td>${k.esc(k.clock(r.t, ex.z))}</td><td class="num">${CUM[r.s]}/12</td><td class="num">${k.ft(r.rule)}</td><td class="num">${k.ft(r.cos)}</td></tr>`).join('')}</tbody></table></div>
<p class="small muted">Rule: the low plus that many twelfths of the range. Half-cosine: the smooth curve our tide charts draw between NOAA’s highs and lows. At these six marks they never differ by more than ${k.ft(range * 0.0163)} (1.6% of the range, at the end of the first and fifth sixths); between the marks, by up to ${k.ft(range * 0.0256)} (2.6%).</p>
<h2>How far off was it this week?</h2>
<p>We ran the rule over every rise and fall of the last 7 days at 22 NOAA gauges, every 6 minutes, and compared it with NOAA’s own predicted tide. On average the rule missed by ${pctTxt(ok.reduce((s, w) => s + w.pct, 0) / ok.length)} of the range. The biggest single miss was ${k.ft(Math.abs(worst.worst.e))} at ${pl(worst)}. At ${swamped} of ${ok.length} gauges the real water, pushed by wind and weather, strayed further from NOAA’s prediction than the rule did.</p>
${chart(k, worst)}
<div style="overflow-x:auto"><table><thead><tr><th>Gauge</th><th class="num">Avg rise or fall</th><th class="num">Rule’s average miss</th><th class="num">Biggest miss</th><th class="num">Real water vs prediction</th></tr></thead><tbody>${ws.map((w) => w.down
      ? `<tr><td>${pl(w)}</td><td colspan="4" class="muted">Gauge did not answer tonight</td></tr>`
      : `<tr><td>${pl(w)}<br><span class="small muted">${k.esc(w.d.p.station.name)}</span></td><td class="num">${hm(w.hours)}</td><td class="num"><b>${k.ft(w.rule)}</b><br><span class="small muted">${pctTxt(w.pct)} of range</span></td><td class="num">${k.ft(Math.abs(w.worst.e))}</td><td class="num">${k.ft(w.weather)}</td></tr>`).join('')}</tbody></table></div>
<p class="small muted">Highs and lows found in NOAA’s 6-minute predicted tide (water-level gauges, the 7 days before ${k.esc(k.longDate(k.day))}; turns of less than 0.3 ft ignored). Rule’s miss: the rule of twelfths, run over each rise and fall’s real length, minus NOAA’s predicted height; average and biggest. Real water vs prediction: the average gap between the measured level and the prediction over the same minutes. Rebuilt every night.</p>`;
  },
  sections: (k) => {
    const ok = all(k).filter((w) => !w.down);
    const by = (fn) => [...ok].sort(fn);
    const best = by((a, b) => a.pct - b.pct)[0], worstPct = by((a, b) => b.pct - a.pct)[0];
    const longest = by((a, b) => b.hours - a.hours)[0];
    const cosBetter = ok.filter((w) => w.cos < w.rule).length;
    const nm = (w) => `${k.esc(k.name(w.d.p))}, ${w.d.p.state}`;
    return [
      { h: 'How to use the rule of twelfths', html: `<ol><li>Take the times and heights of the low and high water either side of the time you care about, from a <a href="/tides-near-me/">tide table for your beach</a>.</li><li>Range = high minus low. Divide it by 12.</li><li>Divide the time from low to high (or high to low) into six equal parts. On most US coasts each is about an hour; NOAA’s lunar day of 24 h 50 min gives about 6 h 12 min for a full rise or fall.</li><li>The water moves 1 twelfth in the first part, 2 in the second, 3 in the third, 3 in the fourth, 2 in the fifth and 1 in the sixth. Add them up from the low (rising) or subtract them from the high (falling).</li></ol><p>So halfway through, the tide has moved half its range; one sixth in, only a twelfth; two sixths in, a quarter. That is the shape of the rule: slow near high and low water, fast in the middle, the same idea as the strong mid-tide current in <a href="/guides/ebb-and-flood-tide/">ebb and flood tides</a>.</p>` },
      { h: 'Why it works, and the half-cosine', html: `<p>A tide that rises and falls evenly follows a cosine-shaped curve between high and low. The rule’s steps of 1, 2, 3, 3, 2, 1 are a whole-number stand-in for that curve: the middle two match it exactly, and at the end of each step the rule is within 1.6% of the range of the curve (2.6% at most in between). Our place-page charts draw the half-cosine between NOAA’s highs and lows where they do not show NOAA’s own curve (each page says which). This week the half-cosine was closer to NOAA’s curve than the rule at ${cosBetter} of ${ok.length} gauges, but by little: the error that matters is the real tide not being a clean cosine at all.</p><p>NOAA’s predictions themselves are not one cosine. NOAA computes them by adding the effects of 37 cosine curves, the harmonic constituents, for each station. Where the extra terms are strong, the rise and fall bend away from the simple shape.</p>` },
      { h: 'Where the rule works and where it fails', html: `<p>It worked best this week at ${nm(best)}, missing by ${pctTxt(best.pct)} of the range on average, and worst at ${nm(worstPct)}, at ${pctTxt(worstPct.pct)}. The usual reasons it fails:</p><ul><li><b>Uneven rise and fall.</b> The rule assumes the rise and the fall have the same smooth shape. At many places one is faster than the other: see how long the flood and the ebb last in <a href="/guides/ebb-and-flood-tide/">ebb and flood tide</a>.</li><li><b>One tide a day.</b> Along much of the Gulf of Mexico a rise can last 12 hours or more: the longest average rise or fall this week was ${hm(longest.hours)}, at ${nm(longest)}. Wikipedia’s note on the rule says to use two-hour steps there; the six equal parts still apply.</li><li><b>Mixed tides.</b> On the Pacific coast the two highs and two lows of a day differ a lot, so a small rise sits between two big ones. Use that rise’s own times and heights, not the day’s biggest.</li><li><b>Double high or low waters.</b> Places like the Solent and Poole Harbour in England have a stand or second high, and the rule cannot be used there.</li></ul>` },
      { h: 'Weather beats the arithmetic', html: `<p>The rule estimates NOAA’s <em>predicted</em> tide. The real water also answers to wind, air pressure and river flow. Our <a href="/guides/tide-level/">tide level</a> guide shows how far the real water ran from the prediction this week at the same gauges, and the last column of the table above puts it next to the rule’s error. Where the weather gap is bigger, a more exact formula would not help you. Wikipedia’s article calls the rule a rough approximation to be used with great caution for navigation. Use it to plan a beach walk, a launch or a dig, and keep a margin.</p>` },
    ];
  },
  faq: (k) => {
    const ok = all(k).filter((w) => !w.down);
    const avg = ok.reduce((s, w) => s + w.pct, 0) / ok.length;
    const worst2 = [...ok].sort((a, b) => b.pct - a.pct).slice(0, 2);
    const once = ok.filter((w) => w.hours > 9).sort((a, b) => a.pct - b.pct);
    const nm = (w) => `${k.name(w.d.p)}, ${w.d.p.state}`;
    return [
      ['What is the rule of twelfths?', 'A rule of thumb for the tide height between low and high water. Split the rise or fall into six equal parts; the water moves 1, 2, 3, 3, 2 and 1 twelfths of the range in them.'],
      ['How accurate is the rule of twelfths?', `Against NOAA’s 6-minute predicted tide at 22 US gauges over the last 7 days, it missed by ${pctTxt(avg)} of the tide range on average. This week it did worst at ${worst2.map((w) => `${nm(w)} (${pctTxt(w.pct)})`).join(' and ')}.`],
      ['Does the rule of twelfths work with one tide a day?', `You can still split the rise or fall into six equal parts, which makes each part about two hours instead of one. How well it fits depends on how smooth the curve is${once.length > 1 ? `: this week it missed by ${pctTxt(once[0].pct)} of the range at ${nm(once[0])} but ${pctTxt(once.at(-1).pct)} at ${nm(once.at(-1))}` : ''}.`],
      ['Is the half-cosine more accurate than the rule of twelfths?', `Usually, by a little: the rule is a whole-number stand-in for the half-cosine and is within 2.6% of the range of it everywhere. This week the half-cosine was closer to NOAA’s predicted tide at ${ok.filter((w) => w.cos < w.rule).length} of ${ok.length} gauges. Both miss where the real tide curve is lopsided.`],
      ['Should I use the rule of twelfths for navigation?', 'Not on its own. It estimates NOAA’s predicted tide, and the real water can be a foot or more off that in wind or storms. Check the actual water level and keep a margin.'],
    ];
  },
  sources: [
    ['Wikipedia: Rule of twelfths', 'https://en.wikipedia.org/wiki/Rule_of_twelfths'],
    ['NOAA CO-OPS: About harmonic constituents (predictions sum 37 cosine curves)', 'https://tidesandcurrents.noaa.gov/about_harmonic_constituents.html'],
    ['NOAA CO-OPS: water levels, observed vs predicted (Boston example)', 'https://tidesandcurrents.noaa.gov/waterlevels.html?id=8443970'],
    ['NOAA Ocean Service: tides tutorial, the lunar day', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides05_lunarday.html'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
