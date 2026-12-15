// Target: "ebb tide" (KP US 1K–10K) and "flow tide" (KP US 1K–10K), Keyword Planner discover pull 2026-12-12.
// Ranking pages are dictionary entries and short explainers. Ours: a labelled diagram of today's tide at Bar Harbor
// (flood, ebb, high and low water, range, the MLLW zero line) drawn from tonight's NOAA predictions, and how long
// the flood and the ebb really last at 8 US places over the next 30 days.
// Facts checked 2026-12-12: NOAA CO-OPS glossary (ebb current, flood current, slack water, range of tide, tide),
// NOAA datum definitions (MLLW, MHHW, NTDE 1983–2001), NOAA currents tutorial, Wiktionary "flow" (tide sense).
import { midnight, addDays } from '../time.mjs';

const DAYS = 30;
const DIAGRAM = 'ME/bar-harbor';
const SAMPLES = ['ME/bar-harbor', 'CA/san-francisco', 'SC/charleston', 'GA/savannah', 'FL/miami-beach', 'TX/galveston', 'OR/astoria', 'AK/anchorage'];

/** Average length of the rise (low to high) and the fall (high to low) over the next DAYS days. */
export function riseFall(ext) {
  const up = [], down = [];
  for (let i = 1; i < ext.length; i++) (ext[i].type === 'H' ? up : down).push(ext[i].t - ext[i - 1].t);
  const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  return { rise: avg(up), fall: avg(down) };
}
const hm = (ms) => { const m = Math.round(ms / 6e4); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };

