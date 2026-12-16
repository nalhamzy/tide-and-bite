// Target: "minus tide" and "negative tide" (Keyword Planner US 100–1K each, 2026-12-16), with "lowest tide of the
// year" (100–1K) and the "when is the next negative low tide" search Google suggests. Each is below the 1K bar on its
// own; built as a live-data page with a clear gap (rule in BRIEF.md).
// Google results 2026-12-16 (US): a Quora thread, a winery called Minus Tide (4 of the top results), a Northwest
// Travel & Life feature, a Seaside, Oregon story from 2012, a "2026 minus tide schedule" on a retreat site. None
// defines the term from NOAA's datum and none lists the coming minus tides for many US places. Ours: every low tide
// below 0.0 ft in the next 60 days at all our place pages, by state, with the lowest, the lowest in daylight, the
// share near new or full moon, and the coming week's lowest daylight minus tides, rebuilt every night from NOAA.
// Facts checked 2026-12-16: NOAA CO-OPS datum page (MLLW = average lower low water of each tidal day over the National
// Tidal Datum Epoch; MLLW is the reference datum for predictions and nautical charting), CO-OPS glossary (the epoch
// is a specific 19-year cycle), NOAA Ocean Service tides tutorial (new/full moon: "very low, low tides", spring tides;
// perigee: above-average ranges), NOAA Ocean Service "spring and neap tides" (low tides a little lower than average),
// NWS sneaker waves page. Wind and pressure: see /guides/tide-level/ (NOAA CO-OPS FAQ cited there).
import { sunTimes, moonPhases } from '../astro.mjs';
import { localDate, localToUtc } from '../time.mjs';

const DAYS = 60;
const WEEK = 7;
const DAY = 864e5;
const NEAR_MOON = 3; // days either side of a new or full moon

/** Every low tide below 0.0 ft in the next DAYS days at every place, with daylight and the nearest new/full moon. */
function minus(k) {
  const t0 = k.all[0].today.start;
  const phases = moonPhases(t0 - 20 * DAY, t0 + (DAYS + 20) * DAY).filter((p) => p.quarter % 2 === 0);
  const sunCache = new Map();
  const rows = [];
  let lowsAll = 0;
  for (const d of k.all) {
    const { zone, lat, lon } = d.p;
    const start = d.today.start, end = start + DAYS * DAY;
    for (const e of d.ext) {
      if (e.type !== 'L' || e.t < start || e.t >= end) continue;
      lowsAll++;
      if (e.v >= 0) continue;
      const date = localDate(e.t, zone);
      const key = `${d.p.state}/${d.p.slug}|${date}`;
      if (!sunCache.has(key)) sunCache.set(key, sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon));
      const sun = sunCache.get(key);
      const light = sun.sunrise !== null && sun.sunset !== null && e.t >= sun.sunrise && e.t <= sun.sunset;
      const moon = phases.reduce((a, b) => (Math.abs(b.t - e.t) < Math.abs(a.t - e.t) ? b : a));
      rows.push({ d, e, date, light, moonDays: Math.abs(e.t - moon.t) / DAY });
    }
  }
  return { rows, lowsAll, t0 };
}

/** Rows grouped by state, in coast order of first appearance, with the counts and lowest lows. */
function byState(k, rows) {
  const states = new Map();
  for (const d of k.all) {
    if (!states.has(d.p.state)) states.set(d.p.state, { name: d.p.stateName, slug: d.p.stateSlug, places: 0, withMinus: new Set(), rows: [] });
    states.get(d.p.state).places++;
  }
  for (const r of rows) {
    const s = states.get(r.d.p.state);
    s.withMinus.add(r.d.p.path);
    s.rows.push(r);
  }
  return [...states.values()].map((s) => {
    const low = (list) => list.reduce((a, b) => (b.e.v < a.e.v ? b : a), list[0]);
    return { ...s, lowest: s.rows.length ? low(s.rows) : null, lowestLight: s.rows.some((r) => r.light) ? low(s.rows.filter((r) => r.light)) : null };
  });
}

