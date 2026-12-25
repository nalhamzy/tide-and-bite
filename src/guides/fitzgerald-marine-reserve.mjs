// Target: "fitzgerald marine reserve" (Keyword Planner US 1K–10K, measured 2026-12-12 by the main session).
// Bands: ops/growth/tide-and-bite-seo/keyword-map.md in the studio repo.
// Google results 2026-12-12 (US, web search): San Mateo County Parks pages, Friends of Fitzgerald Marine Reserve,
// Lonely Planet, Expedia, NOAA's Monterey Bay sanctuary map, blogs. The Friends' page gives the tide to aim for
// (1 ft or less) and the county gives the hours, but neither lists which days both line up. Ours: every daylight low of
// 1 ft or lower in the next 30 days that falls inside the county's posted hours, from NOAA's Pillar Point Harbor
// station (3 miles from the reserve), plus the current ramp closure and the rules. Facts checked 2026-12-12 on San
// Mateo County Parks (reserve, hours, regulations, closures pages) and Friends of Fitzgerald Marine Reserve.
// 2026-12-20: rewritten around how long the water stays at or under 1 ft while the reserve is open. A low tide after
// closing time still gives good hours before it (Christmas Eve 2026: low at 5:10 pm, reserve shuts at 5), so listing only
// the lows inside open hours hid some of the best days. Added: the gap measured this week at NOAA's San Francisco
// gauge (the county warns the ocean runs above the tide tables this winter) and NWS alerts in force at build time.
// Hours, closure, regulations, reservations, trails and El Niño pages re-read on 2026-12-20 (county) and the Friends' FAQ.
// Google Search Console 2026-12-20: shown for "fitzgerald tide pools" at 10.
// 2026-12-25: added the plain tide chart (today + 14 days of NOAA highs and lows). Search Console, 28 days: 48
// impressions, 0 clicks, position 9.2; top query "fitzgerald marine reserve tide chart", also "low tide fitzgerald
// marine reserve". Google showed the Friends' low-tide page, tides.net, NOAA and thetidewindow.com for it, and this
// page had visiting hours but no chart. Closure and hours pages re-read on 2026-12-25.
import { sunTimes } from '../astro.mjs';
import { addDays, localDate, localToUtc } from '../time.mjs';
import { cosineCurve, lowWindows, meanGap } from '../tides.mjs';

const DAYS = 30;
const MAX = 1.0; // ft; Friends of Fitzgerald Marine Reserve: "1' or less"
const CHART_DAYS = 14; // rows in the high/low table
const MIN_MS = 45 * 6e4; // shorter visits are not worth the walk round to the stairs
const STATION = '9414131'; // Pillar Point Harbor, Half Moon Bay: a NOAA reference station with its own predictions
const GAUGE = '9414290'; // San Francisco: the nearest NOAA gauge that measures the real water level
const SPOT = '37.52,-122.515'; // Moss Beach, for National Weather Service alerts

/** Second Sunday of March (US daylight time starts) and first Monday of September (Labor Day) for a year. */
const nthWeekday = (y, m, dow, n) => { const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay(); return 1 + ((dow - first + 7) % 7) + 7 * (n - 1); };

/** Closing hour (24 h) from San Mateo County Parks' posted schedule (2026 page). The reserve opens at 8 a.m. */
function closingHour(date) {
  const y = +date.slice(0, 4), m = +date.slice(5, 7), d = +date.slice(8, 10);
  if (m === 11 && d >= 2) return 17;
  if (m === 12 || m <= 2) return 17;
  if (m === 3) return d < nthWeekday(y, 3, 0, 2) ? 18 : 19;
  if (m >= 4 && m <= 8) return 20;
  if (m === 9) return d <= nthWeekday(y, 9, 1, 1) ? 20 : 19;
  if (m === 10) return d <= 11 ? 19 : 18;
  return 18; // November 1
}

