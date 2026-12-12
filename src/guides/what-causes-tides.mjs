// Target: "what causes tides" (Keyword Planner US 1K–10K, measured 2026-12-12 by the main session).
// Bands: ops/growth/tide-and-bite-seo/keyword-map.md in the studio repo. /how-tides-work/ now points here for the
// causes and keeps "how to read a tide chart" as its own subject, so the two pages don't compete.
// Google results 2026-12-12 (US, web search): NOAA Ocean Service tutorial, NOAA SciJinks, timeanddate, Universe
// Today, National Geographic Education, Live Science, LINZ, NASA, Met Office. All explain the moon's pull with a
// diagram; none shows the result on real coasts. Ours: the same explanation checked against NOAA, with live worked
// examples from the nightly NOAA predictions for our 292 places: the measured 50-minute daily delay, how many places
// get one tide a day vs two (and where), the biggest and smallest ranges, and this month's spring and neap dates.
// Facts checked 2026-12-12 on NOAA Ocean Service tides tutorial pages (see sources).
import { moonPhases } from '../astro.mjs';
import { addDays, localDate } from '../time.mjs';

const H = 36e5, DAY = 24 * H;
const DAYS = 30;
const ET = 'America/New_York';

/** Per local day over the window: the highs and lows of that day. */
function daysOf(d) {
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const es = d.ext.filter((e) => e.stamp.startsWith(date));
    out.push({ date, hs: es.filter((e) => e.type === 'H'), ls: es.filter((e) => e.type === 'L') });
  }
  return out;
}

/** A simple, measured tide type: share of days with one high, and how unequal the two highs are. */
function tideType(d) {
  const ds = daysOf(d).filter((x) => x.hs.length && x.ls.length);
  const one = ds.filter((x) => x.hs.length === 1).length / ds.length;
  const two = ds.filter((x) => x.hs.length === 2);
  const range = ds.reduce((s, x) => s + Math.max(...x.hs.map((e) => e.v)) - Math.min(...x.ls.map((e) => e.v)), 0) / ds.length;
  const ineq = two.length ? two.reduce((s, x) => s + Math.abs(x.hs[0].v - x.hs[1].v), 0) / two.length : 0;
  const kind = one >= 0.5 ? 'diurnal' : ineq / range >= 0.25 ? 'mixed' : 'semidiurnal';
  return { kind, one, range, ineq };
}

/** Mean time from one high tide to the next over the window, in minutes. */
function highGap(d) {
  const hs = d.ext.filter((e) => e.type === 'H' && e.t >= Date.parse(`${d.day}T00:00:00Z`) && e.t < Date.parse(`${d.day}T00:00:00Z`) + DAYS * DAY);
  const gaps = hs.slice(1).map((e, i) => (e.t - hs[i].t) / 6e4);
  return gaps.reduce((s, v) => s + v, 0) / gaps.length;
}

const STATE_NAMES = { FL: 'Florida', AL: 'Alabama', MS: 'Mississippi', LA: 'Louisiana', TX: 'Texas', AK: 'Alaska', PR: 'Puerto Rico', VI: 'the US Virgin Islands', HI: 'Hawaii', CA: 'California', OR: 'Oregon', WA: 'Washington' };
const hm = (min) => `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')} min`;
const KIND = { semidiurnal: 'Two highs a day, nearly equal', mixed: 'Two highs a day, unequal', diurnal: 'One high a day on most days' };
const EXAMPLES = ['SC/myrtle-beach', 'CA/la-jolla', 'FL/pensacola-beach'];

