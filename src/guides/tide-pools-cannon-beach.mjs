// Target: "tide pools cannon beach" (Keyword Planner US 1K–10K, measured 2026-12-12 by the main session), with
// "haystack rock tide pools" (100–1K) as the secondary term. Bands: ops/growth/tide-and-bite-seo/keyword-map.md.
// Google results 2026-12-12 (US, web search): the Cannon Beach chamber's tide-pool page, NPS (Haystack Rock place
// page), Tripadvisor, Lonely Planet, Travel Oregon, Afar, Wanderlog. They say "go at low tide" and point to NOAA;
// none lists the coming low tides. Ours: every daylight low of +1.0 ft or lower in the next 30 days, minus tides
// marked, from NOAA's Garibaldi station (the station on our Cannon Beach page), with a check of how far its times
// sit from Point Adams, the next station north. Facts checked 2026-12-12: ODFW regulations (Marine Gardens),
// OAR 141-142-0180 (Marine Garden boundary), Haystack Rock Awareness Program rules page, Cannon Beach chamber
// tide-pool page (tide heights), U.S. Fish and Wildlife Service (puffins).
import { sunTimes } from '../astro.mjs';
import { addDays, localToUtc } from '../time.mjs';

const DAYS = 30;
const MAX = 1.0; // ft; the chamber's page: minus tides best, +1 to +2 ft workable on calm days

function lowsInDaylight(d) {
  const { zone, lat, lon } = d.p;
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    if (sun.sunrise === null || sun.sunset === null) continue;
    for (const e of d.ext) if (e.type === 'L' && e.stamp.startsWith(date) && e.t >= sun.sunrise && e.t <= sun.sunset) out.push({ ...e, date });
  }
  return out;
}

/** Mean minutes between matching low tides at two stations over the window (Point Adams minus Garibaldi). */
function lag(a, b) {
  const end = a.ext.at(-1).t;
  const diffs = [];
  for (const e of a.ext) {
    if (e.type !== 'L' || e.t > end) continue;
    const m = b.ext.filter((x) => x.type === 'L' && Math.abs(x.t - e.t) < 3 * 36e5).sort((x, y) => Math.abs(x.t - e.t) - Math.abs(y.t - e.t))[0];
    if (m) diffs.push((m.t - e.t) / 6e4);
  }
  return diffs.length ? diffs.reduce((s, v) => s + v, 0) / diffs.length : null;
}

const fmt = (k, v) => k.ft(Math.abs(v) < 0.05 ? 0 : v);