/** Days in the next 30 when the water is at or under `MAX` (less `gap`) while the reserve is open and it is light. */
function openDays(k, d, gap = 0) {
  const { zone, lat, lon } = d.p;
  const t0 = localToUtc(`${d.day} 00:00`, zone);
  const points = k.curve(STATION, zone) ?? cosineCurve(d.ext, t0, t0 + DAYS * 864e5);
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    if (sun.sunrise === null || sun.sunset === null) continue;
    const from = Math.max(localToUtc(`${date} 08:00`, zone), sun.sunrise);
    const to = Math.min(localToUtc(`${date} ${closingHour(date)}:00`, zone), sun.sunset);
    const best = lowWindows(points, MAX - gap, from, to).filter((w) => w.end - w.start >= MIN_MS).sort((a, b) => (b.end - b.start) - (a.end - a.start))[0];
    if (!best) continue;
    // NOAA's own low, if it is the turning point inside (or just after) this window.
    const low = d.ext.find((e) => e.type === 'L' && e.stamp.startsWith(date) && e.t >= best.start && e.t <= best.end + 3 * 36e5);
    out.push({ date, ...best, noaaLow: low ?? null, sunset: sun.sunset, close: closingHour(date) });
  }
  return out;
}

const fmt = (k, v) => k.ft(Math.abs(v) < 0.05 ? 0 : v);
/** '2:45 to 4:54 pm' */
const span = (k, a, b, zone) => {
  const [x, y] = [k.clock(a, zone), k.clock(b, zone)];
  return x.slice(-2) === y.slice(-2) ? `${x.slice(0, -3)} to ${y}` : `${x} to ${y}`;
};
/** '2:45–4:54 pm', kept on one line in the table */
const dash = (k, a, b, zone) => `<span style="white-space:nowrap">${span(k, a, b, zone).replace(' to ', '–')}</span>`;

/** What the San Francisco gauge measured above (+) or below the tide table over the last 7 days, in feet; null if it was down. */
function weekGap(k) {
  const rows = k.level(GAUGE);
  return rows?.length ? meanGap(rows) : null;
}

/** NOAA's highs and lows for one local day. */
const dayExt = (d, date) => d.ext.filter((e) => e.stamp.startsWith(date));

/** '3:42 am (2.8 ft) and 4:54 pm (−1.9 ft)' */
const sayExt = (k, xs, zone) => xs.map((e) => `${k.clock(e.t, zone)} (${k.ft(e.v)})`).join(' and ');

/** One sentence with today's tides, used in the chart block and the FAQ. */
function todayLine(k, d) {
  const xs = dayExt(d, d.day);
  const say = (type, word) => { const l = xs.filter((e) => e.type === type); return l.length ? `${word} tide is at ${sayExt(k, l, d.p.zone)}` : `there is no ${word} tide`; };
  return `On ${k.longDate(d.day)}, ${say('L', 'low')}; ${say('H', 'high')}.`;
}

/** Every NOAA high and low for the next CHART_DAYS days. */
function tideTable(k, d) {
  const { zone, lat, lon } = d.p;
  const cell = (xs) => xs.map((e) => {
    const t = `${k.clock(e.t, zone)} <span class="small">${k.ft(e.v)}</span>`;
    return `<span style="white-space:nowrap">${e.type === 'L' && e.v <= MAX ? `<b>${t}</b>` : t}</span>`;
  }).join('<br>') || '–';
  const rows = Array.from({ length: CHART_DAYS }, (_, i) => {
    const date = addDays(d.day, i);
    const xs = dayExt(d, date);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    return `<tr><td class="d">${k.esc(k.shortDate(date)).replace(', ', '<br>')}</td><td>${cell(xs.filter((e) => e.type === 'L'))}</td><td>${cell(xs.filter((e) => e.type === 'H'))}</td><td class="ss">${k.clock(sun.sunset, zone)}</td></tr>`;
  }).join('');
  return `<h2 id="tide-chart">Fitzgerald Marine Reserve tide chart: today and the next two weeks</h2>
<p>${k.esc(todayLine(k, d))}</p>
<table class="week"><thead><tr><th>Day</th><th>Low tide</th><th>High tide</th><th class="ss">Sunset</th></tr></thead><tbody>${rows}</tbody></table>
<p class="small muted">Bold: low tides of ${k.ft(MAX)} or less, low enough for the pools, at any hour. Many of them are after dark or after closing time: the <a href="#when">visiting hours above</a> leave those out. Pacific time, NOAA predictions for Pillar Point Harbor, feet above MLLW.</p>`;
}