export default {
  slug: 'what-causes-tides',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'What causes tides',
  dek: 'The moon, the sun and the shape of the coast, with this month’s numbers from 292 US places.',
  title: 'What Causes Tides? The Moon, the Sun and Your Coastline',
  description: 'What causes tides, in plain words checked against NOAA: the moon, the sun and the shape of the coast, with live examples from 292 US places, nightly.',
  h1: 'What causes tides? The moon, the sun and the shape of the coast',
  lede: 'Tides are caused mainly by the moon’s gravity, with help from the sun: their pull makes the ocean bulge, and the Earth turns underneath the bulges, so most beaches get two high tides and two low tides a day. The shape of the coast then decides how big and how regular they are where you stand. Below is the explanation in plain words, checked against NOAA, with this month’s real numbers from the NOAA predictions behind our 292 US place pages.',
  places: (p) => EXAMPLES.includes(`${p.state}/${p.slug}`),
  related: ['spring-tide-vs-neap-tide', 'beach-vs-bay-tides'],
  live: (k) => {
    const all = k.all.map((d) => ({ d, t: tideType(d) }));
    const count = (kind) => all.filter((x) => x.t.kind === kind);
    const di = count('diurnal');
    const diStates = [...new Set(di.map((x) => x.d.p.state))];
    const ex = EXAMPLES.map((key) => ({ d: k.get(key), t: tideType(k.get(key)) }));
    const mb = k.get('SC/myrtle-beach');
    const gap = highGap(mb);
    const byRange = all.slice().sort((a, b) => b.t.range - a.t.range);
    const place = (x) => `<a href="${k.href(x.d.p.path)}">${k.esc(k.name(x.d.p))}</a>${k.dupNames.has(x.d.p.name) ? '' : `, ${x.d.p.state}`}`;
    const from = k.built - DAY;
    const phases = moonPhases(from, from + 31 * DAY);
    return `<h2>This month on the US coast</h2>
<p><b>High tide comes about 50 minutes later each day.</b> At <a href="${k.href(mb.p.path)}">Myrtle Beach</a>, the average gap from one high tide to the next over the next ${DAYS} days is <b>${hm(gap)}</b>, so two highs take ${hm(2 * gap)}, ${Math.round(2 * gap - 1440)} minutes more than a day.</p>
<p><b>Most places get two tides a day, but not all.</b> Of our ${all.length} places, ${count('semidiurnal').length} get two nearly equal highs a day, ${count('mixed').length} get two clearly unequal highs, and ${di.length} get only one high tide on most days${diStates.length ? `, all in ${k.esc(diStates.map((st) => STATE_NAMES[st] ?? st).join(', '))}` : ''}.</p>
<table><thead><tr><th>Example</th><th>Pattern, next ${DAYS} days</th><th class="num">Average daily range</th></tr></thead><tbody>${ex.map((x) => `<tr><td>${place(x)}</td><td>${KIND[x.t.kind]}<br><span class="small muted">${x.t.kind === 'diurnal' ? `one high on ${Math.round(x.t.one * 100)}% of days` : x.t.kind === 'mixed' ? `the two highs differ by ${k.ft(x.t.ineq)} on average` : `the two highs differ by ${k.ft(x.t.ineq)} on average`}</span></td><td class="num">${k.ft(x.t.range)}</td></tr>`).join('')}</tbody></table>
<p><b>The coast sets the size.</b> The biggest average daily ranges among our places: ${byRange.slice(0, 3).map((x) => `${place(x)} ${k.ft(x.t.range)}`).join('; ')}. The smallest: ${byRange.slice(-3).reverse().map((x) => `${place(x)} ${k.ft(x.t.range)} <span class="small muted">(${k.esc(x.d.p.station.name)})</span>`).join('; ')}. The smallest are mostly gauges inside bays, sounds and lakes, where, as NOAA explains below, narrow inlets and shallow water damp the tide.</p>
<p><b>The sun and moon set the rhythm.</b> ${phases.map((p) => `${k.esc(p.name)} ${k.esc(k.shortDate(localDate(p.t, ET)))}`).join(' · ')} (Eastern dates). The biggest ranges of the month follow the new and full moon by a day or two; see <a href="/guides/spring-tide-vs-neap-tide/">spring vs neap tides</a> for the dates and ranges.</p>
<p class="small muted">“Average daily range” = each local day’s highest high minus its lowest low, averaged over the next ${DAYS} days. Patterns are our own simple measure of those days, not NOAA’s formal classification. From NOAA’s high and low predictions for the station on each place page; computed ${k.esc(k.longDate(k.day))}, rebuilt every night.</p>`;
  },
  sections: [
    { h: 'The moon does most of the work', html: `<p>NOAA calls gravity one of the major forces that create tides. The moon’s pull is strongest on the side of the Earth facing it and weakest on the far side. On the near side the water is pulled toward the moon; on the far side, NOAA explains, inertia wins and the water bulges away from it. So there are two bulges, both lined up with the moon. As the Earth spins, a beach passes through both bulges, which is why most coasts get two high tides and two low tides a day.</p>
<p>The moon also moves along its orbit in the same direction the Earth turns. NOAA puts the lunar day, the time for a spot on Earth to come back under the moon, at 24 hours and 50 minutes. That is why high tide comes about 50 minutes later each day, as the Myrtle Beach numbers above show.</p>` },
    { h: 'The sun helps, at about half strength', html: `<p>The sun is far more massive than the moon but also far more distant, and NOAA says that leaves its tide-raising force at about half the moon’s. When the sun and moon line up, at new and full moon, their pulls add up and the range is bigger: <a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>. At the quarter moons they pull at right angles and the range shrinks: neap tides. When a new or full moon also falls near the moon’s closest approach, the highest of all come, the <a href="/king-tides/">king tides</a>.</p>` },
    { h: 'Why one tide a day in the Gulf, and two elsewhere', html: `<p>If the Earth were all ocean, every beach would get the same two-bulge pattern. The continents get in the way, so the tide behaves differently in each ocean basin. NOAA describes three patterns in the US: two nearly equal highs and lows a day, typical of the East Coast (semidiurnal); two highs and lows of different heights, typical of the West Coast (mixed semidiurnal); and only one high and one low a day in parts of the Gulf of Mexico (diurnal). The table above counts how many of our places fall into each this month.</p>` },
    { h: 'Why the range is huge in some towns and tiny in others', html: `<p>NOAA says the shape of the shoreline, and of bays and estuaries, can magnify the tide, while narrow inlets and shallow water can damp it. Funnel-shaped bays make the biggest tides: the Bay of Fundy, in Canada between New Brunswick and Nova Scotia, has the highest in the world, over 15 meters (about 50 feet); for the US, see <a href="/guides/highest-tides-in-the-us/">the highest tides in the US</a>. Islands in the middle of the ocean, far from any continent, usually see a meter or less. That is why each of our place pages names its NOAA station and how far away it is: a tide gauge inside a bay can be hours and feet off from the open beach (<a href="/guides/beach-vs-bay-tides/">beach vs bay tides</a> measures the gap at 12 towns).</p>` },
    { h: 'Weather moves the water too', html: `<p>The tide tables are astronomical predictions. NOAA notes that strong offshore winds can push water away from the coast and lower the tide, onshore winds can pile water up against it, and high air pressure can lower sea level. On a stormy day the real water level can be a foot or more off the prediction, so tide data is never a substitute for checking conditions. Not for navigation.</p>
<p>To read the numbers for your own beach, start at <a href="/tides-near-me/">tides near me</a>, and see <a href="/how-tides-work/">how to read a tide chart</a>.</p>` },
  ],
  faq: [
    ['What causes tides?', 'Mainly the moon’s gravity, with the sun adding about half as much pull. Together they stretch the ocean into two bulges, and the Earth turns through them, so most coasts get two high tides and two low tides a day. The shape of the coast decides how big they are.'],
    ['Why are there two high tides a day?', 'The moon’s pull makes two bulges of water, one facing the moon and one on the far side of the Earth. A beach passes through both as the Earth turns, so it gets two high tides about 12 hours and 25 minutes apart.'],
    ['Why does high tide come about 50 minutes later each day?', 'The moon moves along its orbit in the same direction the Earth spins, so it takes 24 hours and 50 minutes, a lunar day, for a spot on Earth to come back under the moon.'],
    ['Does the sun cause tides?', 'Yes, but NOAA says its tide-raising force is only about half the moon’s, because it is so much farther away. When the sun and moon line up at new and full moon, the tides are bigger: spring tides.'],
    ['Why does the Gulf of Mexico have only one tide a day?', 'Continents block the tide bulges from moving freely around the globe, so each ocean basin develops its own pattern. NOAA says parts of the Gulf of Mexico get only one high and one low tide a day.'],
    ['Where are the biggest tides in the world?', 'NOAA says the Bay of Fundy, in Canada between New Brunswick and Nova Scotia, has the highest tides in the world, over 15 meters. Its funnel shape magnifies the tide.'],
  ],
  sources: [
    ['NOAA Ocean Service: tides tutorial, what causes tides (gravity, the sun at about half)', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html'],
    ['NOAA Ocean Service: tides tutorial, gravity, inertia and the two bulges', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides03_gravity.html'],
    ['NOAA JetStream: tides (the tidal force)', 'https://www.noaa.gov/jetstream/ocean/tides'],
    ['NOAA Ocean Service: tides tutorial, the lunar day', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides05_lunarday.html'],
    ['NOAA Ocean Service: tides tutorial, types and causes of tidal cycles', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides07_cycles.html'],
    ['NOAA Ocean Service: tides tutorial, what affects tides besides the sun and moon', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides08_othereffects.html'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
