// Target: "storm tide" (KP US 10K–100K), Keyword Planner discover pull 2026-12-12.
// Ranking pages (NOAA, NHC, news) define the two terms with a generic graphic. Ours: a worked, clearly hypothetical
// example on real predicted tides at 10 hurricane-coast places this week, showing how much the timing of the same
// surge against high or low tide changes the storm tide. No forecast, no live storm claims.
// Facts checked 2026-12-12: NOAA Ocean Service "What is the difference between storm surge and storm tide?";
// NOAA datum definitions (MLLW). NHC's storm surge pages are linked for real forecasts, not quoted.

const SURGE = 5; // feet, a round hypothetical number for the worked example; not a forecast
const PLACES = ['TX/galveston', 'AL/gulf-shores', 'FL/pensacola-beach', 'FL/tampa', 'FL/naples', 'FL/miami-beach', 'SC/charleston', 'SC/myrtle-beach', 'VA/virginia-beach', 'NJ/atlantic-city'];
const EXAMPLE = 'SC/charleston';

function week(d) {
  const ext = d.days.flatMap((f) => f.ext);
  const hi = ext.filter((e) => e.type === 'H').reduce((a, b) => (b.v > a.v ? b : a));
  const lo = ext.filter((e) => e.type === 'L').reduce((a, b) => (b.v < a.v ? b : a));
  return { hi, lo };
}

