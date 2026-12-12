// Target: the beach-vs-bay timing gap (content-calendar row 3, "Why the tide is different at the beach and the bay").
// No Keyword Planner band yet (measured searches to check: "intracoastal waterway tides", "tide chart intracoastal").
// The gap the calendar names: our place pages are pinned to ocean piers and inlets (README "Places"), because the
// nearest NOAA gauge is often on the Intracoastal or a creek behind the beach, where the tide runs hours later.
// Ours: 12 real ocean/back-bay station pairs, the next 30 days of NOAA high/low predictions for both, the median
// delay of high and low tide and how much of the ocean's range survives inside. Facts checked 2026-12-12 on NOAA
// pages: Ocean Service tides tutorial (other effects) and the CO-OPS glossary (reference / subordinate stations).
import { readFileSync } from 'node:fs';
import { midnight, addDays } from '../time.mjs';
import { miles } from '../geo.mjs';

// NOAA's station list (cached in the repo): position and type (R = reference, S = subordinate) of each bay gauge.
const NOAA = new Map(JSON.parse(readFileSync(new URL('../../data/stations.json', import.meta.url), 'utf8')).stations.map((s) => [s.id, s]));

const H = 36e5;
const DAYS = 30;
// [ocean-side place page, back-bay NOAA station id, NOAA's name for it]
const PAIRS = [
  ['FL/daytona-beach', '8720954', 'Ormond Beach, Halifax River'],
  ['FL/vero-beach', '8722125', 'Vero Beach'],
  ['SC/myrtle-beach', '8660854', 'Myrtle Beach, Combination Bridge'],
  ['NC/rodanthe', '8653215', 'Rodanthe, Pamlico Sound'],
  ['FL/delray-beach', '8722761', 'South Delray Beach, ICWW'],
  ['FL/boca-raton', '8722802', 'Lake Wyman, ICWW'],
  ['NY/jones-beach', '8516225', 'Deep Creek Meadow'],
  ['SC/surfside-beach', '8661419', 'Garden City Bridge, Main Creek'],
  ['FL/jupiter', '8722494', 'Southwest Fork, 0.5 mile above entrance'],
  ['SC/pawleys-island', '8661989', 'Bennet’s Dock, Pawleys Island Creek'],
  ['NJ/atlantic-city', '8534638', 'Absecon Channel, State Route 87 bridge'],
  ['MD/ocean-city', '8570255', 'Keydash, Isle of Wight Bay'],
];
const LINKED = new Set([...PAIRS.map(([key]) => key), 'FL/flagler-beach']);

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const meanSwing = (ext) => { let s = 0; for (let i = 1; i < ext.length; i++) s += Math.abs(ext[i].v - ext[i - 1].v); return s / (ext.length - 1); };

/**
 * Pairs each ocean high (low) with the back-bay high (low) that falls between 4 hours before and 8 hours after it,
 * and returns the gaps in minutes (positive = the bay is later). Same-type tides are about 12.4 hours apart on a
 * coast with two tides a day, so the window holds at most one.
 */
export function pairDelays(ocean, bay) {
  const out = { H: [], L: [] };
  for (const e of ocean) {
    const m = bay.find((b) => b.type === e.type && b.t >= e.t - 4 * H && b.t <= e.t + 8 * H);
    if (m) out[e.type].push({ at: e, bay: m, min: Math.round((m.t - e.t) / 6e4) });
  }
  return out;
}

/** '4 h 13 min', or '−57 min' when the bay is earlier (for the table's "later by" column). */
const gapShort = (min) => { const g = fmtGap(min); return min < 0 ? `−${g.replace(' earlier', '')}` : g.replace(' later', ''); };
const fmtGap = (min) => {
  const a = Math.abs(Math.round(min)), h = Math.floor(a / 60), m = a % 60;
  const len = h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  return min < 0 ? `${len} earlier` : `${len} later`;
};