/** Today's curve at one place as an SVG with the flood and ebb stretches shaded and labelled. */
function diagram(k, d) {
  const W = 720, H = 250, X0 = 10, X1 = 710, TOP = 30, BOT = 196;
  const z = d.p.zone, start = d.today.start, end = d.today.end;
  const pts = d.points.filter((p) => p.t >= start && p.t <= end);
  const vs = pts.map((p) => p.v);
  let lo = Math.min(0, ...vs), hi = Math.max(...vs);
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const x = (t) => X0 + ((t - start) / (end - start)) * (X1 - X0);
  const y = (v) => BOT - ((v - lo) / (hi - lo)) * (BOT - TOP);
  const f = (n) => n.toFixed(1);
  const ext = d.ext.filter((e) => e.t > start - 13 * 36e5 && e.t < end + 13 * 36e5);
  const bands = [];
  for (let i = 1; i < ext.length; i++) {
    const a = Math.max(ext[i - 1].t, start), b = Math.min(ext[i].t, end);
    if (b <= a) continue;
    const seg = pts.filter((p) => p.t >= a && p.t <= b);
    if (seg.length < 2) continue;
    const rising = ext[i].type === 'H';
    const path = `M${f(x(seg[0].t))},${f(y(lo))}${seg.map((p) => `L${f(x(p.t))},${f(y(p.v))}`).join('')}L${f(x(seg.at(-1).t))},${f(y(lo))}Z`;
    const mid = (x(a) + x(b)) / 2;
    bands.push(`<path d="${path}" style="fill:var(${rising ? '--sea' : '--warm'});opacity:.22"/>${b - a > 2.5 * 36e5 ? `<text x="${f(mid)}" y="${f(BOT - 8)}" text-anchor="middle" style="fill:var(${rising ? '--sea' : '--warm'});font-weight:700">${rising ? 'Flood ↑' : 'Ebb ↓'}</text>` : ''}`);
  }
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${f(x(p.t))},${f(y(p.v))}`).join('');
  const today = ext.filter((e) => e.t >= start && e.t < end);
  const dots = today.map((e) => {
    const cx = x(e.t), cy = y(e.v), anchor = cx < 70 ? 'start' : cx > W - 70 ? 'end' : 'middle';
    return `<circle class="ext" cx="${f(cx)}" cy="${f(cy)}" r="5"/><text class="lbl" x="${f(cx)}" y="${f(e.type === 'H' ? cy - 11 : Math.min(cy + 20, BOT - 24))}" text-anchor="${anchor}">${e.type === 'H' ? 'High' : 'Low'} ${k.esc(k.clock(e.t, z))}</text>`;
  }).join('');
  // Range: the biggest low-to-high or high-to-low swing that ends today.
  let sw = null;
  for (let i = 1; i < ext.length; i++) if (ext[i].t >= start && ext[i].t < end && ext[i - 1].t >= start) { const r = Math.abs(ext[i].v - ext[i - 1].v); if (!sw || r > sw.r) sw = { r, a: ext[i - 1], b: ext[i] }; }
  const rangeEl = sw ? (() => {
    const hiE = sw.a.type === 'H' ? sw.a : sw.b, loE = sw.a.type === 'L' ? sw.a : sw.b;
    const rx = x(sw.b.t) + (x(sw.b.t) > W - 90 ? -40 : 40);
    return `<line x1="${f(x(loE.t))}" x2="${f(rx)}" y1="${f(y(loE.v))}" y2="${f(y(loE.v))}" style="stroke:var(--muted);stroke-dasharray:4 3"/><line x1="${f(x(hiE.t))}" x2="${f(rx)}" y1="${f(y(hiE.v))}" y2="${f(y(hiE.v))}" style="stroke:var(--muted);stroke-dasharray:4 3"/><line x1="${f(rx)}" x2="${f(rx)}" y1="${f(y(hiE.v))}" y2="${f(y(loE.v))}" style="stroke:var(--ink);stroke-width:1.5"/><text x="${f(rx + (rx > W - 90 ? -6 : 6))}" y="${f((y(hiE.v) + y(loE.v)) / 2)}" text-anchor="${rx > W - 90 ? 'end' : 'start'}" class="lbl">range ${k.esc(k.ft(sw.r))}</text>`;
  })() : '';
  const zero = `<line x1="${X0}" x2="${X1}" y1="${f(y(0))}" y2="${f(y(0))}" style="stroke:var(--ink);stroke-width:1"/><text x="${X0 + 4}" y="${f(y(0) - 5)}">0 ft = MLLW</text>`;
  const ticks = [0, 6, 12, 18].map((h) => { const t = start + ((end - start) * h) / 24; return `<text x="${f(x(t) + 3)}" y="${H - 8}">${['12 am', '6 am', '12 pm', '6 pm'][h / 6]}</text>`; }).join('');
  return `<figure class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Today's tide at ${k.esc(k.name(d.p))}: rising stretches labelled flood, falling stretches labelled ebb, with high and low tide times, the range and the MLLW zero line">${bands.join('')}${zero}<path class="line" d="${line}"/>${rangeEl}${dots}${ticks}</svg>
<figcaption>Today at <a href="${k.href(d.p.path)}">${k.esc(k.name(d.p))}</a>, ${k.esc(k.longDate(d.day))}: flood (rising) in blue, ebb (falling) in orange. Heights in feet above mean lower low water (MLLW). High and low times and heights are NOAA’s; ${d.curveFrom === 'noaa' ? 'the curve is NOAA’s 30-minute prediction' : 'the curve between them is the standard half-cosine shape'}.</figcaption></figure>`;
}

function durations(k) {
  return SAMPLES.map((key) => {
    const d = k.get(key);
    const t0 = midnight(d.day, d.p.zone), t1 = midnight(addDays(d.day, DAYS), d.p.zone);
    const ext = d.ext.filter((e) => e.t >= t0 && e.t < t1);
    return { d, ...riseFall(ext) };
  });
}

export default {
  slug: 'ebb-and-flood-tide',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'Ebb and flood tide',
  dek: 'Ebb, flood, flow, slack, range and MLLW on one labelled chart of today’s tide, plus how long the ebb and flood really last.',
  title: 'Ebb Tide vs Flood (Flow) Tide: Terms on a Real Tide Chart',
  description: 'Ebb tide, flood or flow tide, slack, range and MLLW explained on a labelled chart of today’s tide, with how long the ebb and flood last at 8 US places.',
  h1: 'Ebb tide and flood tide, on a real tide chart',
  lede: 'An ebb tide is the falling tide, when the water drops from high toward low; a flood tide, also called a flow tide, is the rising tide, from low toward high. The chart below labels both on today’s tide at Bar Harbor, Maine, with the other words you meet on a tide chart: high and low water, slack, range and MLLW. Then a table shows how long the flood and the ebb really last at eight US places over the next 30 days, from NOAA predictions.',
  places: (p) => SAMPLES.includes(`${p.state}/${p.slug}`),
  related: ['slack-tide', 'rule-of-twelfths', 'spring-tide-vs-neap-tide'],
  live: (k) => {
    const rows = durations(k);
    const longerEbb = rows.filter((r) => r.fall > r.rise + 10 * 6e4).length;
    const longerFlood = rows.filter((r) => r.rise > r.fall + 10 * 6e4).length;
    return `<h2>Today’s tide, labelled</h2>
${diagram(k, k.get(DIAGRAM))}
<h2>How long the flood and the ebb last</h2>
<p>Over the next ${DAYS} days, the ebb lasts more than 10 minutes longer than the flood on average at ${longerEbb} of ${rows.length} places, and the flood lasts longer at ${longerFlood}.</p>
<table><thead><tr><th>Place</th><th class="num">Flood (rising)</th><th class="num">Ebb (falling)</th></tr></thead><tbody>${rows.map((r) => `<tr><td><a href="${k.href(r.d.p.path)}">${k.esc(k.name(r.d.p))}</a>${k.dupNames.has(r.d.p.name) ? '' : `, ${r.d.p.state}`}<br><span class="small muted">${k.esc(r.d.p.station.name)}</span></td><td class="num">${hm(r.rise)}</td><td class="num">${hm(r.fall)}</td></tr>`).join('')}</tbody></table>
<p class="small muted">Average time from each low to the next high (flood) and from each high to the next low (ebb), from NOAA’s high and low predictions for the station on each place page; computed ${k.esc(k.longDate(k.day))}, rebuilt every night.</p>`;
  },
  sections: (k) => {
    const rows = durations(k);
    const semi = rows.filter((r) => r.rise < 9 * 36e5 && r.fall < 9 * 36e5);
    const ast = semi.reduce((a, b) => (Math.abs(b.rise - b.fall) > Math.abs(a.rise - a.fall) ? b : a));
    return [
      { h: 'Ebb tide', html: `<p>The ebb is the falling half of the tide, from high water down to low water. Strictly, NOAA uses ebb for the current: its glossary defines an ebb current as the movement of a tidal current away from shore or down a tidal river or estuary. On a beach, though, “ebb tide” simply means the tide is going out: the water’s edge moves down the sand and more of the shore is uncovered.</p>` },
      { h: 'Flood tide, or flow tide', html: `<p>The flood is the rising half, from low water up to high water. NOAA’s glossary defines a flood current as the movement of a tidal current toward the shore or up a tidal river or estuary. “Flow” is an older word for the same thing: Wiktionary gives the tide sense of flow as the rising movement of the tide, with ebb as its opposite. A flow tide and a flood tide are the same tide.</p>` },
      { h: 'High water, low water and slack', html: `<p>High and low water are the turning points of the height: the dots on the chart. Our place pages give their times and heights for every day. Slack water is about the current, not the height: NOAA defines it as the moment when a tidal current’s speed is near zero as it changes direction, and its timing relative to high and low water varies by place. At some inlets slack comes an hour or two after the turn of the height; see <a href="/guides/slack-tide/">slack tide</a>.</p>` },
      { h: 'Range', html: `<p>NOAA defines the range of tide as the difference in height between consecutive high and low waters: the vertical arrow on the chart. It changes through the month, bigger around new and full moon and smaller at the quarter moons (<a href="/guides/spring-tide-vs-neap-tide/">spring and neap tides</a>), and it changes hugely from place to place: see <a href="/guides/highest-tides-in-the-us/">the highest tides in the US</a>.</p>` },
      { h: 'MLLW: why a tide can be negative', html: `<p>Tide heights are measured from a datum, a fixed reference level. US tide tables, including ours, use mean lower low water (MLLW): in NOAA’s definition, the average of the lower low water height of each tidal day over the National Tidal Datum Epoch, the official 19-year period, currently 1983 through 2001. Zero on the chart is that average. Any low tide lower than the average lower low comes out negative: a minus tide, the best kind for <a href="/guides/tide-pools-near-me/">tide pooling</a> and <a href="/guides/clamming-tides/">clamming</a>.</p>` },
      { h: 'Why the ebb and flood are not always equal', html: `<p>NOAA puts the lunar day at 24 hours 50 minutes, so on a coast with two tides a day an even split would give about 6 hours 12 minutes each for the rise and the fall. The table shows that real places drift from that. At ${k.esc(k.name(ast.d.p))}, ${ast.d.p.state}, the flood averages ${hm(ast.rise)} and the ebb ${hm(ast.fall)} over the next ${DAYS} days. On coasts with one tide a day, like parts of the Gulf of Mexico, a rise or fall can last much longer. NOAA’s tides tutorial explains that the shape of bays and estuaries changes the tide; for how much later the tide runs behind a beach, see <a href="/guides/beach-vs-bay-tides/">beach vs bay tides</a>. An uneven rise and fall is also where the <a href="/guides/rule-of-twelfths/">rule of twelfths</a>, the sailor’s shortcut for the height between high and low, goes most wrong.</p>` },
    ];
  },
  faq: (k) => {
    const bh = durations(k).find((r) => r.d.p.slug === 'bar-harbor');
    return [
      ['What is an ebb tide?', 'An ebb tide is the falling tide, when the water goes down from high tide toward low tide. NOAA uses “ebb” for the tidal current running away from shore or down a river or estuary.'],
      ['What is a flow tide?', 'A flow tide is the rising tide, the same as a flood tide: the water comes up from low toward high. Flow is the older word; its opposite is ebb.'],
      ['Is high tide the same as flood tide?', 'No. Flood tide is the whole rising stretch; high tide is the moment it stops rising and turns. After high tide the ebb begins.'],
      ['How long does an ebb tide last?', `On a coast with two tides a day, about 6 hours on average, but it varies by place. At Bar Harbor, Maine, the ebb averages ${hm(bh.fall)} and the flood ${hm(bh.rise)} over the next ${DAYS} days, from NOAA predictions.`],
      ['What does MLLW mean on a tide chart?', 'Mean lower low water: the average height of the lower of each day’s low tides over NOAA’s 19-year datum period (1983–2001). It is zero on US tide charts, so a low tide below that average shows as a negative number.'],
    ];
  },
  sources: [
    ['NOAA CO-OPS glossary: ebb current, flood current, slack water, range of tide', 'https://tidesandcurrents.noaa.gov/glossary.html'],
    ['NOAA CO-OPS: tidal datum definitions (MLLW, MHHW, NTDE)', 'https://tidesandcurrents.noaa.gov/datum_options.html'],
    ['NOAA Ocean Service: currents tutorial, tidal currents', 'https://oceanservice.noaa.gov/education/tutorial_currents/02tidal1.html'],
    ['NOAA Ocean Service: tides tutorial, the lunar day', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides05_lunarday.html'],
    ['NOAA Ocean Service: tides tutorial, what affects tides besides the sun and moon', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides08_othereffects.html'],
    ['Wiktionary: flow (noun, the rising movement of the tide)', 'https://en.wiktionary.org/wiki/flow'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
