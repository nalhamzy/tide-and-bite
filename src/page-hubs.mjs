// Home, state hubs, tides near me, king tides, fishing times.
import { layout, esc, href, abs, rating, faqHtml, faqLd } from './html.mjs';
import { clock, longDate, shortDate, monthDay, localDate } from './time.mjs';
import { ft, meanGap } from './tides.mjs';
import { STATES, REGIONS, stateSlug } from './geo.mjs';
import { RATING_WORD } from './fishing.mjs';
import { displayName, windowLine } from './page-place.mjs';
import { moonIllumination, phaseName, moonPhases } from './astro.mjs';
import { REGIONS as WATERS } from './page-region.mjs';

// The guides searched for most (bands in the studio's keyword map), always linked from the home page.
// Newer guides get their own short list below these, so a new page never pushes a strong one off the page.
export const HOME_GUIDES = ['tide-pools-near-me', 'fitzgerald-marine-reserve', 'spring-tide-vs-neap-tide', 'highest-tides-in-the-us', 'slack-tide', 'la-jolla-tide-pools', 'storm-tide-vs-storm-surge',
  'tide-level', 'ebb-and-flood-tide', 'what-causes-tides', 'clamming-tides'];

const POPULAR = ['SC/myrtle-beach', 'NC/outer-banks', 'MD/ocean-city', 'MA/cape-cod', 'TX/galveston', 'FL/st-petersburg', 'FL/destin', 'CA/san-diego',
  'NJ/ocean-city', 'VA/virginia-beach', 'SC/hilton-head-island', 'SC/charleston', 'NJ/cape-may', 'NC/wrightsville-beach', 'FL/clearwater-beach', 'FL/daytona-beach',
  'AL/gulf-shores', 'TX/south-padre-island', 'CA/monterey', 'WA/seattle', 'OR/cannon-beach', 'ME/bar-harbor', 'HI/honolulu', 'GA/tybee-island'];

const searchBox = (id = 'q') => `<form class="search" role="search" onsubmit="return false"><label class="small muted" for="${id}" style="flex-basis:100%">Search a beach town, fishing spot or ZIP code</label><input id="${id}" type="search" autocomplete="off" placeholder="e.g. Myrtle Beach or 29577" data-search><button class="btn" type="button" data-near>Tides near me</button></form>
<ul class="results" data-results aria-live="polite"></ul>`;

const todayHighs = (d) => d.today.ext.filter((e) => e.type === 'H').map((e) => clock(e.t, d.p.zone)).join(', ');