const where = (k, r) => `<a href="${k.href(r.d.p.path)}">${k.esc(k.name(r.d.p))}</a>`;
const when = (k, r) => `<span style="white-space:nowrap">${k.esc(k.shortDate(r.date))} ${k.clock(r.e.t, r.d.p.zone)}</span>`;
const pct = (a, b) => (b ? Math.round((100 * a) / b) : 0);

function numbers(k) {
  const { rows, lowsAll, t0 } = minus(k);
  const places = new Set(rows.map((r) => r.d.p.path)).size;
  const lightPlaces = new Set(rows.filter((r) => r.light).map((r) => r.d.p.path)).size;
  const lowest = rows.reduce((a, b) => (b.e.v < a.e.v ? b : a), rows[0]);
  const nearMoon = rows.filter((r) => r.moonDays <= NEAR_MOON).length;
  const states = byState(k, rows);
  const none = states.filter((s) => !s.rows.length);
  const week = rows.filter((r) => r.light && r.e.t < r.d.today.start + WEEK * DAY);
  const seen = new Set();
  const weekBest = [...week].sort((a, b) => a.e.v - b.e.v).filter((r) => (seen.has(r.d.p.path) ? false : seen.add(r.d.p.path))).slice(0, 12);
  const deep = states.filter((x) => x.lowest).sort((a, b) => a.lowest.e.v - b.lowest.e.v).slice(0, 2).map((x) => x.name).join(' and ');
  return { rows, lowsAll, t0, places, lightPlaces, lowest, nearMoon, states, none, week, weekBest, deep, total: k.all.length };
}