export default {
  slug: 'storm-tide-vs-storm-surge',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'Storm tide vs storm surge',
  dek: 'Storm surge is the extra water a storm pushes ashore; storm tide is that plus the normal tide. A worked example on this week’s real tides.',
  title: 'Storm Tide vs Storm Surge: A Worked Example on Real Tides',
  description: 'Storm tide is storm surge plus the normal tide. See a hypothetical 5-foot surge added to this week’s predicted high and low tides at 10 US coastal towns.',
  h1: 'Storm tide vs storm surge, worked out on real tides',
  lede: 'Storm surge is the rise in sea level caused by a storm alone; storm tide is the total water level during the storm, the surge plus the normal astronomical tide. The difference matters because the same surge reaches much higher when it arrives at high tide. Below, a hypothetical 5-foot surge is added to this week’s predicted high and low tides at 10 US coastal towns, from NOAA predictions, to show how much the timing changes the storm tide. It is an illustration, not a forecast.',
  places: (p) => PLACES.includes(`${p.state}/${p.slug}`),
  related: ['tide-level', 'highest-tides-in-the-us', 'spring-tide-vs-neap-tide'],
  live: (k) => {
    const ex = k.get(EXAMPLE), w0 = week(ex), z = ex.p.zone;
    const rows = PLACES.map((key) => ({ d: k.get(key), ...week(k.get(key)) }));
    const at = (e, zz) => `${k.esc(k.shortDate(e.stamp.slice(0, 10)))}, ${k.clock(e.t, zz)}`;
    return `<h2>Worked example (hypothetical): ${k.esc(k.name(ex.p))}</h2>
<p><b>This is not a forecast.</b> Suppose a storm pushed the water ${SURGE} feet above the predicted tide at ${k.esc(k.name(ex.p))}, ${k.esc(ex.p.stateName)}, this week.</p>
<ul class="list">
<li>If that ${SURGE}-foot surge peaked at this week’s highest predicted high tide (${at(w0.hi, z)}, ${k.ft(w0.hi.v)}), the storm tide would be <b>${k.ft(w0.hi.v + SURGE)}</b> above mean lower low water.</li>
<li>If the same surge peaked at this week’s lowest predicted low tide (${at(w0.lo, z)}, ${k.ft(w0.lo.v)}), the storm tide would be <b>${k.ft(w0.lo.v + SURGE)}</b>.</li>
<li>Same storm, same surge: <b>${k.ft(w0.hi.v - w0.lo.v)}</b> difference in the water level, only from when it arrived.</li>
</ul>
<h2>The same ${SURGE}-foot surge at 10 coastal towns this week</h2>
<div style="overflow-x:auto"><table><thead><tr><th>Place</th><th class="num">Storm tide if it hit the week’s highest tide</th><th class="num">…if it hit the week’s lowest tide</th><th class="num">Difference</th></tr></thead><tbody>${rows.map((r) => `<tr><td><a href="${k.href(r.d.p.path)}">${k.esc(k.name(r.d.p))}</a>${k.dupNames.has(r.d.p.name) ? '' : `, ${r.d.p.state}`}</td><td class="num"><b>${k.ft(r.hi.v + SURGE)}</b><br><span class="small muted">${k.ft(r.hi.v)} + ${SURGE} ft</span></td><td class="num">${k.ft(r.lo.v + SURGE)}<br><span class="small muted">${k.ft(r.lo.v)} + ${SURGE} ft</span></td><td class="num">${k.ft(r.hi.v - r.lo.v)}</td></tr>`).join('')}</tbody></table></div>
<p class="small muted">Hypothetical: a flat ${SURGE}-foot surge, chosen as a round number, added to NOAA’s predicted highest high and lowest low of the next 7 days at the station on each place page. Heights in feet above mean lower low water (MLLW), the zero of US tide tables. Real surges vary in height and shape, and official storm products may use a different reference level. Computed ${k.esc(k.longDate(k.day))}, rebuilt every night.</p>`;
  },
  sections: (k) => {
    const rows = PLACES.map((key) => ({ d: k.get(key), ...week(k.get(key)) })).sort((a, b) => (b.hi.v - b.lo.v) - (a.hi.v - a.lo.v));
    const big = rows[0], small = rows.at(-1);
    return [
      { h: 'Storm surge', html: `<p>NOAA defines storm surge as the rise in seawater level caused solely by a storm. It is measured as the height of the water above the normal predicted astronomical tide: the tide you would have had without the storm, the one on a tide table.</p>` },
      { h: 'Storm tide', html: `<p>NOAA defines storm tide as the total observed seawater level during a storm, resulting from the combination of storm surge and the astronomical tide. In the simplest terms: storm tide = predicted tide + storm surge. It is the actual height the water reaches.</p>` },
      { h: 'Why the timing matters so much', html: `<p>The tide keeps rising and falling under a storm. So the same surge gives very different water levels depending on whether it peaks near high or low tide. Where the tide range is big, timing matters most: in the table, ${k.esc(k.name(big.d.p))} has a ${k.ft(big.hi.v - big.lo.v)} swing between this week’s highest and lowest tide; ${k.esc(k.name(small.d.p))}, on a small-range coast, only ${k.ft(small.hi.v - small.lo.v)}. The worst case is a surge on top of a spring or king tide, when the predicted highs are already the month’s highest: see <a href="/guides/spring-tide-vs-neap-tide/">spring and neap tides</a> and <a href="/king-tides/">king tides</a>.</p>` },
      { h: 'Where to get real storm surge forecasts', html: `<p>During a storm, use official sources, not this page and not any tide table: the National Hurricane Center’s storm surge products and your local National Weather Service office, and follow your local emergency managers’ evacuation orders. NOAA’s tides and currents site shows observed water levels against the prediction at its stations; by NOAA’s definition, the gap between the two during a storm is the surge. Our place pages show only astronomical predictions; on a stormy day the real water level can be far above them. Not for navigation.</p>` },
    ];
  },
  faq: (k) => {
    const ex = k.get(EXAMPLE), w0 = week(ex);
    return [
      ['What is the difference between storm surge and storm tide?', 'NOAA defines storm surge as the rise in sea level caused solely by a storm, measured above the predicted tide. Storm tide is the total water level during the storm: the surge plus the normal astronomical tide.'],
      ['How do you calculate storm tide?', `Add the storm surge to the predicted tide at that moment. In our hypothetical example, a 5-foot surge on ${k.name(ex.p)}’s highest predicted tide this week (${k.ft(w0.hi.v)}) gives a storm tide of ${k.ft(w0.hi.v + SURGE)} above mean lower low water.`],
      ['Is storm surge worse at high tide?', 'The surge itself is set by the storm, but the total water level, the storm tide, is higher when the surge peaks near high tide, and highest near a spring or king tide.'],
      ['Where do I find storm surge forecasts?', 'From the National Hurricane Center and your local National Weather Service office. Tide tables, including ours, only give the astronomical tide.'],
    ];
  },
  sources: [
    ['NOAA Ocean Service: what is the difference between storm surge and storm tide?', 'https://oceanservice.noaa.gov/facts/stormsurge-stormtide.html'],
    ['National Hurricane Center: storm surge', 'https://www.nhc.noaa.gov/surge/'],
    ['NOAA CO-OPS: tidal datum definitions (MLLW)', 'https://tidesandcurrents.noaa.gov/datum_options.html'],
    ['NOAA tides and currents: observed water levels and predictions', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