export function homePage({ datas, dupNames, built, guides = [] }) {
  const all = [...datas.values()];
  const pop = POPULAR.map((k) => datas.get(k)).filter(Boolean);
  const big = all.reduce((a, b) => (b.week.maxSwing > a.week.maxSwing ? b : a));
  const bigToday = all.map((d) => {
    let r = 0;
    for (let i = 1; i < d.today.ext.length; i++) r = Math.max(r, Math.abs(d.today.ext[i].v - d.today.ext[i - 1].v));
    return { d, r };
  }).reduce((a, b) => (b.r > a.r ? b : a));
  const fours = all.filter((d) => d.today.rating === 4).length;
  const waters = WATERS.map((r) => `<a href="${href(`/tides/${stateSlug(r.state)}/${r.slug}/`)}">${esc(r.name)} tide table</a>`);
  const strong = HOME_GUIDES.map((s) => {
    const g = guides.find((x) => x.slug === s);
    if (!g && guides.length) throw new Error(`home page links guide "${s}", which does not exist`);
    return g;
  }).filter(Boolean);
  const fresh = guides.filter((g) => !strong.includes(g)).slice(0, 3);
  const day = all[0].day;
  const moon = moonIllumination(Date.parse(`${day}T17:00:00Z`));

  const regions = REGIONS.map((r) => `<h3>${esc(r.name)}</h3><ul class="list">${r.states.filter((st) => all.some((d) => d.p.state === st)).map((st) => `<li><a href="${href(`/tides/${stateSlug(st)}/`)}">${esc(STATES[st])}</a> <span class="muted small">${all.filter((d) => d.p.state === st).length} places</span></li>`).join('')}</ul>`).join('');

  const body = `
<h1>Tide charts and fishing times for the US coast</h1>
<p class="muted">Today's tide curve, high and low times, the best fishing windows, sunrise, sunset and the moon for ${all.length} beach towns and fishing spots. From NOAA data, rebuilt every night. Few ads, fast pages.</p>
<div class="card">${searchBox()}</div>
<h2>Today on the coast, ${monthDay(day)}</h2>
<ul class="places">
<li><span>Biggest tide swing today</span><span class="r"><a href="${href(bigToday.d.p.path)}">${esc(displayName(bigToday.d.p, dupNames))}</a>, ${ft(bigToday.r)}</span></li>
<li><span>Biggest swing this week</span><span class="r"><a href="${href(big.p.path)}">${esc(displayName(big.p, dupNames))}</a>, ${ft(big.week.maxSwing)}</span></li>
<li><span>Places with a 4-of-4 fishing day</span><span class="r"><a href="${href('/fishing-times/')}">${fours} of ${all.length}</a></span></li>
<li><span>Moon</span><span class="r">${phaseName(moon.phase)}, ${Math.round(moon.fraction * 100)}% lit</span></li>
</ul>
<h2>Popular tide charts</h2>
<ul class="places">${pop.map((d) => `<li><a href="${href(d.p.path)}">${esc(d.p.name)}, ${d.p.state}</a><span class="r">high ${todayHighs(d)}</span></li>`).join('')}</ul>
${waters.length ? `<p>One table for a whole stretch of water: ${waters.join(' · ')}</p>\n` : ''}<h2>Tide charts by state</h2>
${regions}
${guides.length ? `<h2>Guides</h2>\n<ul class="guides">${strong.map((g) => `<li><a href="${href(g.path)}">${esc(g.nav)}</a> <span class="muted small">${esc(g.dek)}</span></li>`).join('')}</ul>\n<p>Newest: ${fresh.map((g) => `<a href="${href(g.path)}">${esc(g.nav)}</a>`).join(' · ')}</p>\n<p><a href="${href('/guides/')}">All guides</a></p>` : ''}
<h2>More</h2>
<ul class="list"><li><a href="${href('/king-tides/')}">King tides: the highest tides of the next 60 days</a></li><li><a href="${href('/fishing-times/')}">Best fishing times today, everywhere</a></li><li><a href="${href('/how-tides-work/')}">How tides work</a></li><li><a href="${href('/how-we-rate-fishing-times/')}">How we rate fishing times</a></li></ul>`;

  return layout({
    title: 'Tide Charts Today & Best Fishing Times | Tide & Bite',
    description: `Free tide charts for ${all.length} US beach towns and fishing spots: today's high and low tide times, tide curve, best fishing times, sunrise and moon, from NOAA.`,
    path: '/', body, built, data: { kind: 'home' },
    jsonld: [{ '@type': 'WebSite', name: 'Tide & Bite', url: abs('/') }],
  });
}

export function statePage({ st, datas, dupNames, built }) {
  const list = [...datas.values()].filter((d) => d.p.state === st);
  const name = STATES[st];
  const path = `/tides/${stateSlug(st)}/`;
  const day = list[0].day;
  const big = list.reduce((a, b) => (b.week.maxSwing > a.week.maxSwing ? b : a));
  const best = list.filter((d) => d.today.best).sort((a, b) => b.today.rating - a.today.rating || b.today.best.score - a.today.best.score)[0];
  const rows = list.map((d) => `<li><span><a href="${href(d.p.path)}">${esc(displayName(d.p, dupNames))}</a><br><span class="small muted">${esc(d.p.station.name)}</span></span><span class="r">high ${todayHighs(d)}<br>${rating(d.today.rating)}</span></li>`).join('');
  const body = `
<h1>${esc(name)} Tide Charts Today</h1>
<p class="muted">${longDate(day)} · ${list.length} places · NOAA predictions, rebuilt every night</p>
<p>The biggest tide swing in ${esc(name)} this week is ${ft(big.week.maxSwing)} at <a href="${href(big.p.path)}">${esc(displayName(big.p, dupNames))}</a>.${best ? ` The best-rated fishing today is at <a href="${href(best.p.path)}">${esc(displayName(best.p, dupNames))}</a> (${RATING_WORD[best.today.rating]}, ${best.today.rating} of 4).` : ''}</p>
${WATERS.filter((r) => r.state === st).map((r) => `<p><b><a href="${href(`${path}${r.slug}/`)}">${esc(r.name)} tide table</a></b>: today's tides at ${r.places.length} stations and how the tide changes along the water.</p>`).join('')}
<h2>Today's high tides and fishing rating</h2>
<ul class="places">${rows}</ul>
<p class="small muted">Times are local. Fishing dots: 1 to 4, see <a href="${href('/how-we-rate-fishing-times/')}">how we rate fishing times</a>.</p>`;
  return layout({
    title: `${name} Tide Charts & Fishing Times Today`,
    description: `Tide charts for ${list.length} places in ${name}: today's high and low tide times, tide curves, best fishing times and 7-day tide tables, from NOAA.`,
    path, body, built, crumbs: [['Home', '/'], [name, path]],
  });
}

