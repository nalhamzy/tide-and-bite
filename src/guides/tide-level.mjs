// Target: "tide level" (KP US 10K–100K, Keyword Planner discover pull 2026-12-12). Results checked 2026-12-13
// (web search): per-place prediction pages (NOAA, US Harbors, Fishing Reminder) that print predicted heights only.
// None says what the number is measured from, or how far the real water ran from the prediction. Ours: the 7 days
// before each nightly build at 22 NOAA water-level gauges, observed vs predicted every 6 minutes (NOAA CO-OPS
// water_level + 6-minute predictions), the latest reading, the average gap and the biggest gap above and below.
// Facts checked 2026-12-13: NOAA CO-OPS FAQ ("How accurate are the tide predictions?": astronomical tide only; no
// wind, rain, runoff; outer coast more accurate than inland; Baltimore 1–2 ft; Galveston an hour or more; King Tides
// answer: high tide flooding generally begins about 1.5 ft above MHHW, seasonal mean sea level peak late summer and
// early fall on the East and Gulf coasts, decades of sea level rise), CO-OPS datum page (MLLW, MHHW definitions).
import { localDate } from '../time.mjs';

// NOAA water-level gauges that are also the tide station of one of our place pages, north to south / east to west.
export const GAUGES = ['8413320', '8443970', '8452660', '8518750', '8531680', '8557380', '8575512', '8652587', '8720218', '8724580', '8726520', '8729840', '8775870', '9410230', '9410840', '9413450', '9419750', '9439040', '9447130', '9455920', '1612340', '9755371'];

const sgn = (v) => { const r = Math.round(v * 10) / 10; return r === 0 ? '0.0 ft' : `${r > 0 ? '+' : '−'}${Math.abs(r).toFixed(1)} ft`; };

/** One gauge's week: average gap, biggest gap above and below, the latest reading. Null when the gauge was down. */
function week(k, id) {
  const d = k.by((p) => p.station.id === id)[0];
  if (!d) throw new Error(`tide-level: no place page uses station ${id}`);
  const rows = k.level(id);
  if (!rows?.length) return { d, id, down: true };
  let up = rows[0], dn = rows[0], sum = 0, above = 0;
  for (const r of rows) {
    const g = r.o - r.p;
    sum += g;
    if (g > 0) above++;
    if (g > up.o - up.p) up = r;
    if (g < dn.o - dn.p) dn = r;
  }
  return { d, id, rows, mean: sum / rows.length, share: above / rows.length, up, dn, last: rows.at(-1) };
}

const when = (k, r, zone) => `${k.shortDate(localDate(r.t, zone))}, ${k.clock(r.t, zone)}`;