function rows(k) {
  return PAIRS.map(([key, id, bayName]) => {
    const d = k.get(key);
    const z = d.p.zone;
    const t0 = midnight(d.day, z), t1 = midnight(addDays(d.day, DAYS), z);
    const ocean = d.ext.filter((e) => e.t >= t0 && e.t < t1);
    const bay = k.station(id, z).filter((e) => e.t >= t0 - 4 * H && e.t < t1 + 8 * H);
    const bayIn = bay.filter((e) => e.t >= t0 && e.t < t1);
    const pd = pairDelays(ocean, bay);
    if (pd.H.length < DAYS || pd.L.length < DAYS) throw new Error(`beach-vs-bay: too few paired tides for ${key} / ${id}`);
    const hs = pd.H.map((x) => x.min), ls = pd.L.map((x) => x.min);
    const firstHigh = pd.H.find((x) => x.at.stamp.startsWith(d.day));
    const st = NOAA.get(id);
    if (!st) throw new Error(`beach-vs-bay: station ${id} is not in data/stations.json`);
    return {
      d, id, bayName, firstHigh, sub: st.type === 'S', apart: miles(d.p.station.lat, d.p.station.lon, st.lat, st.lon),
      high: median(hs), low: median(ls), fixed: Math.max(...hs) === Math.min(...hs),
      spread: [Math.min(...hs), Math.max(...hs)],
      oceanRange: meanSwing(ocean), bayRange: meanSwing(bayIn),
    };
  }).sort((a, b) => b.high - a.high);
}

const pct = (r) => Math.round((100 * r.bayRange) / r.oceanRange);
const placeName = (k, p) => `${k.esc(k.name(p))}${k.dupNames.has(p.name) ? '' : `, ${p.state}`}`;