export function nearMePage({ built }) {
  const body = `
<h1>Tides Near Me</h1>
<p class="muted">Find the nearest tide chart to where you stand. Your location stays in your browser: we never send it anywhere.</p>
<div class="card">${searchBox('q2')}</div>
<p>Press <b>Tides near me</b> and allow location. We list the closest NOAA tide stations we cover, with distance. No location? Type a town or a 5-digit ZIP code instead.</p>
<h2>Or pick a state</h2>
<ul class="list">${Object.keys(STATES).map((st) => `<li><a href="${href(`/tides/${stateSlug(st)}/`)}">${esc(STATES[st])}</a></li>`).join('')}</ul>`;
  return layout({
    title: 'Tides Near Me: Tide Times & Fishing at Your Spot',
    description: 'Find the tide chart nearest to you: high and low tide times today, the tide curve and the best fishing times, from NOAA. Your location stays on your phone.',
    path: '/tides-near-me/', body, built, data: { kind: 'near' }, crumbs: [['Home', '/'], ['Tides near me', '/tides-near-me/']],
  });
}

/** '2026–27' in a fall or winter window that crosses into the new year, else the year of the window's first day. */
const kingSeason = (day) => {
  const y = +day.slice(0, 4), m = +day.slice(5, 7);
  return m >= 9 ? `${y}–${String(y + 1).slice(2)}` : m <= 3 ? `${y - 1}–${String(y).slice(2)}` : String(y);
};

