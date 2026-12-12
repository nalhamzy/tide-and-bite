// /tides/<state>/<place>/ : the core page.
import { layout, esc, href, rating, adSlot, faqHtml, faqLd, TITLE_MAX } from './html.mjs';
import { tideChart } from './chart.mjs';
import { clock, longDate, shortDate, monthDay, zoneAbbr, addDays } from './time.mjs';
import { ft } from './tides.mjs';
import { nearby } from './geo.mjs';
import { RATING_WORD } from './fishing.mjs';
import { partnerLinks } from './partners.mjs';

const range = (a, b, zone) => `${clock(a, zone)}–${clock(b, zone)}`;
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

/** Display name: add the state when the same town name exists in two states (Ocean City, MD / NJ). */
export const displayName = (p, dupNames) => (dupNames.has(p.name) ? `${p.name}, ${p.state}` : p.name);

export function placeTitle(name) {
  for (const t of [`${name} Tide Chart Today & Fishing Times`, `${name} Tide Chart & Fishing Times`, `${name} Tide Chart Today`, `${name} Tides`]) {
    if (t.length <= TITLE_MAX) return t;
  }
  throw new Error(`no title fits for ${name}`);
}

export function windowLine(w) {
  const bits = [w.why];
  if (w.tide) bits.push(`${w.tide} tide`);
  if (w.light) bits.push(`near ${w.light}`);
  return bits.join(' · ');
}

function tideSummary(ext, zone) {
  const h = ext.filter((e) => e.type === 'H').map((e) => clock(e.t, zone));
  const l = ext.filter((e) => e.type === 'L').map((e) => clock(e.t, zone));
  return { h, l };
}