export default {
  slug: 'beach-vs-bay-tides',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'Beach vs bay tides',
  dek: 'How much later, and how much smaller, the tide is on the Intracoastal and in the bays behind 12 US beaches.',
  title: 'Beach vs Bay Tides: Why the Intracoastal Runs Hours Later',
  description: 'Beach vs bay tides at 12 US beach towns: how much later high tide comes on the Intracoastal or in the back bay, and how much smaller it is, from NOAA.',
  h1: 'Beach vs bay tides: why the Intracoastal runs hours later',
  lede: 'High tide on the beach and high tide in the bay or on the Intracoastal Waterway behind it are not the same event. The tide has to squeeze in through an inlet first, so behind the barrier island it usually turns later and rises less. How much later depends on the place: from under an hour to more than four hours. Below are 12 real pairs of NOAA gauges, beach side and bay side, with the gap and the range for the next 30 days.',
  places: (p) => LINKED.has(`${p.state}/${p.slug}`),
  stations: PAIRS.map(([, id]) => id),
  related: ['what-causes-tides', 'clamming-tides'],
  live: (k) => {
    const rs = rows(k);
    const over2 = rs.filter((r) => r.high >= 120).length;
    const half = rs.filter((r) => r.bayRange < r.oceanRange / 2).length;
    const td = (r) => (r.firstHigh ? `${k.clock(r.firstHigh.at.t, r.d.p.zone)} → ${k.clock(r.firstHigh.bay.t, r.d.p.zone)}` : '–');
    return `<h2>The gap at 12 beach towns, next ${DAYS} days</h2>
<p>At ${over2} of ${rs.length} pairs, high tide on the bay side comes 2 hours or more after the beach side. At ${half} of ${rs.length}, the bay’s tide is less than half the size of the ocean’s.</p>
<div style="overflow-x:auto"><table><thead><tr><th>Beach (ocean gauge)</th><th>Bay-side gauge</th><th class="num">Bay is later by</th><th class="num">Bay range</th></tr></thead><tbody>${rs.map((r) => `<tr><td><a href="${k.href(r.d.p.path)}">${placeName(k, r.d.p)}</a><br><span class="small muted">${k.esc(r.d.p.station.name)}</span></td><td><a href="https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=${r.id}" rel="noopener">${k.esc(r.bayName)}</a><br><span class="small muted">${r.apart.toFixed(1)} mi from the ocean gauge · today’s first high ${td(r)}</span></td><td class="num">High: <b>${k.esc(gapShort(r.high))}</b><br><span class="small muted">${r.fixed ? 'every tide' : k.esc(`${gapShort(r.spread[0])} to ${gapShort(r.spread[1])}`)}</span><br>Low: ${k.esc(gapShort(r.low))}</td><td class="num">${pct(r)}%<br><span class="small muted">${k.ft(r.bayRange)} vs ${k.ft(r.oceanRange)}</span></td></tr>`).join('')}</tbody></table></div>
<p class="small muted">“High tide” and “low tide” = the median gap between each ocean-side tide and the matching bay-side tide over the next ${DAYS} days (bay minus beach, so a minus sign means the bay is earlier; under the high-tide median, the range of gaps, or “every tide” when NOAA’s gap is fixed). “Today’s first high” = the beach gauge’s first high tide today → the matching bay high. “Bay range” = the bay gauge’s average rise or fall from one tide to the next, as a share of the ocean gauge’s. Ocean gauges are the ones on our place pages; the distance under each bay gauge is straight-line, from NOAA’s station positions. From NOAA high/low predictions, local time; computed ${k.esc(k.longDate(k.day))}, rebuilt every night.</p>`;
  },
  sections: (k) => {
    const rs = rows(k);
    const r = (key) => rs.find((x) => `${x.d.p.state}/${x.d.p.slug}` === key);
    const lowLater = rs.filter((x) => x.low > x.high).length;
    const subs = rs.filter((x) => x.sub).length;
    const ormond = r('FL/daytona-beach'), myrtle = r('SC/myrtle-beach'), surf = r('SC/surfside-beach'), rodanthe = r('NC/rodanthe'), oc = r('MD/ocean-city');
    return [
      { h: 'Why the tide is late behind the beach', html: `<p>On the open beach the tide arrives straight from the ocean. A bay, a sound or the Intracoastal Waterway behind a barrier island only gets the tide that makes it through an inlet and then along shallow channels. NOAA notes that narrow inlets and shallow water tend to dissipate the incoming tide. So the water behind the island rises less, and in the table above it also turns later.</p>
<p>Distance alone does not set the gap. NOAA’s gauge at Garden City Bridge on Main Creek is ${surf.apart.toFixed(1)} miles from the Garden City Pier, yet its high tide comes ${k.esc(fmtGap(surf.high))}. The biggest gaps in the table are on long stretches of river and Intracoastal: the Halifax River at Ormond Beach runs ${k.esc(fmtGap(ormond.high))} than the pier at Daytona Beach Shores, and the Intracoastal at Myrtle Beach’s Combination Bridge ${k.esc(fmtGap(myrtle.high))} than Springmaid Pier. At ${lowLater} of ${rs.length} pairs, low tide lags even more than high tide.</p>` },
      { h: 'Why the bay’s tide is smaller', html: `<p>The same choke point that delays the tide also cuts it down. At Rodanthe, NOAA’s gauge in Pamlico Sound predicts an average rise or fall of ${k.ft(rodanthe.bayRange)} from one tide to the next, against ${k.ft(rodanthe.oceanRange)} at Oregon Inlet. NOAA’s tides tutorial says inland bays such as Pamlico Sound have areas classified as non-tidal. NOAA also notes that wind can push water toward or away from the coast; where the predicted tide is only a few inches, the wind can move the water more than the tide does. That is why a tide table matters less in a sound than on the beach.</p>` },
      { h: 'How NOAA predicts the tide at a bay gauge', html: `<p>NOAA calls a station with its own full set of daily predictions a reference station. Many bay and creek gauges (${subs} of the ${rs.length} bay gauges here) are subordinate stations: in NOAA’s words, predictions there are obtained “by means of differences and ratios”, a set difference in the time and height of high and low water from a reference station. When the bay gauge is a subordinate of the beach gauge, or both are subordinates of the same reference station, the gap between them is the same every tide, which is why some rows above say “every tide”. When each gauge has its own predictions, the gap moves a little from tide to tide.</p>
<p>These differences are what NOAA publishes, and we pass them on as they are. They do not always point the way you would guess: at Ocean City, Maryland, NOAA’s differences put Keydash in Isle of Wight Bay ${k.esc(fmtGap(oc.high))} than the fishing pier at high tide but ${k.esc(fmtGap(oc.low))} at low tide. The only safe rule is to read the gauge on the water you are on.</p>` },
      { h: 'Which tide time to use', html: `<p>Walking the beach, surf fishing, tide pooling or checking whether the sand at the foot of the dunes will be dry: use the ocean side. Every Tide &amp; Bite place page names its station and how far away it is, and about 60 beach towns are pinned by hand to an ocean pier or inlet rather than the nearest gauge, which is often on a creek or the Intracoastal. Where we have no ocean gauge the page says so, as on <a href="/tides/florida/flagler-beach/">Flagler Beach</a>, whose nearest station is Smith Creek on the Intracoastal.</p>
<p>Launching a boat, fishing from a dock or a bridge, or wading a flat behind the island: use a gauge on that water. NOAA’s tide predictions page lets you pick any of its stations on a map; the bay-side gauges in the table above link straight to theirs. If there is no gauge near you, the two nearest ones on either side give you a bracket. For clam flats, our <a href="/guides/clamming-tides/">clamming tides</a> guide uses gauges in the bays themselves.</p>
<p>All of these are astronomical predictions. Wind, rain and river flow move the real water level, most of all in shallow bays. Not for navigation.</p>` },
      { h: 'Where this comes from', html: `<p>For why tides differ so much from coast to coast in the first place, see <a href="/guides/what-causes-tides/">what causes tides</a>; for reading the curve on our pages, <a href="/how-tides-work/">how tides work</a>. The table is rebuilt every night from NOAA’s high and low predictions for both gauges in each pair.</p>` },
    ];
  },
  faq: (k) => {
    const rs = rows(k);
    const lo = rs.at(-1), hi = rs[0];
    return [
      ['Why is high tide later on the Intracoastal Waterway than on the beach?', 'The tide reaches the Intracoastal and the bays behind a barrier island through inlets and shallow channels, which NOAA says tend to dissipate the incoming tide. It arrives later and smaller than on the open beach, and the farther you are from an inlet, the later it is.'],
      ['How much later is the tide in the bay?', `It depends on the place. Over the next ${DAYS} days, among our ${rs.length} pairs of NOAA gauges, the median gap at high tide runs from ${fmtGap(lo.high)} (${lo.bayName}) to ${fmtGap(hi.high)} (${hi.bayName}).`],
      ['Which tide chart should I use for the Intracoastal or a back bay?', 'Use a NOAA gauge on that water, not the beach. Our place pages use ocean-side gauges for beach towns; NOAA’s tide predictions page has bay, creek and Intracoastal gauges you can pick on a map.'],
      ['Is the tide smaller in the bay than on the beach?', 'Usually. Inlets and shallow water cut the tide down; in parts of Pamlico Sound the predicted tide is only a few inches, and NOAA classes some areas of inland bays as non-tidal.'],
      ['Why does my town’s tide time differ between two websites?', 'They are probably using different NOAA stations. A gauge on a creek or the Intracoastal can be hours off from the ocean pier a mile away. Each of our place pages names its station and how far it is from the town.'],
    ];
  },
  sources: [
    ['NOAA Ocean Service: tides tutorial, what affects tides besides the sun and moon', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides08_othereffects.html'],
    ['NOAA CO-OPS glossary: reference station, subordinate tide station, tidal difference', 'https://tidesandcurrents.noaa.gov/glossary.html'],
    ['NOAA tide predictions (pick any station on the map)', 'https://tidesandcurrents.noaa.gov/tide_predictions.html'],
  ],
};