export function kingTidesPage({ datas, dupNames, built, levelsRaw = new Map() }) {
  const all = [...datas.values()];
  const day = all[0].day;
  const ranked = all.slice().sort((a, b) => b.king.above - a.king.above).slice(0, 40);
  const peakDate = (d) => d.king.top.stamp.slice(0, 10);
  // Which dates have the most places at their 60-day high?
  const countDates = (ds) => {
    const m = new Map();
    for (const d of ds) m.set(peakDate(d), (m.get(peakDate(d)) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  };
  const topDates = countDates(all).slice(0, 5);
  // New and full moons in the window (spring tides follow them by a day or two), in US Eastern dates.
  const from = Date.parse(`${day}T12:00:00Z`);
  const moons = moonPhases(from - 864e5, from + 60 * 864e5).filter((p) => p.quarter % 2 === 0);
  const name = (d) => esc(displayName(d.p, dupNames));
  // Per region: the busiest peak date and the biggest king tide above normal.
  const regionRows = REGIONS.map((r) => {
    const ds = all.filter((d) => r.states.includes(d.p.state));
    if (!ds.length) return '';
    const [date, n] = countDates(ds)[0];
    const top = ds.reduce((a, b) => (b.king.above > a.king.above ? b : a));
    return `<tr><td>${esc(r.name)}</td><td>${shortDate(date)}<br><span class="small muted">${n} of ${ds.length} places</span></td><td><a href="${href(top.p.path)}">${name(top)}</a>${dupNames.has(top.p.name) ? '' : `, ${top.p.state}`}<br><span class="small muted">${ft(top.king.top.v)} on ${shortDate(peakDate(top))}, +${ft(top.king.above)}</span></td></tr>`;
  }).join('');
  // Every round of spring tides in the window: the highest tide at each place within 5 days of the new or full moon.
  const rounds = moons.map((moon) => {
    const peaks = all.map((d) => {
      const highs = d.ext.filter((e) => e.type === 'H' && e.stamp.slice(0, 10) >= d.day && Math.abs(e.t - moon.t) <= 5 * 864e5);
      const top = highs.length ? highs.reduce((a, b) => (b.v > a.v ? b : a)) : null;
      return top && { d, top, above: top.v - d.king.meanHigherHigh };
    }).filter(Boolean);
    if (peaks.length < all.length / 2) return null; // the moon is at the edge of the data
    const dates = new Map();
    for (const x of peaks) dates.set(x.top.stamp.slice(0, 10), (dates.get(x.top.stamp.slice(0, 10)) ?? 0) + 1);
    // The dates when most places peak: every date with at least a tenth of them.
    const busy = [...dates].filter(([, n]) => n >= peaks.length / 10).map(([x]) => x).sort();
    return { moon, busy, foot: peaks.filter((x) => x.above >= 1).length, best: peaks.reduce((a, b) => (b.above > a.above ? b : a)), atPeak: peaks.filter((x) => x.top.t === x.d.king.top.t).length };
  }).filter(Boolean);
  const main = rounds.reduce((a, b) => (b.atPeak > a.atPeak ? b : a));
  const dateSpan = (b) => (b.length > 1 ? `${shortDate(b[0])} to ${shortDate(b.at(-1))}` : shortDate(b[0]));
  const roundRows = rounds.map((x) => `<tr><td><b>${dateSpan(x.busy)}</b><br><span class="small muted">${x.moon.name.toLowerCase()} ${shortDate(localDate(x.moon.t, 'America/New_York'))}</span></td><td>${x.foot} of ${all.length}</td><td><a href="${href(x.best.d.p.path)}">${name(x.best.d)}</a>${dupNames.has(x.best.d.p.name) ? '' : `, ${x.best.d.p.state}`}<br><span class="small muted">${ft(x.best.top.v)} on ${shortDate(x.best.top.stamp.slice(0, 10))}, +${ft(x.best.above)}</span></td></tr>`).join('');
  // How far the real water ran from the tide table over the last 7 days, at the gauges the tide-level guide fetches.
  const gaps = [...levelsRaw].filter(([, rows]) => rows?.length).map(([id, rows]) => ({ d: all.find((x) => x.p.station.id === id), gap: meanGap(rows) })).filter((x) => x.d).sort((a, b) => b.gap - a.gap);
  const sgn = (v) => (Math.abs(v) < 0.05 ? '0.0 ft' : `${v > 0 ? '+' : ''}${ft(v)}`);
  const gapBlock = gaps.length < 5 ? '' : `<h2>Is the water running higher than the tide table?</h2>
<p>The heights on this page are predictions of the tide alone. Over the last 7 days the real water stood above NOAA’s prediction, on average, at <b>${gaps.filter((x) => x.gap > 0.05).length} of ${gaps.length}</b> gauges we checked. Add the gap at the gauge nearest you for a rough idea of what a king tide could really reach if the water stays that high:</p>
<table><thead><tr><th>NOAA gauge</th><th>Average gap, 7 days</th><th>Highest predicted, 60 days</th></tr></thead><tbody>${gaps.map((x) => `<tr><td><a href="${href(x.d.p.path)}">${name(x.d)}</a>${dupNames.has(x.d.p.name) ? '' : `, ${x.d.p.state}`}</td><td><b>${sgn(x.gap)}</b></td><td>${ft(x.d.king.top.v)}<br><span class="small muted">${shortDate(peakDate(x.d))}</span></td></tr>`).join('')}</tbody></table>
<p class="small muted">Measured minus predicted water level, every 6 minutes for the 7 days before this page was built. NOAA’s readings are preliminary. Wind and storms change the gap from day to day. More on this: <a href="${href('/guides/tide-level/')}">predicted vs real tide level</a>.</p>`;
  const aboves = all.map((d) => d.king.above).sort((a, b) => a - b);
  const median = aboves[Math.floor(aboves.length / 2)];
  const first = ranked[0];
  const rows = ranked.map((d, i) => `<tr><td class="num">${i + 1}</td><td><a href="${href(d.p.path)}">${name(d)}</a>${dupNames.has(d.p.name) ? '' : `, ${d.p.state}`}</td><td>${shortDate(peakDate(d))}<br><span class="small muted">${clock(d.king.top.t, d.p.zone)}</span></td><td class="num">${ft(d.king.top.v)}</td><td class="num">+${ft(d.king.above)}</td></tr>`).join('');

  const qa = [
    ['What is a king tide?', 'NOAA calls "king tide" a popular, non-scientific term for an exceptionally high tide. The biggest ones are perigean spring tides: they come when the moon is new or full and at its closest to the Earth in the same few days.'],
    ['When is the next king tide?', `The next big round peaks ${dateSpan(main.busy)}, around the ${main.moon.name.toLowerCase()}. In the next 60 days, the date with the most of our ${all.length} places at their highest predicted tide is ${longDate(topDates[0][0])} (${topDates[0][1]} places). The highest tide above normal is at ${displayName(first.p, dupNames)}, ${first.p.state}: ${ft(first.king.top.v)} on ${shortDate(peakDate(first))}. Every place page shows its own peak.`],
    ['How often do king tides happen?', 'NOAA says perigean spring tides typically happen 6 to 8 times a year. Some places also see their highest tides in particular seasons.'],
    ['How much higher is a king tide?', `NOAA says high tides at a perigean spring tide can be more than a foot higher than at an apogean spring tide, and 3 feet or more higher in Anchorage. Across our ${all.length} places, the median 60-day peak stands ${ft(median)} above that place’s usual daily high.`],
    ['Do king tides cause flooding?', 'Not always. NOAA says that with seasonal changes and rising sea level they can cause minor high tide flooding in low-lying areas, while major coastal flooding usually comes from strong onshore winds and storms. A storm that hits during a king tide can flood far worse.'],
    ['Is a king tide the same as a spring tide?', 'No. A spring tide comes with every new and full moon, about twice a month. A king tide is an unusually high one, usually a spring tide when the moon is also near its closest point to the Earth.'],
  ];

  const body = `
<h1>King Tides ${kingSeason(day)}: Dates and the Highest Tides Ahead</h1>
<p class="muted">${longDate(day)} to ${longDate(new Date(from + 60 * 864e5).toISOString().slice(0, 10))} · ${all.length} places · rebuilt every night</p>
<p>A king tide is simply an unusually high tide. The biggest come when the moon is new or full and close to the Earth at the same time. Below are the dates when the most places reach their highest predicted tide, the peak in each region, and the 40 places whose highest predicted tide stands furthest above their own usual daily high in the next 60 days, all from NOAA predictions.</p>
<p class="note"><b>The biggest round: ${dateSpan(main.busy)}.</b> ${main.atPeak} of our ${all.length} places reach their highest predicted tide of the next 60 days around this ${main.moon.name.toLowerCase()}, and at ${main.foot} of them it is a foot or more above their usual daily high.</p>
<h2>King tide dates this season</h2>
<table><thead><tr><th>When most places peak</th><th>Places 1 ft+ above usual</th><th>Biggest above usual</th></tr></thead><tbody>${roundRows}</tbody></table>
<p class="small muted">One line for each new and full moon in the window: the highest predicted tide at each of our ${all.length} places within 5 days of it. A round where few or no places reach 1 ft above usual is an ordinary spring tide, not a king tide. Find your own beach’s date and time on its page: <a href="${href('/tides-near-me/')}">tides near me</a>.</p>
<h2>Dates with the most places at their peak</h2>
<ul class="places">${topDates.map(([date, n]) => `<li><span>${longDate(date)}</span><span class="r">${n} places</span></li>`).join('')}</ul>
<p class="small muted">${moons.map((p) => `${p.name} ${shortDate(localDate(p.t, 'America/New_York'))}`).join(' · ')} (US Eastern dates). Spring tides, and most king tides, follow the new and full moon by a day or two.</p>
<h2>King tides by region</h2>
<table><thead><tr><th>Region</th><th>Busiest peak date</th><th>Biggest above normal</th></tr></thead><tbody>${regionRows}</tbody></table>
<h2>Top 40 king tides</h2>
<table><thead><tr><th class="num">#</th><th>Place</th><th>When</th><th class="num">Height</th><th class="num">Above usual</th></tr></thead><tbody>${rows}</tbody></table>
<p class="small muted">"Above usual" = the peak minus the average of each day's higher high tide at that station over the same 60 days. Heights in feet above MLLW. These are astronomical predictions: onshore wind, low air pressure and storm surge can add more, and flooding depends on local ground height. Not for navigation.</p>
${gapBlock}
<h2>What is a king tide?</h2>
<p>NOAA calls “king tide” a popular, non-scientific term for exceptionally high tides. Higher-than-normal tides come around a new or full moon, when the sun and moon pull in line (<a href="${href('/guides/spring-tide-vs-neap-tide/')}">spring tides</a>), and when the moon is at perigee, its closest to the Earth. When both happen together, scientists call it a <b>perigean spring tide</b>. NOAA says these typically happen 6 to 8 times a year, and that their high tides can be more than a foot higher than at an apogean spring tide, when the moon is farthest away; in Anchorage, 3 feet or more. The same days bring the lowest low tides, which is why they are also the best days for <a href="${href('/guides/minus-tide/')}">minus tides</a>, <a href="${href('/guides/tide-pools-near-me/')}">tide pooling</a> and <a href="${href('/guides/clamming-tides/')}">clamming</a>.</p>
<h2>Will a king tide flood my street?</h2>
<p>Usually not on its own. NOAA says perigean spring tides don’t always flood the coast, but together with seasonal changes and rising sea level they can cause minor “high tide flooding” in low-lying areas. Major coastal flooding typically comes from strong onshore winds and storm pressure changes, and a storm that arrives during a king tide can flood far worse than either alone (see <a href="${href('/guides/storm-tide-vs-storm-surge/')}">storm tide vs storm surge</a>). For the places with the biggest everyday tides, see <a href="${href('/guides/highest-tides-in-the-us/')}">the highest tides in the US</a>. For flood forecasts, check NOAA’s monthly high tide flooding outlook and your local National Weather Service office, not a tide table.</p>
<h2>See and photograph king tides</h2>
<p>Some states run citizen-science projects that ask people to photograph king tides to show what higher seas will look like. Washington Sea Grant’s king tides program asks for photos of important waterfront spots, posted to the MyCoast website or app, and the California Coastal Commission runs the California King Tides Project. Stay off seawalls, jetties and flooded roads, and never turn your back on the waves.</p>
<h2>King tide questions</h2>
${faqHtml(qa)}
<h2>Sources</h2>
<ul class="list small"><li><a href="https://oceanservice.noaa.gov/facts/kingtide.html" rel="noopener">NOAA Ocean Service: What is a king tide?</a></li><li><a href="https://oceanservice.noaa.gov/facts/perigean-spring-tide.html" rel="noopener">NOAA Ocean Service: What is a perigean spring tide?</a></li><li><a href="https://tidesandcurrents.noaa.gov/high-tide-flooding/monthly-outlook.html" rel="noopener">NOAA: monthly high tide flooding outlook</a></li><li><a href="https://waseagrant.uw.edu/our-programs/coastal-hazards-climate-resilience/king-tides/" rel="noopener">Washington Sea Grant: king tides program</a></li><li><a href="https://www.coastal.ca.gov/kingtides/" rel="noopener">California Coastal Commission: California King Tides Project</a></li><li><a href="https://tidesandcurrents.noaa.gov/" rel="noopener">NOAA tide predictions (CO-OPS)</a></li></ul>`;
  return layout({
    title: `King Tides ${kingSeason(day)}: Dates & Highest Tides`,
    description: `King tide dates for the next 60 days at ${all.length} US places. Biggest round: ${dateSpan(main.busy)}. Heights, times and the real water level, from NOAA.`,
    path: '/king-tides/', body, built, crumbs: [['Home', '/'], ['King tides', '/king-tides/']],
    jsonld: [faqLd(qa)],
  });
}

export function fishingTimesPage({ datas, dupNames, built }) {
  const all = [...datas.values()];
  const day = all[0].day;
  const sections = REGIONS.map((r) => {
    const ds = all.filter((d) => r.states.includes(d.p.state));
    if (!ds.length) return '';
    const rows = ds.map((d) => {
      const b = d.today.best;
      return `<tr><td><a href="${href(d.p.path)}">${esc(displayName(d.p, dupNames))}</a>${dupNames.has(d.p.name) ? '' : `, ${d.p.state}`}</td><td>${b ? `<b>${clock(b.start, d.p.zone)}–${clock(b.end, d.p.zone)}</b><br><span class="small muted">${esc(windowLine(b))}</span>` : '–'}</td><td>${rating(d.today.rating)}</td></tr>`;
    }).join('');
    return `<h2>${esc(r.name)}</h2><table><thead><tr><th>Place</th><th>Best window today (local)</th><th>Day</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join('');
  const fours = all.filter((d) => d.today.rating === 4).length;
  // The week ahead: how many places rate each day 3 or 4, and the moon that day.
  const ratingOn = (d, date) => d.days.find((f) => f.date === date)?.rating;
  const week = all[0].days.map((f) => ({
    date: f.date, moon: f.moon,
    n4: all.filter((d) => ratingOn(d, f.date) === 4).length,
    n3: all.filter((d) => ratingOn(d, f.date) === 3).length,
  }));
  const bestDay = week.reduce((a, b) => (b.n4 * 10 + b.n3 > a.n4 * 10 + a.n3 ? b : a));
  const weekRows = week.map((w) => `<tr><td>${shortDate(w.date)}</td><td class="num">${w.n4}</td><td class="num">${w.n3}</td><td class="small">${esc(w.moon.name)}, ${Math.round(w.moon.fraction * 100)}%</td></tr>`).join('');
  // Today's top windows: 4-dot windows at places rated 4, in coast order, capped at 12.
  const top = all.filter((d) => d.today.rating === 4 && d.today.best?.score === 4).slice(0, 12);
  const topList = top.length
    ? `<ul class="places">${top.map((d) => `<li><span><a href="${href(d.p.path)}">${esc(displayName(d.p, dupNames))}</a>${dupNames.has(d.p.name) ? '' : `, ${d.p.state}`}<br><span class="small muted">${esc(windowLine(d.today.best))}</span></span><span class="r"><b>${clock(d.today.best.start, d.p.zone)}–${clock(d.today.best.end, d.p.zone)}</b></span></li>`).join('')}</ul>`
    : '<p class="muted">No place has a 4-dot window on a 4-rated day today.</p>';
  const qa = [
    ['What are the best fishing times today?', `It depends on the place: the tables on this page give the single best window today at each of ${all.length} coastal spots, in local time. ${fours} of them get our top day rating today.`],
    ['Which day this week is best for fishing?', `By our rating, ${longDate(bestDay.date)}: ${bestDay.n4} places rate it 4 of 4 and ${bestDay.n3} rate it 3. Top ratings cluster within 2 days of a new or full moon, because that is one of the three things the rating counts.`],
    ['What tide is best for fishing?', 'We rate a window higher when its middle falls in a strongly moving tide, the middle third of a rise or a fall, when the current is usually strongest. Many anglers prefer a moving tide over slack water, but the best stage differs by species and spot.'],
    ['Do solunar tables really work?', 'The evidence is weak. Studies of catch rates against the moon have found small effects, no effect, or effects that vary by species and place. Treat solunar windows as a tie-breaker, not a promise; weather, water temperature and where you fish matter more.'],
  ];
  const body = `
<h1>Best Fishing Times Today</h1>
<p class="muted">${longDate(day)} · solunar periods plus tide movement, for ${all.length} places</p>
<p>${fours} of ${all.length} places get our top rating today. Each line shows the single best window; open a place for all of them, the tide curve and the week ahead. The science behind solunar tables is weak, and <a href="${href('/how-we-rate-fishing-times/')}">we explain how we rate</a>.</p>
<h2>Top windows today</h2>
${topList}
<p class="small muted">4-dot windows (a major period on a moving tide near sunrise or sunset) at places rated 4 of 4 today, local time${top.length === 12 ? '; first 12 in coast order' : ''}.</p>
<h2>Best fishing days this week</h2>
<table><thead><tr><th>Day</th><th class="num">Places rated 4</th><th class="num">Rated 3</th><th>Moon</th></tr></thead><tbody>${weekRows}</tbody></table>
<p class="small muted">Out of ${all.length} places. The moon is computed for the first place on our list; its phase is the same everywhere on a given day. For the tides themselves, see <a href="${href('/king-tides/')}">king tides</a> and <a href="${href('/guides/spring-tide-vs-neap-tide/')}">spring and neap tides</a>.</p>
${sections}
<h2>Fishing time questions</h2>
${faqHtml(qa)}`;
  return layout({
    title: 'Best Fishing Times Today: Solunar & Tide Windows',
    description: `Today's best fishing windows for ${all.length} US coastal spots: solunar major and minor periods matched with moving tides, sunrise and sunset. Rated 1 to 4.`,
    path: '/fishing-times/', body, built, crumbs: [['Home', '/'], ['Fishing times', '/fishing-times/']],
    jsonld: [faqLd(qa)],
  });
}