/** 7 days of observed (solid) and predicted (dashed) water level at one gauge, as inline SVG. */
function chart(k, w) {
  const W = 720, H = 250, X0 = 40, X1 = 712, TOP = 18, BOT = 214;
  const rows = w.rows.filter((_, i) => i % 3 === 0); // every 18 minutes is plenty at this width
  const t0 = rows[0].t, t1 = rows.at(-1).t;
  let lo = Math.min(...rows.map((r) => Math.min(r.o, r.p))), hi = Math.max(...rows.map((r) => Math.max(r.o, r.p)));
  const pad = Math.max(0.3, (hi - lo) * 0.06);
  lo -= pad; hi += pad;
  const x = (t) => X0 + ((t - t0) / (t1 - t0)) * (X1 - X0);
  const y = (v) => BOT - ((v - lo) / (hi - lo)) * (BOT - TOP);
  const f = (n) => n.toFixed(1);
  const path = (key) => rows.map((r, i) => `${i ? 'L' : 'M'}${f(x(r.t))},${f(y(r[key]))}`).join('');
  const zone = w.d.p.zone;
  const days = [];
  for (let t = t0; t <= t1; t += 864e5) days.push(`<line x1="${f(x(t))}" x2="${f(x(t))}" y1="${TOP}" y2="${BOT}"/><text x="${f(x(t) + 3)}" y="${BOT + 22}">${k.esc(k.shortDate(localDate(t, zone)).replace(/^\w+, /, ''))}</text>`);
  const step = hi - lo > 12 ? 5 : hi - lo > 5 ? 2 : 1;
  const levels = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) levels.push(`<line x1="${X0}" x2="${X1}" y1="${f(y(v))}" y2="${f(y(v))}"/><text x="2" y="${f(y(v) + 4)}">${v} ft</text>`);
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Water level at ${k.esc(k.name(w.d.p))} over the last 7 days: the real level measured by NOAA's gauge as a solid line, NOAA's predicted tide as a dashed line">
<g class="grid">${levels.join('')}${days.join('')}</g>
<path d="${path('p')}" style="fill:none;stroke:var(--muted);stroke-width:1.5;stroke-dasharray:5 4"/><path class="line" d="${path('o')}"/>
</svg></figure>
<p class="small muted">Solid: the water level NOAA’s gauge measured. Dashed: NOAA’s predicted tide. Feet above mean lower low water, 7 days to ${k.esc(when(k, w.last, zone))} local time.</p>`;
}

export default {
  slug: 'tide-level',
  kind: 'tides',
  published: '2026-12-13',
  nav: 'Tide level: predicted vs real',
  dek: 'What the number on a tide chart is measured from, and how far the real water ran from it this week at 22 NOAA gauges.',
  title: 'Tide Level: What It Means & Real vs Predicted Water',
  description: 'What a tide level means (feet above MLLW), why it can be negative, and how far real water ran from NOAA’s predicted tide this week at 22 US gauges.',
  h1: 'Tide level: what the number means, and how far the real water strays from it',
  lede: 'A tide level is the height of the water above a fixed zero, and on US tide charts that zero is mean lower low water: the average of each day’s lowest tide. So a tide level of 5 ft means 5 ft above an average day’s low, and a negative tide level means the water is lower than that. The tide chart gives the predicted level. The sea does not always follow it: below, 22 NOAA gauges compare the real water level with the prediction for the last 7 days, refreshed every night.',
  places: (p) => GAUGES.includes(p.station.id),
  related: ['storm-tide-vs-storm-surge', 'rule-of-twelfths', 'what-causes-tides', 'spring-tide-vs-neap-tide'],
  levels: GAUGES,
  live: (k) => {
    const ws = GAUGES.map((id) => week(k, id));
    const ok = ws.filter((w) => !w.down);
    const down = ws.filter((w) => w.down);
    if (!ok.length) return `<p>NOAA’s water-level gauges did not answer during tonight’s build, so there is no comparison today. Each place page still has the predicted tide levels.</p>`;
    const higher = ok.filter((w) => w.mean > 0).length;
    const big = ok.reduce((a, b) => (b.up.o - b.up.p > a.up.o - a.up.p ? b : a));
    const low = ok.reduce((a, b) => (b.dn.o - b.dn.p < a.dn.o - a.dn.p ? b : a));
    const off = ok.reduce((a, b) => (Math.abs(b.mean) > Math.abs(a.mean) ? b : a));
    const steady = ok.reduce((a, b) => (Math.abs(b.mean) < Math.abs(a.mean) ? b : a));
    const pl = (w) => `<a href="${k.href(w.d.p.path)}">${k.esc(k.name(w.d.p))}</a>${k.dupNames.has(w.d.p.name) ? '' : `, ${w.d.p.state}`}`;
    const row = (w) => w.down
      ? `<tr><td>${pl(w)}<br><span class="small muted">${k.esc(w.d.p.station.name)}</span></td><td colspan="3" class="muted">Gauge sent no readings this week</td></tr>`
      : `<tr><td>${pl(w)}<br><span class="small muted"><a href="https://tidesandcurrents.noaa.gov/waterlevels.html?id=${w.id}" rel="noopener">${k.esc(w.d.p.station.name)}</a></span></td><td class="num"><b>${k.ft(w.last.o)}</b> real<br><span class="small muted">${k.ft(w.last.p)} predicted · ${k.esc(k.clock(w.last.t, w.d.p.zone))}</span></td><td class="num"><b>${sgn(w.mean)}</b><br><span class="small muted">above it ${Math.round(w.share * 100)}% of the time</span></td><td class="num">${sgn(w.up.o - w.up.p)}<br><span class="small muted">${k.esc(when(k, w.up, w.d.p.zone))}</span><br>${sgn(w.dn.o - w.dn.p)}<br><span class="small muted">${k.esc(when(k, w.dn, w.d.p.zone))}</span></td></tr>`;
    return `<h2>Real vs predicted tide level, last 7 days</h2>
