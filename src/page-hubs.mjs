// Home, state hubs, tides near me, king tides, fishing times.
import { layout, esc, href, abs, rating } from './html.mjs';
import { clock, longDate, shortDate, monthDay } from './time.mjs';
import { ft } from './tides.mjs';
import { STATES, REGIONS, stateSlug } from './geo.mjs';
import { RATING_WORD } from './fishing.mjs';
import { displayName, windowLine } from './page-place.mjs';
import { moonIllumination, phaseName } from './astro.mjs';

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
<h2>Tide charts by state</h2>
${regions}
${guides.length ? `<h2>Guides</h2>\n<ul class="guides">${guides.slice(0, 6).map((g) => `<li><a href="${href(g.path)}">${esc(g.nav)}</a> <span class="muted small">${esc(g.dek)}</span></li>`).join('')}</ul>\n<p><a href="${href('/guides/')}">All guides</a></p>` : ''}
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

export function kingTidesPage({ datas, dupNames, built }) {
  const all = [...datas.values()];
  const day = all[0].day;
  const ranked = all.slice().sort((a, b) => b.king.above - a.king.above).slice(0, 40);
  // Which dates have the most places at their 60-day high?
  const byDate = new Map();
  for (const d of all) { const k = d.king.top.stamp.slice(0, 10); byDate.set(k, (byDate.get(k) ?? 0) + 1); }
  const topDates = [...byDate.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  // New and full moons in the window (spring tides follow them by a day or two).
  const moons = [];
  let prev = null;
  for (let i = 0; i <= 60; i++) {
    const t = Date.parse(`${day}T12:00:00Z`) + i * 864e5;
    const ph = moonIllumination(t).phase;
    if (prev !== null) {
      if (prev > 0.9 && ph < 0.1) moons.push(['New moon', t]);
      if (prev < 0.5 && ph >= 0.5) moons.push(['Full moon', t]);
    }
    prev = ph;
  }
  const rows = ranked.map((d, i) => `<tr><td class="num">${i + 1}</td><td><a href="${href(d.p.path)}">${esc(displayName(d.p, dupNames))}</a>, ${d.p.state}</td><td>${shortDate(d.king.top.stamp.slice(0, 10))}<br><span class="small muted">${clock(d.king.top.t, d.p.zone)}</span></td><td class="num">${ft(d.king.top.v)}</td><td class="num">+${ft(d.king.above)}</td></tr>`).join('');
  const body = `
<h1>King Tides: Highest Predicted Tides, Next 60 Days</h1>
<p class="muted">${longDate(day)} to ${longDate(new Date(Date.parse(`${day}T12:00:00Z`) + 60 * 864e5).toISOString().slice(0, 10))} · ${all.length} places · rebuilt every night</p>
<p>A king tide is simply an unusually high tide. They come when the moon is new or full and close to the Earth, and when the Earth is near the sun in winter. Below are the places whose highest predicted tide stands furthest above their own usual daily high in the next 60 days.</p>
<h2>Dates with the most places at their peak</h2>
<ul class="places">${topDates.map(([date, n]) => `<li><span>${longDate(date)}</span><span class="r">${n} places</span></li>`).join('')}</ul>
<p class="small muted">${moons.map(([n, t]) => `${n} around ${shortDate(new Date(t).toISOString().slice(0, 10))}`).join(' · ')} (UTC dates).</p>
<h2>Top 40 king tides</h2>
<table><thead><tr><th class="num">#</th><th>Place</th><th>When</th><th class="num">Height</th><th class="num">Above usual</th></tr></thead><tbody>${rows}</tbody></table>
<p class="small muted">"Above usual" = the peak minus the average of each day's higher high tide at that station over the same 60 days. Heights in feet above MLLW. These are astronomical predictions: onshore wind, low air pressure and storm surge can add more, and flooding depends on local ground height. Not for navigation.</p>`;
  return layout({
    title: 'King Tides: Highest Predicted Tides, Next 60 Days',
    description: `The highest predicted tides at ${all.length} US places over the next 60 days, ranked by how far they rise above normal. Peak date: ${longDate(topDates[0][0])}. From NOAA.`,
    path: '/king-tides/', body, built, crumbs: [['Home', '/'], ['King tides', '/king-tides/']],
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
      return `<tr><td><a href="${href(d.p.path)}">${esc(displayName(d.p, dupNames))}</a>, ${d.p.state}</td><td>${b ? `<b>${clock(b.start, d.p.zone)}–${clock(b.end, d.p.zone)}</b><br><span class="small muted">${esc(windowLine(b))}</span>` : '–'}</td><td>${rating(d.today.rating)}</td></tr>`;
    }).join('');
    return `<h2>${esc(r.name)}</h2><table><thead><tr><th>Place</th><th>Best window today (local)</th><th>Day</th></tr></thead><tbody>${rows}</tbody></table>`;
  }).join('');
  const fours = all.filter((d) => d.today.rating === 4).length;
  const body = `
<h1>Best Fishing Times Today</h1>
<p class="muted">${longDate(day)} · solunar periods plus tide movement, for ${all.length} places</p>
<p>${fours} of ${all.length} places get our top rating today. Each line shows the single best window; open a place for all of them, the tide curve and the week ahead. The science behind solunar tables is weak, and <a href="${href('/how-we-rate-fishing-times/')}">we explain how we rate</a>.</p>
${sections}`;
  return layout({
    title: 'Best Fishing Times Today: Solunar & Tide Windows',
    description: `Today's best fishing windows for ${all.length} US coastal spots: solunar major and minor periods matched with moving tides, sunrise and sunset. Rated 1 to 4.`,
    path: '/fishing-times/', body, built, crumbs: [['Home', '/'], ['Fishing times', '/fishing-times/']],
  });
}
