// Target: "highest tide" (KP US 10K–100K), "tide range" (1K–10K) and "bay of fundy tides" (1K–10K), Keyword Planner
// discover pull 2026-12-12. Ranking pages quote NOAA's fixed list (Turnagain Arm, Anchorage, Eastport) or Fundy
// travel pages. Ours: every place we cover ranked by its average daily tide range over the next 30 days, from
// tonight's NOAA predictions, with the biggest single day and the highest predicted tide; Fundy as a cited
// comparison only (the site is US-only).
// Facts checked 2026-12-12: NOAA Ocean Service "Where are the highest tides?" (Burntcoat Head; Sunrise 30.3 ft;
// Anchorage 26.2 ft; Eastport/Cobscook about 20 ft; range = average difference between high and low tide),
// NOAA tides tutorial (Fundy over 15 meters; shoreline and bay shape), CO-OPS glossary (range of tide).
import { addDays } from '../time.mjs';

const DAYS = 30;
const TOP = 15;

/** Each local day's range (highest high minus lowest low) for DAYS days: average, and the biggest day. */
export function dayRanges(d) {
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const es = d.ext.filter((e) => e.stamp.startsWith(date));
    const hs = es.filter((e) => e.type === 'H'), ls = es.filter((e) => e.type === 'L');
    if (hs.length && ls.length) out.push({ date, r: Math.max(...hs.map((e) => e.v)) - Math.min(...ls.map((e) => e.v)) });
  }
  return { avg: out.reduce((s, x) => s + x.r, 0) / out.length, max: out.reduce((a, b) => (b.r > a.r ? b : a)) };
}

function ranked(k) {
  return k.all.map((d) => ({ d, ...dayRanges(d) })).sort((a, b) => b.avg - a.avg);
}

const FT_PER_M = 3.28084;

