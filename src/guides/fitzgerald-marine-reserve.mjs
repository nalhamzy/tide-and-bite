// Target: "fitzgerald marine reserve" (Keyword Planner US 1K–10K, measured 2026-12-12 by the main session).
// Bands: ops/growth/tide-and-bite-seo/keyword-map.md in the studio repo.
// Google results 2026-12-12 (US, web search): San Mateo County Parks pages, Friends of Fitzgerald Marine Reserve,
// Lonely Planet, Expedia, NOAA's Monterey Bay sanctuary map, blogs. The Friends' page gives the tide to aim for
// (1 ft or less) and the county gives the hours, but neither lists which days both line up. Ours: every daylight low of
// 1 ft or lower in the next 30 days that falls inside the county's posted hours, from NOAA's Pillar Point Harbor
// station (3 miles from the reserve), plus the current ramp closure and the rules. Facts checked 2026-12-12 on San
// Mateo County Parks (reserve, hours, regulations, closures pages) and Friends of Fitzgerald Marine Reserve.
import { sunTimes } from '../astro.mjs';
import { addDays, localToUtc } from '../time.mjs';

const DAYS = 30;
const MAX = 1.0; // ft; Friends of Fitzgerald Marine Reserve: "1' or less"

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

function openLows(d) {
  const { zone, lat, lon } = d.p;
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    if (sun.sunrise === null || sun.sunset === null) continue;
    const open = localToUtc(`${date} 08:00`, zone), close = localToUtc(`${date} ${closingHour(date)}:00`, zone);
    for (const e of d.ext) {
      if (e.type !== 'L' || !e.stamp.startsWith(date) || e.v > MAX) continue;
      if (e.t >= Math.max(open, sun.sunrise) && e.t <= Math.min(close, sun.sunset)) out.push({ ...e, date, closeH: closingHour(date) });
    }
  }
  return out;
}

const fmt = (k, v) => k.ft(Math.abs(v) < 0.05 ? 0 : v);