export function placePage({ d, all, dupNames, built, guides = [], regions = [] }) {
  const { p, today, days, king, week } = d;
  const z = p.zone;
  const name = displayName(p, dupNames);
  const tzLabel = zoneAbbr(today.start + 12 * 36e5, z);
  const station = p.station;
  const { h: hs, l: ls } = tideSummary(today.ext, z);
  const chart = tideChart({ day: today, points: d.points, ext: today.ext, zone: z });
  const best = today.best;
  const coverage = [...p.aliases, ...p.also];

  const title = placeTitle(name);
  const description = `${name} tides for ${monthDay(d.day)}: high ${list(hs)}, low ${list(ls)} (${tzLabel}). Best fishing times, sunrise, moon phase and a 7-day tide table from NOAA.`;

  // ---- FAQ, answered with this page's own numbers
  const extList = (type) => today.ext.filter((e) => e.type === type).map((e) => `${clock(e.t, z)} (${ft(e.v)})`);
  const qa = [
    [`When is high tide in ${name} today?`,
      `On ${longDate(d.day)}, high tide at ${station.name} is at ${list(extList('H'))}. Low tide is at ${list(extList('L'))}. Times are ${tzLabel}; heights are above mean lower low water.`],
    [`What is the best time to fish in ${name} today?`,
      best
        ? `Our best window today is ${range(best.start, best.end, z)}: ${windowLine(best, z).toLowerCase()}. We rate the day ${RATING_WORD[today.rating]} (${today.rating} of 4). Solunar timing has weak scientific support, so treat it as a tie-breaker, not a promise.`
        : `There is no solunar window today. We rate the day ${RATING_WORD[today.rating]} (${today.rating} of 4).`],
    [`How big are the tides in ${name} this week?`,
      `Over the next 7 days the water moves between ${ft(week.minSwing)} and ${ft(week.maxSwing)} from one turn of the tide to the next. The biggest, ${ft(week.biggest.range)}, is the ${week.biggest.at.type === 'H' ? 'rise to high' : 'fall to low'} tide at ${clock(week.biggest.at.t, z)} on ${shortDate(week.biggest.at.stamp.slice(0, 10))}.`],
    [`When is the highest tide in ${name} in the next 60 days?`,
      `The highest predicted tide is ${ft(king.top.v)} at ${clock(king.top.t, z)} on ${longDate(king.top.stamp.slice(0, 10))}, ${ft(king.above)} above this spot's average daily high for the period. The lowest is ${ft(king.bottom.v)} on ${shortDate(king.bottom.stamp.slice(0, 10))}. Wind and storms can push real water levels higher or lower.`],
  ];

  const todayRows = today.ext.map((e) => `<tr><td class="${e.type === 'H' ? 'hi' : 'lo'}">${e.type === 'H' ? 'High' : 'Low'}</td><td class="num">${clock(e.t, z)}</td><td class="num">${ft(e.v)}</td></tr>`).join('');

  const wins = today.windows.length
    ? `<ul class="wins">${today.windows.map((w) => `<li><span class="t">${range(w.start, w.end, z)}</span> <span class="tag${w.kind === 'major' ? ' major' : ''}">${w.kind === 'major' ? 'Major' : 'Minor'}</span> ${rating(w.score)}<br><span class="small muted">${esc(windowLine(w, z))}</span></li>`).join('')}</ul>`
    : '<p class="muted">No solunar periods fall on this date.</p>';

  const why = [
    today.reasons.majorOnMovingTide ? 'a major period lines up with a moving tide' : 'no major period lines up with a moving tide',
    today.reasons.atDawnOrDusk ? 'a window falls near sunrise or sunset' : 'no window falls near sunrise or sunset',
    today.reasons.nearNewOrFull ? 'the moon is within 2 days of new or full' : 'the moon is not near new or full',
  ];

  const weekRows = days.map((f) => {
    const hi = f.ext.filter((e) => e.type === 'H').map((e) => `${clock(e.t, z)} <span class="muted">${ft(e.v)}</span>`).join('<br>');
    const lo = f.ext.filter((e) => e.type === 'L').map((e) => `${clock(e.t, z)} <span class="muted">${ft(e.v)}</span>`).join('<br>');
    return `<tr><td class="d">${shortDate(f.date).replace(', ', '<br>')}</td><td>${hi}</td><td>${lo}</td><td class="ss small">${f.sun.sunrise === null ? '–' : clock(f.sun.sunrise, z)}<br>${f.sun.sunset === null ? '–' : clock(f.sun.sunset, z)}</td><td>${rating(f.rating)}</td></tr>`;
  }).join('');

  // Days 8–30 from the same NOAA high/low list, collapsed under the 7-day table ("tide calendar" searches).
  const monthRows = [];
  for (let i = days.length; i < 30; i++) {
    const date = addDays(d.day, i);
    const es = d.ext.filter((e) => e.stamp.startsWith(date));
    if (!es.length) continue;
    const cellOf = (type) => es.filter((e) => e.type === type).map((e) => `${clock(e.t, z)} <span class="muted">${ft(e.v)}</span>`).join('<br>') || '–';
    monthRows.push(`<tr><td class="d">${shortDate(date).replace(', ', '<br>')}</td><td>${cellOf('H')}</td><td>${cellOf('L')}</td></tr>`);
  }
  const near = nearby(p, all, 5);
  const links = partnerLinks(p, name);

  const stationKind = station.type === 'R'
    ? 'a NOAA reference station, with its own full tide predictions'
    : `a NOAA subordinate station: NOAA works out its times and heights from a nearby reference station${station.ref ? ` (${esc(station.ref)})` : ''}`;
  const curveNote = d.curveFrom === 'noaa'
    ? 'The curve uses NOAA\'s 30-minute predictions.'
    : station.curve
      ? 'The curve between the highs and lows is drawn with the standard half-cosine shape, so the height at a given minute is approximate. The times and heights of the highs and lows are NOAA\'s own.'
      : 'NOAA publishes only high and low times for this station, so the curve between them is drawn with the standard half-cosine shape. The times and heights of the highs and lows are NOAA\'s own.';

  // Data for the page script: the "now" marker and the countdown to the next tide.
  const upcoming = d.ext.filter((e) => e.t >= today.start && e.t < days.at(-1).end)
    .map((e) => [e.t, e.type, +e.v.toFixed(1), clock(e.t, z), shortDate(e.stamp.slice(0, 10))]);
  const data = { kind: 'place', geom: chart.geom, ext: upcoming, day: shortDate(d.day), tz: tzLabel };

  const body = `
<h1>${esc(name)} Tide Chart Today</h1>
<p class="muted">${longDate(d.day)} · times in ${tzLabel} · NOAA station ${esc(station.name)}${coverage.length ? `<br>Also covers ${esc(list(coverage))}` : ''}</p>
<div class="card next" id="next" aria-live="polite"><span>High tide <b>${hs.join(', ') || '–'}</b></span><span>Low tide <b>${ls.join(', ') || '–'}</b></span></div>
<figure class="chart">${chart.svg}<figcaption><span class="key"><i style="background:var(--major)"></i>major fishing period</span><span class="key"><i style="background:var(--minor)"></i>minor</span><span class="key"><i style="background:var(--night);border:1px solid var(--line)"></i>night</span>Heights in feet above MLLW.</figcaption></figure>
${p.note ? `<p class="note">${esc(p.note)}</p>` : ''}

<h2>Tide times today</h2>
<table><thead><tr><th>Tide</th><th class="num">Time (${tzLabel})</th><th class="num">Height</th></tr></thead><tbody>${todayRows}</tbody></table>

<h2>Best fishing times today</h2>
<p>Day rating ${rating(today.rating)} <b>${RATING_WORD[today.rating]}</b> <span class="muted small">(${today.rating} of 4: ${why.join('; ')}).</span></p>
${wins}
<p class="small muted">Major = moon overhead or underfoot, ±1 hour. Minor = moonrise or moonset, ±30 minutes. Dots go up when a window meets a moving tide or sunrise or sunset. <a href="${href('/how-we-rate-fishing-times/')}">How we rate fishing times</a> (and why the science is thin).</p>
${adSlot('place1')}
<h2>Sun and moon</h2>
<div class="card grid2">
<div class="stat"><b>${today.sun.sunrise === null ? '–' : clock(today.sun.sunrise, z)}</b><span>Sunrise</span></div>
<div class="stat"><b>${today.sun.sunset === null ? '–' : clock(today.sun.sunset, z)}</b><span>Sunset</span></div>
<div class="stat"><b>${today.moon.rise === null ? 'None today' : clock(today.moon.rise, z)}</b><span>Moonrise</span></div>
<div class="stat"><b>${today.moon.set === null ? 'None today' : clock(today.moon.set, z)}</b><span>Moonset</span></div>
<div class="stat"><b>${today.moon.name}</b><span>Moon phase</span></div>
<div class="stat"><b>${Math.round(today.moon.fraction * 100)}%</b><span>Of the moon lit</span></div>
</div>

<h2>${esc(name)} tide table: next 7 days</h2>
<table class="week"><thead><tr><th>Day</th><th>High</th><th>Low</th><th class="ss">Sun up/down</th><th>Fishing</th></tr></thead><tbody>${weekRows}</tbody></table>
${monthRows.length ? `<details class="month"><summary>${esc(name)} tide calendar: the next 30 days</summary>
<table class="week"><thead><tr><th>Day</th><th>High</th><th>Low</th></tr></thead><tbody>${monthRows.join('')}</tbody></table>
<p class="small muted">Days ${days.length + 1} to 30, local time, feet above MLLW, from NOAA predictions. Not for navigation.</p></details>` : ''}
<p class="small muted">Highest tide in the next 60 days: <b>${ft(king.top.v)}</b> on ${shortDate(king.top.stamp.slice(0, 10))} at ${clock(king.top.t, z)}. <a href="${href('/king-tides/')}">King tides across the US</a>.</p>

${links ? `<aside class="charter"><h2>Fish ${esc(name)} with a local captain</h2>${links}</aside>` : ''}
${adSlot('place2')}
<h2>${esc(name)} tide questions</h2>
${faqHtml(qa)}

<h2>About this tide data</h2>
<p>Predictions come from NOAA station <a href="https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=${esc(station.id)}" rel="noopener">${esc(station.id)}, ${esc(station.name)}</a>, ${station.miles} miles from the center of ${esc(p.name)}. It is ${stationKind}. ${curveNote} Times are local (${tzLabel}) and heights are in feet above mean lower low water (MLLW).</p>
<p class="note"><b>Not for navigation.</b> These are astronomical predictions. Wind, river flow and storms move real water levels. Check local conditions and NOAA before boating or walking out on tidal flats.</p>

<h2>Tides near ${esc(name)}</h2>
<ul class="places">${near.map(({ q, mi }) => `<li><a href="${href(q.path)}">${esc(displayName(q, dupNames))}</a><span class="r">${mi.toFixed(0)} mi</span></li>`).join('')}</ul>
<p>${regions.map((r) => `<a href="${href(`/tides/${p.stateSlug}/${r.slug}/`)}">${esc(r.name)} tide table: every station on the Sound</a> · `).join('')}<a href="${href(`/tides/${p.stateSlug}/`)}">All ${esc(p.stateName)} tide charts</a></p>
${guides.length ? `<h2>Guides</h2>\n<ul class="guides">${guides.map((g) => `<li><a href="${href(g.path)}">${esc(g.nav)}</a> <span class="muted small">${esc(g.dek)}</span></li>`).join('')}</ul>` : ''}`;

  return layout({
    title, description, path: p.path, body, built, data,
    crumbs: [['Home', '/'], [p.stateName, `/tides/${p.stateSlug}/`], [name, p.path]],
    jsonld: [faqLd(qa)],
  });
}