/** The alert lines: what the National Weather Service had in force for Moss Beach when the page was built. */
function alertBox(k, zone) {
  const link = '<a href="https://forecast.weather.gov/MapClick.php?lat=37.52&amp;lon=-122.515" rel="noopener">National Weather Service forecast for Moss Beach</a>';
  const on = (k.alerts(SPOT) ?? []).filter((a) => !a.end || a.end > localToUtc(`${k.get('CA/half-moon-bay').day} 08:00`, zone)); // skip ones over before the next opening
  if (!on.length) return `<p class="note"><b>Check the surf first.</b> Big waves make the reef dangerous however low the tide is. Look at the ${link} on the day.</p>`;
  const names = [...new Map(on.map((a) => [a.event, a])).values()];
  return `<p class="note"><b>Weather alerts for this coast:</b> ${names.map((a) => `${k.esc(a.event)}${a.end ? ` (until ${k.esc(k.shortDate(localDate(a.end, zone)))}, ${k.clock(a.end, zone)})` : ''}`).join('; ')}. In force when this page was built on ${k.esc(k.shortDate(localDate(k.built, zone)))} at ${k.clock(k.built, zone)} Pacific. Big waves make the reef dangerous however low the tide is, so read the ${link} before you go.</p>`;
}

export default {
  slug: 'fitzgerald-marine-reserve',
  kind: 'coast',
  published: '2026-12-12',
  updated: '2026-12-25',
  nav: 'Fitzgerald Marine Reserve tide pools',
  dek: 'Tide chart for Moss Beach, the hours when the pools are uncovered while the reserve is open, and the way round the closed ramp.',
  title: 'Fitzgerald Marine Reserve Tide Chart & Tide Pool Hours',
  description: 'Low and high tides at Fitzgerald Marine Reserve today and for two weeks, and the exact hours the pools are uncovered while the gate is open. From NOAA.',
  h1: 'Fitzgerald Marine Reserve tide chart, and the best hours for the tide pools',
  lede: 'The Fitzgerald tide pools at Moss Beach, on the San Mateo County coast north of Half Moon Bay, show themselves only when the water is at about 1 foot or lower, and the reserve is only open from 8 a.m. to a closing time that moves with the season. This page puts the two together: the hours in each of the next 30 days when the water is low enough, it is light, and the gate is open. Below that is the full tide chart for the next two weeks. Both are worked out again every night from NOAA predictions.',
  places: (p) => p.state === 'CA' && ['half-moon-bay', 'pacifica', 'san-francisco'].includes(p.slug),
  related: ['tide-pools-near-me', 'minus-tide', 'la-jolla-tide-pools', 'laguna-beach-tide-pools'],
  curves: [STATION],
  levels: [GAUGE],
  alerts: [SPOT],
  live: (k) => {
    const hmb = k.get('CA/half-moon-bay');
    const z = hmb.p.zone;
    const rows = openDays(k, hmb);
    const gap = weekGap(k);
    const high = gap !== null && gap >= 0.15; // the real water has been running above the table
    const safe = new Map((high ? openDays(k, hmb, gap) : []).map((r) => [r.date, r]));
    const next = rows[0];
    const best = [...rows].sort((a, b) => a.low.v - b.low.v)[0];
    const weekend = rows.filter((r) => [0, 6].includes(new Date(`${r.date}T12:00:00Z`).getUTCDay())).sort((a, b) => a.low.v - b.low.v)[0];
    const line = (r) => `${k.esc(k.shortDate(r.date))}, <b>${span(k, r.start, r.end, z)}</b>`;
    const lowNote = (r) => (!r.noaaLow ? '' : r.noaaLow.t <= r.end ? `at ${k.clock(r.noaaLow.t, z)}` : 'still falling');
    const table = rows.length
      ? `<table class="week"><thead><tr><th>Day</th><th>Go between</th><th class="num">Lowest</th></tr></thead><tbody>${rows.map((r) => {
        const s = safe.get(r.date);
        const adj = high ? `<br><span class="small muted">${s ? `+${k.ft(gap)}: ${dash(k, s.start, s.end, z)}` : `+${k.ft(gap)}: too high`}</span>` : '';
        return `<tr><td class="d">${k.esc(k.shortDate(r.date)).replace(', ', '<br>')}</td><td><b>${dash(k, r.start, r.end, z)}</b>${adj}</td><td class="num"><b>${fmt(k, r.low.v)}</b><br><span class="small muted">${lowNote(r)}</span></td></tr>`;
      }).join('')}</tbody></table>`
      : `<p class="muted">The water does not drop to ${k.ft(MAX)} during open daylight hours in the next 30 days.</p>`;
    const gapLine = gap === null
      ? '<p>NOAA’s San Francisco gauge sent no readings this week, so compare the real water with the prediction on <a href="https://tidesandcurrents.noaa.gov/waterlevels.html?id=9414290" rel="noopener">its live page</a> before you go.</p>'
      : `<p><b>The real water can be higher than the table.</b> Over the last 7 days NOAA’s San Francisco gauge, the nearest one that measures the sea, read <b>${k.ft(Math.abs(gap))} ${gap >= 0 ? 'above' : 'below'}</b> the prediction on average.${k.day < '2027-04-01' ? ' San Mateo County warned in October 2026 that the ocean is running 1 to 2 feet higher than tide tables typically indicate this El Niño winter.' : ''}${high ? ` The grey line under each time shows what is left of it if the water stays ${k.ft(gap)} high. Days that keep a long grey window are the better bet.` : ''}</p>`;
    return `<p>Just want the times? Go to the <a href="#tide-chart">tide chart</a>.</p>
<h2 id="when">When the tide pools are uncovered, next 30 days</h2>
${next ? `<ul class="places"><li><span>Next chance</span><span class="r">${line(next)}</span></li><li><span>Lowest water</span><span class="r">${line(best)}<br>down to ${fmt(k, best.low.v)}</span></li>${weekend ? `<li><span>Best weekend day</span><span class="r">${line(weekend)}<br>down to ${fmt(k, weekend.low.v)}</span></li>` : ''}</ul>` : ''}
${alertBox(k, z)}
${gapLine}
${table}
${rows.some((r) => r.noaaLow && r.noaaLow.t > r.end) ? '<p class="small muted">“Still falling”: the tide is at its lowest after closing time or sunset, so the water goes on dropping until you have to leave. Go for the last part of the window.</p>\n' : ''}<p class="small muted">The times run from when NOAA’s predicted tide drops to ${k.ft(MAX)} until it rises back above it, or the reserve closes, or the sun sets, whichever comes first; visits under 45 minutes are left out. Plan to be back at your car by closing time. Predictions are for NOAA’s Pillar Point Harbor station (${STATION}), about 3 miles south of the reserve, in feet above mean lower low water (MLLW). Worked out ${k.esc(k.longDate(k.day))}. Not for navigation. Every high and low: <a href="${k.href(hmb.p.path)}">Half Moon Bay tide chart</a>.</p>
${tideTable(k, hmb)}`;
  },
  sections: [
    { h: 'Getting to the pools: the ramp is closed', html: `<p>The reserve is at 200 Nevada Avenue in Moss Beach. The usual ramp from the parking lot to the pools is damaged, and San Mateo County Parks says it is closed indefinitely (notice of August 26, 2026, still up on December 25). The county’s way round:</p>
<ol><li>Park at the reserve lot and take the California Coastal Trail to Cypress Avenue, about 0.3 miles.</li><li>Turn right on Cypress Avenue.</li><li>Go down the Seal Cove stairs to the beach.</li></ol>
<p>Allow time for that walk at both ends, and check the <a href="https://www.smcgov.org/parks/news/fitzgerald-marine-reserve-closures" rel="noopener">county’s closures page</a> first. Entry and parking are free, according to the Friends of Fitzgerald Marine Reserve. Restrooms and three picnic tables are near the entrance, the only place you may picnic. The Friends warn that the slippery reef and the beach stairs can be hard for small children.</p>` },
    { h: 'What tide you need, and when to arrive', html: `<p>The Friends of Fitzgerald Marine Reserve say the best time is when the tide is predicted to be 1 foot or less, and to plan on being out there from at least an hour before low tide to an hour after. On a zero or <a href="/guides/minus-tide/">minus tide</a> you may have two hours or more on each side. High waves cut that short.</p>
<p>In winter the lowest tides here come in the afternoon, close to closing time. If the low is at 5 p.m. and the gate shuts at 5, the pools are already uncovered in the two hours before: that is why the table gives the hours to go, not just the time of the low. The best runs of days come around each new and full moon (<a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>), the same days as the <a href="/king-tides/">king tides</a>, when the morning high tide is unusually high too.</p>` },
    { h: 'Opening hours', html: `<p>The reserve opens at 8 a.m. every day, holidays included. San Mateo County Parks’ posted closing times:</p>
<table><thead><tr><th>Dates</th><th>Closes</th></tr></thead><tbody><tr><td>November 2 to the end of February 2027</td><td>5 p.m.</td></tr><tr><td>March, before daylight saving time starts</td><td>6 p.m.</td></tr><tr><td>March, after it starts</td><td>7 p.m.</td></tr><tr><td>April to Labor Day</td><td>8 p.m.</td></tr><tr><td>After Labor Day to October 11</td><td>7 p.m.</td></tr><tr><td>October 12 to November 1</td><td>6 p.m.</td></tr></tbody></table>
<p>The county can change them for weather or emergencies. Phone: (650) 728-3584.</p>` },
    { h: 'The rules', html: `<p>The reserve is part of the Montara State Marine Reserve, a marine protected area, and the county’s rules are strict:</p>
<ul><li><b>Look only.</b> Don’t touch or handle animals, and don’t pull sea stars, mussels or limpets off the rocks. Step around beds of mussels, barnacles and anemones.</li>
<li><b>Take nothing.</b> No shells, rocks, plants, driftwood or marine life, and no fishing. Don’t put animals in buckets or any container, even for a moment.</li>
<li><b>No dogs at the tidepools.</b> Leashed dogs are allowed on the Coastal Trail only.</li>
<li><b>Give seals room:</b> stay at least 300 feet from any marine mammal. Harbor seals rest here all year, and March to June is pupping season.</li>
<li><b>Groups of 15 or more need a reservation</b>, by phone at (650) 363-4021, Monday to Thursday, 7:30 a.m. to 5 p.m. Smaller groups can just come.</li>
<li>No drones, no fires, no smoking.</li></ul>` },
    { h: 'What you can see', html: `<p>The Friends list the zones from the top down. How far down you get depends on the tide:</p>
<table><thead><tr><th>Zone</th><th>Out of the water</th><th>Look for</th></tr></thead><tbody><tr><td>High tide zone</td><td>35 to 75% of the time</td><td>black turban snails, aggregating anemones</td></tr><tr><td>Mid-tide zone</td><td>7 to 35%</td><td>ochre sea stars, California mussels, barnacles, giant green anemones, sculpins</td></tr><tr><td>Low tide zone</td><td>under 7%: a few hours on the year’s lowest tides</td><td>brooding anemones, lined chitons, sea lemons (a nudibranch)</td></tr></tbody></table>
<p>Wear shoes that grip and that can get wet. If the tide is wrong on your day, the bluff trails are open and have wide ocean views, or try another spot: <a href="/guides/tide-pools-near-me/">tide pools near me</a> lists the coming low tides at parks from San Diego to Maine, and the <a href="/tides/california/pacifica/">Pacifica</a> and <a href="/tides/california/san-francisco/">San Francisco</a> pages have the tides up the coast.</p>` },
  ],
  faq: (k) => {
    const hmb = k.get('CA/half-moon-bay');
    const z = hmb.p.zone;
    const rows = openDays(k, hmb);
    const low3 = [...rows].sort((a, b) => a.low.v - b.low.v).slice(0, 3).sort((a, b) => a.date.localeCompare(b.date));
    return [
      ['What time is low tide at Fitzgerald Marine Reserve today?', `${todayLine(k, hmb)} These are NOAA predictions for Pillar Point Harbor, about 3 miles south. The pools need 1 foot or less, in daylight, while the reserve is open.`],
      ['When is the best time to see the Fitzgerald tide pools?', low3.length ? `In the next 30 days the water gets lowest during open hours on ${low3.map((r) => `${k.shortDate(r.date)} (${span(k, r.start, r.end, z)}, down to ${fmt(k, r.low.v)})`).join('; ')}. These are NOAA predictions: check the surf forecast, because big waves or high water can spoil a good tide.` : 'When the predicted tide is 1 foot or lower while the reserve is open. There is no such time in the next 30 days.'],
      ['What tide is best for the Fitzgerald Marine Reserve?', 'A predicted tide of 1 foot or less, according to the Friends of Fitzgerald Marine Reserve. Be there from at least an hour before low tide. A minus tide uncovers more and lasts longer.'],
      ['What are the Fitzgerald Marine Reserve hours?', 'It opens at 8 a.m. every day, including holidays. San Mateo County Parks closes it at 5 p.m. from November 2 through February 2027, and as late as 8 p.m. from April through Labor Day.'],
      ['Is the ramp to the Fitzgerald tide pools open?', 'No. The county says the ramp is damaged and closed indefinitely. Walk the California Coastal Trail from the parking lot to Cypress Avenue, about 0.3 miles, turn right and take the Seal Cove stairs down.'],
      ['Does it cost anything to visit?', 'No. The Friends of Fitzgerald Marine Reserve say there is no cost for individual admission or parking. Groups of 15 or more need a reservation.'],
      ['Are dogs allowed at Fitzgerald Marine Reserve?', 'Not at the tidepools. San Mateo County Parks allows dogs on leash on the Coastal Trail only.'],
      ['Can you take shells from Fitzgerald Marine Reserve?', 'No. The reserve is inside the Montara State Marine Reserve. Taking shells, rocks, plants or marine life is prohibited.'],
    ];
  },
  sources: [
    ['San Mateo County Parks: Fitzgerald Marine Reserve', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve'],
    ['San Mateo County Parks: hours', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve-hours'],
    ['San Mateo County Parks: regulations', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve-regulations'],
    ['San Mateo County Parks: ramp closure', 'https://www.smcgov.org/parks/news/fitzgerald-marine-reserve-closures'],
    ['San Mateo County Parks: group reservations', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve-reservations'],
    ['San Mateo County Parks: trails', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve-trails'],
    ['San Mateo County: El Niño high tides this fall and winter (October 20, 2026)', 'https://www.smcgov.org/parks/news/super-el-nino-high-tides-and-possible-flooding-expected-fallwinter'],
    ['Friends of Fitzgerald Marine Reserve: learn about the tidepools', 'https://fitzgeraldreserve.org/learn-about-the-tidepools'],
    ['Friends of Fitzgerald Marine Reserve: questions and answers', 'https://fitzgeraldreserve.org/faq'],
    ['NOAA tide predictions, Pillar Point Harbor (9414131)', 'https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=9414131'],
    ['NOAA water levels, San Francisco (9414290)', 'https://tidesandcurrents.noaa.gov/waterlevels.html?id=9414290'],
    ['National Weather Service: forecast and alerts for Moss Beach', 'https://forecast.weather.gov/MapClick.php?lat=37.52&lon=-122.515'],
  ],
};