export default {
  slug: 'fitzgerald-marine-reserve',
  kind: 'coast',
  published: '2026-12-12',
  nav: 'Fitzgerald Marine Reserve tide pools',
  dek: 'This month’s low tides inside the reserve’s open hours at Moss Beach, with the access detour and the rules.',
  title: 'Fitzgerald Marine Reserve: Best Low Tides This Month',
  description: 'When to visit the Fitzgerald Marine Reserve tide pools in Moss Beach: every low tide of 1 ft or less in open hours for 30 days (NOAA), access and rules.',
  h1: 'Fitzgerald Marine Reserve: the best low tides this month',
  lede: 'The Fitzgerald Marine Reserve at Moss Beach, on the San Mateo County coast north of Half Moon Bay, has some of the best-known tide pools near San Francisco, but you only see them when a low tide of about 1 foot or less falls inside the reserve’s open hours. Below are the exact days and times in the next 30 days when it does, computed every night from NOAA predictions, followed by the current access detour and the rules.',
  places: (p) => p.state === 'CA' && ['half-moon-bay', 'pacifica'].includes(p.slug),
  related: ['tide-pools-near-me', 'la-jolla-tide-pools'],
  live: (k) => {
    const hmb = k.get('CA/half-moon-bay');
    const rows = openLows(hmb);
    const best = [...rows].sort((a, b) => a.v - b.v)[0];
    const close = (h) => `${h - 12} p.m.`;
    const table = rows.length
      ? `<table><thead><tr><th>Day</th><th>Low tide</th><th class="num">Height</th><th>Reserve closes</th></tr></thead><tbody>${rows.map((e) => `<tr><td>${k.esc(k.shortDate(e.date))}</td><td>${k.clock(e.t, hmb.p.zone)}</td><td class="num"><b>${fmt(k, e.v)}</b></td><td>${close(e.closeH)}</td></tr>`).join('')}</tbody></table>`
      : `<p class="muted">No low tide of ${k.ft(MAX)} or lower falls inside open hours in the next 30 days.</p>`;
    return `<h2>Low tides of 1 ft or less during open hours, next 30 days</h2>
<p>${best ? `The lowest is <b>${fmt(k, best.v)}</b> on ${k.esc(k.longDate(best.date))} at ${k.clock(best.t, hmb.p.zone)}. ` : ''}These are all the low tides of ${k.ft(MAX)} or lower that fall between 8 a.m., when the reserve opens, and its posted closing time (or sunset, if earlier). Arrive an hour or so before the time shown. Full week view: <a href="${k.href(hmb.p.path)}">Half Moon Bay tide chart</a>.</p>
${table}
<p class="small muted">From NOAA’s Pillar Point Harbor station, about 3 miles south of the reserve, the one on our Half Moon Bay page. Closing times follow San Mateo County Parks’ posted schedule, which can change for weather or emergencies. Heights are feet above mean lower low water (MLLW). Computed ${k.esc(k.longDate(k.day))}; rebuilt every night. Not for navigation.</p>`;
  },
  sections: [
    { h: 'What tide you need', html: `<p>The Friends of Fitzgerald Marine Reserve, the reserve’s friends group, says the best time to explore is when the tide is predicted to be 1 ft or less. The lowest tides come around each new and full moon (<a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>), and the low-tide zone, where the sea stars, chitons and sea lemons live, is only uncovered for a few hours on the year’s lowest, minus tides.</p>
<p>The catch is the hours. The reserve opens at 8 a.m. every day and, in San Mateo County Parks’ 2026 schedule, closes at 5 p.m. from early November through February, 6 or 7 p.m. in March, 8 p.m. from April through Labor Day, then 7 and 6 p.m. in the fall. A good low tide at dawn or after dark does not count: the table above only lists the ones that fall inside those hours.</p>` },
    { h: 'Getting to the pools: the ramp is closed', html: `<p>The reserve is at 200 Nevada Avenue in Moss Beach, with parking, restrooms and three picnic tables near the entrance. San Mateo County Parks posted on August 26, 2026 that the ramp to the tidepools is closed indefinitely. To reach the beach, walk the California Coastal Trail from the reserve parking lot to Cypress Avenue, about 0.3 miles, turn right and take the Seal Cove stairs down. Check the county’s closures page before you go.</p>
<p>The rocks are wet and slippery: wear shoes that grip and that you don’t mind getting wet.</p>` },
    { h: 'The rules', html: `<p>The reserve lies inside the Montara State Marine Reserve, a marine protected area, and the county’s rules are strict:</p>
<ul><li><b>Look only.</b> Don’t touch or handle animals, and don’t pull sea stars, mussels or limpets off the rocks.</li>
<li><b>Take nothing.</b> No shells, rocks, plants, driftwood or marine life, and no fishing. Buckets and containers may not be used, even for a quick look.</li>
<li><b>No dogs or other pets</b> at the tidepools.</li>
<li><b>Give seals room:</b> stay at least 300 feet from any marine mammal.</li>
<li>No drones. Groups need a reservation with the county; check its reservations page for the current group size.</li></ul>` },
    { h: 'What you can see', html: `<p>The Friends of Fitzgerald Marine Reserve list the zones from the top down: finger limpets in the splash zone; black turban snails and aggregating anemones high up; ochre sea stars, California mussels, barnacles and giant green anemones in the middle; and, only at the lowest tides, brooding anemones, lined chitons and sea lemons. The county adds algae, crabs, sponges and fish.</p>
<p>For other tide-pool spots on the California coast, from Point Reyes to Cabrillo, see <a href="/guides/tide-pools-near-me/">tide pools near me</a> and <a href="/guides/la-jolla-tide-pools/">La Jolla tide pools</a>.</p>` },
  ],
  faq: [
    ['What tide is best for the Fitzgerald Marine Reserve?', 'A low tide of 1 ft or less, according to the Friends of Fitzgerald Marine Reserve, and it must fall inside the reserve’s open hours. The table on this page lists every one in the next 30 days.'],
    ['What are the Fitzgerald Marine Reserve hours?', 'It opens at 8 a.m. every day. In San Mateo County Parks’ 2026 schedule it closes at 5 p.m. from early November through February and as late as 8 p.m. from April through Labor Day.'],
    ['Is the ramp to the Fitzgerald tide pools open?', 'No. The county posted on August 26, 2026 that the ramp is closed indefinitely. Walk the California Coastal Trail from the parking lot to Cypress Avenue, about 0.3 miles, and take the Seal Cove stairs down.'],
    ['Are dogs allowed at Fitzgerald Marine Reserve?', 'Not at the tidepools. The county’s rules say not to bring dogs or other pets to the tidepools.'],
    ['Can you take shells from Fitzgerald Marine Reserve?', 'No. The reserve is inside the Montara State Marine Reserve. Taking shells, rocks, plants or marine life is prohibited, and buckets or containers may not be used.'],
  ],
  sources: [
    ['San Mateo County Parks: Fitzgerald Marine Reserve', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve'],
    ['San Mateo County Parks: Fitzgerald Marine Reserve hours', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve-hours'],
    ['San Mateo County Parks: Fitzgerald Marine Reserve regulations', 'https://www.smcgov.org/parks/fitzgerald-marine-reserve-regulations'],
    ['San Mateo County Parks: Fitzgerald Marine Reserve closures', 'https://www.smcgov.org/parks/news/fitzgerald-marine-reserve-closures'],
    ['Friends of Fitzgerald Marine Reserve: learn about the tidepools', 'https://fitzgeraldreserve.org/learn-about-the-tidepools'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