export default {
  slug: 'highest-tides-in-the-us',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'Highest tides in the US',
  dek: 'Every place we cover ranked by tide range this month, from Alaska and Maine down, with the Bay of Fundy for comparison.',
  title: 'Highest Tides in the US: Tide Range Ranked (NOAA Data)',
  description: 'Where are the highest tides in the US? Our places ranked by average daily tide range over the next 30 days from NOAA, with the Bay of Fundy for comparison.',
  h1: 'The highest tides in the US, ranked by tide range',
  lede: 'The highest tides in the US are in Alaska’s Cook Inlet, around Anchorage, and in far eastern Maine, around Eastport. “Highest” here means the biggest tide range: how far the water rises and falls between low and high tide. Below, every place on this site is ranked by its average daily tide range over the next 30 days, computed every night from NOAA predictions, with the biggest single day and the highest predicted tide. The Bay of Fundy, in Canada, is there for comparison.',
  places: (p) => ['AK/anchorage', 'ME/eastport'].includes(`${p.state}/${p.slug}`),
  related: ['turnagain-arm-bore-tide', 'what-causes-tides', 'spring-tide-vs-neap-tide'],
  live: (k) => {
    const rs = ranked(k);
    const n = rs.length;
    const band = (a, b) => rs.filter((r) => r.avg >= a && r.avg < b).length;
    const fundyFt = 15 * FT_PER_M;
    const big = rs.reduce((a, b) => (b.max.r > a.max.r ? b : a));
    const row = (r, i) => `<tr><td class="num">${i + 1}</td><td><a href="${k.href(r.d.p.path)}">${k.esc(k.name(r.d.p))}</a>${k.dupNames.has(r.d.p.name) ? '' : `, ${r.d.p.state}`}<br><span class="small muted">${k.esc(r.d.p.station.name)}</span></td><td class="num"><b>${k.ft(r.avg)}</b></td><td class="num">${k.ft(r.max.r)}<br><span class="small muted">${k.esc(k.shortDate(r.max.date))}</span></td><td class="num">${k.ft(r.d.king.top.v)}</td></tr>`;
    return `<h2>The ${TOP} biggest tide ranges we cover, next ${DAYS} days</h2>
<div style="overflow-x:auto"><table><thead><tr><th class="num">#</th><th>Place (NOAA station)</th><th class="num">Average daily range</th><th class="num">Biggest day</th><th class="num">Highest tide, 60 days</th></tr></thead><tbody>${rs.slice(0, TOP).map(row).join('')}</tbody></table></div>
<p>For comparison, NOAA’s tides tutorial puts the Bay of Fundy’s tides at over 15 meters, more than ${Math.floor(fundyFt)} feet. The biggest single day on our list this month is ${k.ft(big.max.r)} at ${k.esc(k.name(big.d.p))}.</p>
<h2>How the ${n} places spread out</h2>
<table><thead><tr><th>Average daily range</th><th class="num">Places</th></tr></thead><tbody>
<tr><td>20 ft or more</td><td class="num">${band(20, 1e9)}</td></tr><tr><td>10 to 20 ft</td><td class="num">${band(10, 20)}</td></tr><tr><td>5 to 10 ft</td><td class="num">${band(5, 10)}</td></tr><tr><td>2 to 5 ft</td><td class="num">${band(2, 5)}</td></tr><tr><td>Under 2 ft</td><td class="num">${band(-1e9, 2)}</td></tr></tbody></table>
<p>The smallest: ${rs.slice(-3).reverse().map((r) => `<a href="${k.href(r.d.p.path)}">${k.esc(k.name(r.d.p))}</a>${k.dupNames.has(r.d.p.name) ? '' : `, ${r.d.p.state}`} ${k.ft(r.avg)}`).join('; ')}.</p>
<p class="small muted">Average daily range = each local day’s highest high minus its lowest low, averaged over the next ${DAYS} days. Biggest day = the largest of those days. Highest tide = the highest predicted high water in the next 60 days, in feet above mean lower low water. From NOAA’s high and low predictions for the station on each place page; computed ${k.esc(k.longDate(k.day))}, rebuilt every night. A month’s numbers move with the moon: around a new or full moon close to perigee they run higher.</p>`;
  },
  sections: (k) => {
    const rs = ranked(k);
    const anc = rs.find((r) => r.d.p.slug === 'anchorage' && r.d.p.state === 'AK'), ep = rs.find((r) => r.d.p.slug === 'eastport');
    const lower = rs.find((r) => r.d.p.state !== 'AK');
    return [
      { h: 'Where the highest tides in the US are', html: `<p>NOAA lists the biggest average tidal ranges in the US in Alaska: Sunrise, on Turnagain Arm, at 30.3 feet, and Anchorage, on Knik Arm, at 26.2 feet. It puts the areas near Eastport and Cobscook Bay, Maine, at about 20 feet. Those are long-term averages. Our numbers are this month’s: ${anc ? `Anchorage averages ${k.ft(anc.avg)} a day over the next ${DAYS} days, ` : ''}${ep ? `Eastport ${k.ft(ep.avg)}.` : ''} They differ from NOAA’s averages because a single month can fall nearer the big spring tides or the small neap tides; see <a href="/guides/spring-tide-vs-neap-tide/">spring and neap tides</a>. The huge range near Anchorage is also what drives the <a href="/guides/turnagain-arm-bore-tide/">Turnagain Arm bore tide</a>, a wave that runs up the arm after each low tide.</p>` },
      { h: 'Tide range: what it means', html: `<p>NOAA defines the range of tide as the difference in height between consecutive high and low waters. On a coast with two tides a day the two ranges in a day are often unequal, so we take each day’s highest high minus its lowest low, which is closest to what NOAA calls the great diurnal range (mean higher high water minus mean lower low water). A big range means a lot of shore uncovered at low tide, and water that rises fast: ${(rs[0].avg / 6.2).toFixed(1)} feet an hour on average at ${k.esc(k.name(rs[0].d.p))} if the rise is spread evenly over about 6 hours 12 minutes. For the words on a tide chart, see <a href="/guides/ebb-and-flood-tide/">ebb and flood tide</a>.</p>` },
      { h: 'Why some coasts get huge tides', html: `<p>NOAA explains that the shape of the shoreline and of bays and estuaries can magnify the tide, and that funnel-shaped bays in particular can change it dramatically; wide continental shelves raise it too. Cook Inlet and the Bay of Fundy are both long, narrowing bays. Narrow inlets and shallow water do the opposite and damp the tide, one reason the smallest ranges on this page are at bay and river gauges. More in <a href="/guides/what-causes-tides/">what causes tides</a>.</p>` },
      { h: 'The Bay of Fundy, for comparison', html: `<p>NOAA says the highest tides in the world are in Canada’s Bay of Fundy, at Burntcoat Head in Nova Scotia, and its tides tutorial puts them at over 15 meters. Fundy is outside the US and outside what this site covers, so we have no live numbers for it; for Canadian tide predictions, use the Canadian Hydrographic Service. Among our places, the biggest outside Alaska this month is ${k.esc(k.name(lower.d.p))}${k.dupNames.has(lower.d.p.name) ? '' : `, ${lower.d.p.state}`}, at ${k.ft(lower.avg)} a day.</p>` },
      { h: 'Highest tide of the year', html: `<p>“Highest tide” also means the single highest water level of the year at one place. Those come at king tides, when a new or full moon falls near perigee. Our <a href="/king-tides/">king tides page</a> ranks every place by how far its highest predicted tide of the next 60 days rises above its usual daily high, and each place page lists its own highest tide in the next 60 days. Storms can push water far above any prediction: see <a href="/guides/storm-tide-vs-storm-surge/">storm tide vs storm surge</a>.</p>` },
    ];
  },
  faq: (k) => {
    const rs = ranked(k);
    return [
      ['Where are the highest tides in the US?', `In Alaska’s Cook Inlet: NOAA lists average ranges of 30.3 feet at Sunrise on Turnagain Arm and 26.2 feet at Anchorage. In the lower 48, the biggest are around Eastport and Cobscook Bay, Maine, about 20 feet. Among our places this month, ${k.name(rs[0].d.p)} has the biggest average daily range, ${k.ft(rs[0].avg)}.`],
      ['Where are the highest tides in the world?', 'NOAA says the Bay of Fundy in Canada, at Burntcoat Head in Nova Scotia, with tides of over 15 meters (more than 49 feet).'],
      ['What is tide range?', 'The difference in height between a high tide and the next low tide (or the reverse). It changes through the month with the moon and differs hugely from place to place.'],
      ['Where are the smallest tides in the US?', `Among our places this month, ${k.name(rs.at(-1).d.p)}, ${rs.at(-1).d.p.state} averages ${k.ft(rs.at(-1).avg)} a day. Sounds, lagoons and parts of the Gulf of Mexico have the smallest ranges.`],
    ];
  },
  sources: [
    ['NOAA Ocean Service: where are the highest tides?', 'https://oceanservice.noaa.gov/facts/highesttide.html'],
    ['NOAA Ocean Service: tides tutorial, what affects tides besides the sun and moon', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides08_othereffects.html'],
    ['NOAA CO-OPS glossary: range of tide, great diurnal range', 'https://tidesandcurrents.noaa.gov/glossary.html'],
    ['Canadian Hydrographic Service: tides and water levels', 'https://www.tides.gc.ca/en'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