export default {
  slug: 'tide-pools-cannon-beach',
  kind: 'coast',
  published: '2026-12-12',
  nav: 'Cannon Beach & Haystack Rock tide pools',
  dek: 'This month’s low tides for the Haystack Rock tide pools in Cannon Beach, Oregon, with the Marine Garden rules.',
  title: 'Cannon Beach Tide Pools at Haystack Rock: Best Low Tides',
  description: 'When to see the tide pools at Haystack Rock in Cannon Beach: every good daylight low tide of the next 30 days from NOAA, Marine Garden rules and safety.',
  h1: 'Cannon Beach tide pools at Haystack Rock: the best low tides this month',
  lede: 'The tide pools in Cannon Beach are at the foot of Haystack Rock, the 235-foot sea stack on the town’s beach, and they only open up at a low tide. Below are the days and times in the next 30 days when the tide drops low enough in daylight, computed every night from NOAA predictions, followed by the Marine Garden rules that protect the rock and its sea stars, anemones and puffins.',
  places: (p) => p.state === 'OR' && ['cannon-beach', 'seaside'].includes(p.slug),
  related: ['tide-pools-near-me', 'clamming-tides'],
  live: (k) => {
    const cb = k.get('OR/cannon-beach'), pa = k.get('OR/seaside');
    const rows = lowsInDaylight(cb).filter((e) => e.v <= MAX);
    const best = [...rows].sort((a, b) => a.v - b.v)[0];
    const minutes = lag(cb, pa);
    const table = rows.length
      ? `<table><thead><tr><th>Day</th><th>Low tide</th><th class="num">Height</th></tr></thead><tbody>${rows.map((e) => `<tr><td>${k.esc(k.shortDate(e.date))}</td><td>${k.clock(e.t, cb.p.zone)}</td><td class="num"><b>${fmt(k, e.v)}</b>${e.v <= -0.05 ? ' <span class="small muted">minus</span>' : ''}</td></tr>`).join('')}</tbody></table>`
      : `<p class="muted">No daylight low tide of ${k.ft(MAX)} or lower in the next 30 days. In winter the lowest tides here come after dark; the next good daylight lows return in spring.</p>`;
    return `<h2>Haystack Rock: low tides in daylight, next 30 days</h2>
<p>${best ? `The lowest is <b>${fmt(k, best.v)}</b> on ${k.esc(k.longDate(best.date))} at ${k.clock(best.t, cb.p.zone)}. ` : ''}These are all the low tides of ${k.ft(MAX)} or lower between sunrise and sunset. Get to the rock about an hour before the time shown. Full week view: <a href="${k.href(cb.p.path)}">Cannon Beach tide chart</a>.</p>
${table}
<p class="small muted">Times come from NOAA’s Garibaldi prediction station at Tillamook Bay, the nearest reference station with full predictions; there is none in Cannon Beach itself. Over the next 30 days, low tides at Point Adams, the station north of Cannon Beach on our <a href="${k.href(pa.p.path)}">Seaside page</a>, come ${minutes === null ? 'at about the same time' : `${Math.abs(Math.round(minutes))} minutes ${minutes >= 0 ? 'later' : 'earlier'} on average`}, so allow a little slack either way. Heights are feet above mean lower low water (MLLW). Computed ${k.esc(k.longDate(k.day))}; rebuilt every night. Not for navigation.</p>`;
  },
  sections: [
    { h: 'What tide you need', html: `<p>The Cannon Beach chamber of commerce, which points visitors to NOAA’s predictions, says tides of 0.0 ft and lower, the minus tides, are best, and that on a calm day you can see a lot at +1 or +2 ft. It suggests walking out about an hour before low tide. Minus tides here start in spring and the lowest come in summer. In winter the lowest tides of each month fall after dark (see the table above), so daylight lows are shallower.</p>
<p>The very lowest tides come a day or two after each new and full moon (<a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>). For other Oregon and Washington spots, see <a href="/guides/tide-pools-near-me/">tide pools near me</a>.</p>` },
    { h: 'The Haystack Rock Marine Garden rules', html: `<p>Haystack Rock is one of Oregon’s Marine Gardens. Under state rules, the Marine Garden is everything within 300 yards of the base of the rock, including all tide pools and beach between extreme high and low tides.</p>
<ul><li><b>Take nothing.</b> No taking of shellfish, other invertebrates or seaweed in the Marine Garden; the only exception in the ODFW regulations is single mussels for bait.</li>
<li><b>Don’t climb.</b> The rock above the mean high tide line, the barnacle line, is part of the Oregon Islands National Wildlife Refuge and closed to the public at all times.</li>
<li><b>Dogs on leash</b> at and around the Marine Garden, though they may be off leash on most of the beach. Disturbing wildlife, including with drones or pets, is prohibited.</li></ul>
<p>The Haystack Rock Awareness Program, run by the City of Cannon Beach, posts a beach schedule; the National Park Service says it runs interpretive programs at the rock from February to late October.</p>` },
    { h: 'Tufted puffins', html: `<p>Haystack Rock holds Oregon’s largest breeding colony of tufted puffins. The U.S. Fish and Wildlife Service says nesting puffins can be seen along the Oregon coast from May to August. Watch from the beach: the nesting slopes are part of the refuge.</p>` },
    { h: 'Stay safe', html: `<ul><li>Never turn your back on the ocean. Waves can run far up the beach without warning on the Oregon coast.</li>
<li>Walk on sand or bare rock, not on barnacles, mussels or anemones: they are sharp, slippery and alive.</li>
<li>Watch the incoming tide and head back to dry sand before the water reaches the rock.</li></ul>` },
  ],
  faq: [
    ['When is the best time to see the tide pools at Haystack Rock?', 'At a low tide of about +1 ft or lower in daylight, arriving about an hour before the low. Minus tides are best. The table on this page lists every such low tide in the next 30 days, updated nightly from NOAA.'],
    ['What time of year is best for tide pools in Cannon Beach?', 'Spring and summer. Minus tides start in spring and the lowest come in summer. In winter the lowest tides of each month fall after dark.'],
    ['Can you climb Haystack Rock?', 'No. The rock above the mean high tide line is part of the Oregon Islands National Wildlife Refuge and closed to the public at all times.'],
    ['Can you take shells or sea creatures from Haystack Rock?', 'No. The Haystack Rock Marine Garden, everything within 300 yards of the rock, is closed to taking shellfish, other invertebrates and seaweed. The only exception is single mussels for bait.'],
    ['When can you see puffins at Haystack Rock?', 'The U.S. Fish and Wildlife Service says nesting tufted puffins can be seen on the Oregon coast from May to August, and Haystack Rock has the state’s largest breeding colony.'],
  ],
  sources: [
    ['ODFW sport fishing regulations: management designations for marine areas (Marine Gardens)', 'https://www.eregulations.com/oregon/fishing/management-designations-for-marine-areas'],
    ['Oregon Administrative Rules 141-142-0180: Haystack Rock Marine Garden boundary', 'https://www.law.cornell.edu/regulations/oregon/Or-Admin-Code-SS-141-142-0180'],
    ['Haystack Rock Awareness Program (City of Cannon Beach): rules and regulations', 'https://haystackrockawareness.com/rules-and-regulations'],
    ['Cannon Beach Chamber of Commerce: tide pools and tide charts', 'https://www.cannonbeach.org/things-to-do/outdoors-and-wildlife/tide-pools-and-tide-charts/'],
    ['U.S. Fish and Wildlife Service: tufted puffin monitoring at Haystack Rock', 'https://www.fws.gov/project/tufted-puffin-monitoring-haystack-rock'],
    ['National Park Service: Haystack Rock (Lewis and Clark National Historic Trail)', 'https://www.nps.gov/places/haystack-rock.htm'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