<p>At <b>${higher} of ${ok.length}</b> gauges the real water ran above the predicted tide level on average this week. The biggest gap above the prediction was <b>${sgn(big.up.o - big.up.p)}</b> at ${pl(big)} (${k.esc(when(k, big.up, big.d.p.zone))}); the biggest below was <b>${sgn(low.dn.o - low.dn.p)}</b> at ${pl(low)} (${k.esc(when(k, low.dn, low.d.p.zone))}). ${pl(off)} sat furthest from its tide table all week, ${sgn(off.mean)} on average; ${pl(steady)} stayed closest, ${sgn(steady.mean)}.</p>
<div style="overflow-x:auto"><table><thead><tr><th>Place (NOAA gauge)</th><th class="num">Latest reading</th><th class="num">Average gap, 7 days</th><th class="num">Biggest gap above / below</th></tr></thead><tbody>${ws.map(row).join('')}</tbody></table></div>
<p class="small muted">Gap = measured water level minus NOAA’s predicted tide at the same 6-minute step; + means the water was higher than the tide chart said. Local time at each gauge. NOAA’s 6-minute readings are preliminary (not yet quality-checked). From the NOAA CO-OPS API, 7 days to the nightly build; the gauge name links to NOAA’s live page with today’s readings.${down.length ? ` ${down.length} gauge${down.length > 1 ? 's' : ''} sent no data this week.` : ''}</p>
<h2>This week at ${k.esc(k.name(off.d.p))}</h2>
${chart(k, off)}`;
  },
  sections: (k) => [
    { h: 'What a tide level is measured from', html: `<p>Every tide level in the US is a height above a datum, a zero line fixed for each tide station. NOAA’s tide tables, and the tables on this site, use <b>mean lower low water (MLLW)</b>: the average height of the lower of each day’s two low tides over the National Tidal Datum Epoch, NOAA’s reference period. Nautical charts use the same zero, so a charted depth plus the tide level is the water you have over the bottom.</p><p>Two other levels are worth knowing. <b>Mean higher high water (MHHW)</b> is the average of each day’s higher high tide. NOAA says high tide flooding generally starts when the water is about 1.5 ft above MHHW. And the tide level halfway between MLLW and MHHW is the diurnal tide level. Our <a href="${k.href('/how-tides-work/')}">how to read a tide chart</a> page walks through the heights on a real tide table.</p>`, id: 'datum' },
    { h: 'What a negative tide level means', html: `<p>A tide level below 0 ft, a “minus tide”, means the water is lower than an average day’s lowest tide. It happens every month around new and full moon, when the tide range is biggest (see <a href="${k.href('/guides/spring-tide-vs-neap-tide/')}">spring tide vs neap tide</a>). Minus tides are when tide pools and clam flats are most exposed: <a href="${k.href('/guides/tide-pools-near-me/')}">tide pools near me</a> and <a href="${k.href('/guides/clamming-tides/')}">clamming tides</a> list them by date. For a boater they mean less water than usual over shoals and ramps.</p>` },
    { h: 'Why the real water level differs from the tide chart', html: `<p>A tide chart is a prediction of the astronomical tide only: the part caused by the moon and sun. NOAA’s own answer to “how accurate are the tide predictions?” is that it cannot predict what wind, rain, freshwater runoff and other weather do to the water. Those are what the table above measures.</p><ul class="list"><li><b>Wind.</b> Wind blowing onshore or along a bay piles water up; offshore wind pushes it away. NOAA gives Baltimore, at the top of Chesapeake Bay, as an example where wind along the bay has put the water 1 to 2 ft above or below the prediction.</li><li><b>Shallow bays and small tides.</b> Where the tide range is small, weather can hide the tide altogether. NOAA’s example is Galveston, where weather can make the tide arrive an hour or more early or late.</li><li><b>Inland vs outer coast.</b> NOAA says predictions on the outer coast are more accurate than those up rivers and inside bays and estuaries.</li><li><b>Slow changes.</b> NOAA notes a seasonal cycle in mean sea level, highest in late summer and early fall on the East and Gulf coasts, and decades of sea level rise, which make the same predicted tide flood more often than it used to. These change slowly, so they show up as a gap that holds for days rather than hours.</li><li><b>Storms.</b> A storm’s surge adds to the tide; the sum is the storm tide. See <a href="${k.href('/guides/storm-tide-vs-storm-surge/')}">storm tide vs storm surge</a>.</li></ul>` },
    { h: 'How to use this when you plan', html: `<ol class="list"><li>Read the predicted levels on the <a href="${k.href('/tides-near-me/')}">tide table for your beach</a>: the time and height of each high and low.</li><li>Before you go, open the NOAA gauge nearest you (linked in the table above) and compare its measured line with the predicted one. If the water has been running 1 ft high, expect the low tide to be about 1 ft higher than printed: a −0.5 ft tide-pool low becomes a +0.5 ft one.</li><li>For high water, add the gap the same way, and check the NWS forecast for coastal flood alerts. During <a href="${k.href('/king-tides/')}">king tides</a> an extra foot matters most.</li><li>In a shallow bay, allow for the timing to shift too, not just the height.</li></ol>` },
  ],
  faq: (k) => [
    ['What does tide level mean?', 'It is the height of the water above a fixed zero at a tide station. In the US the zero is mean lower low water (MLLW), the average of each day’s lowest tide, so a tide level of 4 ft means 4 ft above an average day’s low.'],
    ['What does a negative tide level mean?', 'The water is lower than mean lower low water, the average daily lowest tide. Negative or “minus” tides come around new and full moon and are the best tides for tide pooling and clamming.'],
    ['Why is the water higher than the tide chart says?', 'Tide charts predict only the astronomical tide. Wind, air pressure, rain, river runoff, seasonal changes in sea level and storms all move the real water level, which NOAA measures at its gauges every 6 minutes.'],
    ['How accurate are tide predictions?', 'On the open coast they are usually close. NOAA says predictions inside bays, estuaries and rivers are less accurate, and gives examples: wind along Chesapeake Bay can put Baltimore 1 to 2 ft off, and weather can shift Galveston’s tide by an hour or more.'],
    ['Where can I see the tide level right now?', 'On the NOAA Tides & Currents water levels page for the nearest gauge, which plots the measured level against the prediction. The gauge names in the table on this page link straight to them.'],
  ],
  sources: [
    ['NOAA CO-OPS: frequently asked questions (accuracy of tide predictions; king tides)', 'https://tidesandcurrents.noaa.gov/faq.html'],
    ['NOAA CO-OPS: tidal datums (MLLW, MHHW)', 'https://tidesandcurrents.noaa.gov/datum_options.html'],
    ['NOAA CO-OPS: water levels, observed vs predicted (Boston example)', 'https://tidesandcurrents.noaa.gov/waterlevels.html?id=8443970'],
    ['NOAA CO-OPS data API (water_level and predictions products)', 'https://api.tidesandcurrents.noaa.gov/api/prod/'],
  ],
};