export default {
  slug: 'minus-tide',
  kind: 'tides',
  published: '2026-12-16',
  nav: 'Minus tide (negative tide)',
  dek: 'What a minus tide is, and every minus tide of the next 60 days at our US places, by state, from NOAA.',
  title: 'Minus Tide: What It Is & the Next Minus Tides in the US',
  description: 'A minus tide is a low tide below 0.0 ft, the average lowest tide. See the next minus tides at US beach towns, by state, with daylight, from NOAA.',
  h1: 'Minus tide: what it means and when the next ones are',
  lede: 'A minus tide, or negative tide, is a low tide that drops below 0.0 feet on a tide table. Zero is not the sea floor: it is NOAA’s mean lower low water, the average of each day’s lowest tide, so a minus tide is simply lower than the usual low and uncovers shore that is normally under water. Below are the minus tides of the next 60 days at every US beach town on this site, by state, with the lowest ones and whether they come in daylight, rebuilt every night from NOAA predictions.',
  places: (p) => ['WA', 'OR', 'CA', 'AK', 'ME'].includes(p.state),
  related: ['tide-pools-near-me', 'clamming-tides', 'spring-tide-vs-neap-tide', 'tide-level'],
  live: (k) => {
    const n = numbers(k);
    const body = n.states.filter((s) => s.rows.length).map((s) => `<tr><td><a href="${k.href(`/tides/${s.slug}/`)}">${k.esc(s.name)}</a></td><td class="num">${s.withMinus.size} of ${s.places}</td><td><b>${k.ft(s.lowest.e.v)}</b> ${where(k, s.lowest)}<br><span class="small muted">${when(k, s.lowest)}${s.lowest.light ? '' : ', dark'}</span></td><td>${s.lowestLight ? `<b>${k.ft(s.lowestLight.e.v)}</b> ${where(k, s.lowestLight)}<br><span class="small muted">${when(k, s.lowestLight)}</span>` : '<span class="muted">none in daylight</span>'}</td></tr>`).join('');
    const week = n.weekBest.map((r) => `<tr><td>${where(k, r)}${k.dupNames.has(r.d.p.name) ? '' : `, ${r.d.p.state}`}</td><td>${when(k, r)}</td><td class="num"><b>${k.ft(r.e.v)}</b></td></tr>`).join('');
    return `<h2>Minus tides in the next ${DAYS} days</h2>
<p>Of the ${n.total} places on this site, <b>${n.places}</b> have at least one minus tide in the next ${DAYS} days, and ${n.lightPlaces} have one between sunrise and sunset. In all that is ${n.rows.length} minus tides out of ${n.lowsAll} low tides (${pct(n.rows.length, n.lowsAll)}%). The lowest is <b>${k.ft(n.lowest.e.v)}</b> at ${where(k, n.lowest)}${k.dupNames.has(n.lowest.d.p.name) ? '' : `, ${n.lowest.d.p.state}`}, on ${when(k, n.lowest)}${n.lowest.light ? '' : ', in the dark'}. ${pct(n.nearMoon, n.rows.length)}% of the minus tides fall within ${NEAR_MOON} days of a new or full moon.</p>
<div style="overflow-x:auto"><table><thead><tr><th>State</th><th class="num">Places with a minus tide</th><th>Lowest</th><th>Lowest in daylight</th></tr></thead><tbody>${body}</tbody></table></div>
${n.none.length ? `<p>No minus tide in the next ${DAYS} days at any of our places in ${n.none.map((s) => `<a href="${k.href(`/tides/${s.slug}/`)}">${k.esc(s.name)}</a>`).join(', ')}.</p>` : ''}
<h2>The lowest daylight minus tides this week</h2>
${week ? `<div style="overflow-x:auto"><table><thead><tr><th>Place</th><th>Low tide</th><th class="num">Height</th></tr></thead><tbody>${week}</tbody></table></div>
<p class="small muted">The lowest daylight minus tide at each place in the next ${WEEK} days, lowest first, up to 12 places.</p>` : `<p>No minus tide falls in daylight at any of our places in the next ${WEEK} days.</p>`}
<p class="small muted">Heights in feet above mean lower low water (MLLW); times are local at each place. “Dark” means the low tide comes before sunrise or after sunset. From NOAA tide predictions for the station on each place page; computed ${k.esc(k.longDate(k.day))}, rebuilt every night. Predictions only: wind and air pressure can make the real water higher or lower. Not for navigation.</p>`;
  },
  sections: (k) => {
    const n = numbers(k);
    return [
      { h: 'What “minus tide” means', html: `<p>Tide tables in the US measure height from a line called <b>mean lower low water</b> (MLLW). Most coasts get two low tides a day; NOAA takes the lower of the two on each tidal day and averages them over the National Tidal Datum Epoch, a fixed 19-year cycle, so every station shares one reference. NOAA uses MLLW as the zero for its tide predictions and for nautical charts.</p>
<p>Because zero is an average of the daily lowest tides, plenty of low tides fall below it. Those are printed with a minus sign: −1.2 ft means the water is predicted to be 1.2 feet below the average lowest tide. “Minus tide” and “negative tide” are the same thing. A minus tide is not dangerous or unusual in itself: it is the extra stretch of beach, rock and mudflat it uncovers that people plan around.</p>` },
      { h: 'Why minus tides happen', html: `<p>NOAA’s tides tutorial explains it with the moon and sun. At new and full moon they line up, and the sun’s tide adds to the moon’s, “creating extra-high high tides, and very low, low tides”: spring tides, which come twice a month. When the moon is at perigee, closest to Earth, the range is bigger again. That is why minus tides come in runs of a few days, and why the same days often bring the highest <a href="/king-tides/">king tides</a>. In tonight’s data, ${pct(n.nearMoon, n.rows.length)}% of the minus tides in the next ${DAYS} days fall within ${NEAR_MOON} days of a new or full moon. Our <a href="/guides/spring-tide-vs-neap-tide/">spring tide vs neap tide</a> guide shows the cycle at one place over 30 days. The deepest minus tides come where the tide range is biggest, which is why ${k.esc(n.deep)} have the lowest minus tides in the table above; see <a href="/guides/highest-tides-in-the-us/">the highest tides in the US</a>.</p>
<p>The time of day matters as much as the height. A minus tide at 2 a.m. uncovers the same shore as one at noon, but only one is any use for tide pooling or clamming, so the table above shows the lowest minus tide in daylight next to the lowest overall. On many coasts the lowest lows of the season fall at night for part of the year; the counts above show how it stands for the next ${DAYS} days.</p>` },
      { h: 'Predicted vs real', html: `<p>Every number here is an astronomical prediction. A strong offshore wind or high air pressure can hold the water lower than the table says; an onshore wind or a storm can keep a predicted minus tide from showing at all. Our <a href="/guides/tide-level/">tide level</a> guide compares NOAA’s predictions with the water its gauges really measured over the last 7 days, and the gap is often several tenths of a foot.</p>` },
      { h: 'Using a minus tide safely', html: `<p>Minus tides are the best days for <a href="/guides/tide-pools-near-me/">tide pools</a> and for <a href="/guides/clamming-tides/">clamming</a>. Clamming has its own seasons and licences, set by each state: follow the state agency linked from the clamming guide. Plan to be on the lowest part of the shore for an hour or so either side of the low, and keep track of the time: the tide turns and comes back in. The National Weather Service warns that sneaker waves can run far up a beach without warning, so never turn your back on the ocean. For the exact time at your beach, open its place page from <a href="/tides-near-me/">tides near me</a>: the 7-day table lists every low tide with its height.</p>` },
    ];
  },
  faq: (k) => {
    const n = numbers(k);
    return [
      ['What is a minus tide?', 'A minus tide, or negative tide, is a low tide below 0.0 ft on a US tide table. Zero is mean lower low water, the average of each day’s lowest tide, so a minus tide is lower than the usual low and uncovers more of the shore.'],
      ['Is a negative tide the same as a minus tide?', 'Yes. Both mean a low tide predicted below 0.0 ft, the mean lower low water line NOAA uses as zero for its predictions and charts.'],
      ['When is the next minus tide?', `It depends on the place. In the next ${DAYS} days, ${n.places} of the ${n.total} places on this site have at least one, and ${n.lightPlaces} have one in daylight; the tables on this page list the lowest by state and the lowest daylight ones this week.`],
      ['How low can a minus tide go?', `In tonight’s data the lowest in the next ${DAYS} days is ${k.ft(n.lowest.e.v)} at ${k.name(n.lowest.d.p)}${k.dupNames.has(n.lowest.d.p.name) ? '' : `, ${n.lowest.d.p.state}`}, on ${k.shortDate(n.lowest.date)}. The deepest minus tides come where the tide range is biggest: in the next ${DAYS} days, ${n.deep}.`],
      ['Why do minus tides happen?', 'Mostly around new and full moon, when the sun’s tide adds to the moon’s and NOAA says the result is extra-high high tides and very low low tides (spring tides). When the moon is also at perigee, closest to Earth, the range is bigger still.'],
    ];
  },
  sources: [
    ['NOAA CO-OPS: tidal datums (MLLW, reference datum for predictions and charts)', 'https://tidesandcurrents.noaa.gov/datum_options.html'],
    ['NOAA CO-OPS glossary: National Tidal Datum Epoch', 'https://tidesandcurrents.noaa.gov/glossary.html'],
    ['NOAA Ocean Service tides tutorial: variations (spring tides, perigee)', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides06_variations.html'],
    ['NOAA Ocean Service: what are spring and neap tides?', 'https://oceanservice.noaa.gov/facts/springtide.html'],
    ['National Weather Service: sneaker waves', 'https://www.weather.gov/safety/sneaker-waves'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
