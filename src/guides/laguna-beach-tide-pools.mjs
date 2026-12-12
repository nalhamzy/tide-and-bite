// Target: "laguna beach tide pools" (Keyword Planner US 1K–10K, measured 2026-12-12 by the main session; strongly
// seasonal). Bands: ops/growth/tide-and-bite-seo/keyword-map.md in the studio repo.
// Google results 2026-12-12 (US, web search): Visit Laguna Beach, the City of Laguna Beach marine safety page, The
// Outbound, Afar, Laguna Ocean Foundation, California Beaches, Hipcamp Q&A, blogs. The Laguna Ocean Foundation lists
// a tide height for each spot, but nobody turns that into dates. Ours: for the next 14 days, every daylight low that
// is low enough and which of the six spots it opens; and the six lowest daylight lows of the next 30 days. Data from
// NOAA's Newport Bay Entrance station (the one on our Laguna Beach page). Facts checked 2026-12-12 on CDFW (Laguna
// Beach SMR and SMCA), California State Parks (Crystal Cove area MPAs, Shaw's Cove), Laguna Ocean Foundation
// (tidepool locations and heights) and NPS Cabrillo (season of daylight minus tides in Southern California).
import { sunTimes } from '../astro.mjs';
import { addDays, localToUtc } from '../time.mjs';

// Laguna Ocean Foundation: tide to aim for at each of its education sites (ft, MLLW), north to south.
const SPOTS = [
  ['Crescent Bay', 2.0, 'stairs at Circle Way, or the ramp at Cliff Drive and Circle Way (2.5 ft or lower for the south side)'],
  ['Heisler Park', 2.5, 'stairs in front of Las Brisas, or walk along Main Beach'],
  ['Shaw’s Cove', 2.5, 'stairs at Fairview Street and Cliff Drive'],
  ['Wood’s Cove', 2.0, 'Diamond Street or Pearl Street'],
  ['Treasure Island', 2.5, 'stairs or ramp along the Treasure Island Park trail'],
  ['Goff Island', 2.5, 'ramp at the end of the Treasure Island Park trail'],
];
const MAX = Math.max(...SPOTS.map(([, h]) => h));
const MIN = Math.min(...SPOTS.map(([, h]) => h));

function lowsInDaylight(d, days) {
  const { zone, lat, lon } = d.p;
  const out = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    if (sun.sunrise === null || sun.sunset === null) continue;
    for (const e of d.ext) if (e.type === 'L' && e.stamp.startsWith(date) && e.t >= sun.sunrise && e.t <= sun.sunset) out.push({ ...e, date });
  }
  return out;
}

const fmt = (k, v) => k.ft(Math.abs(v) < 0.05 ? 0 : v);
const opens = (v) => (v <= MIN ? 'all six' : SPOTS.filter(([, h]) => v <= h).map(([n]) => n).join(', '));

export default {
  slug: 'laguna-beach-tide-pools',
  kind: 'coast',
  published: '2026-12-12',
  nav: 'Laguna Beach tide pools',
  dek: 'The next low tides for Laguna Beach’s six docent tide-pool spots, which spots each one opens, and the reserve rules.',
  title: 'Laguna Beach Tide Pools: Best Low Tides & Where to Go',
  description: 'Laguna Beach tide pools: the next low tides from NOAA, which of six spots each one opens (Crescent Bay to Treasure Island), how to get down, and the rules.',
  h1: 'Laguna Beach tide pools: the best low tides and where to go',
  lede: 'The Laguna Beach tide pools run along almost the whole city shoreline, from Crescent Bay and Heisler Park in the north to Treasure Island and Goff Island in the south, and most of it lies in no-take state marine protected areas. Each spot needs its own low tide, between 2 and 2.5 feet or lower. Below are the coming daylight low tides that reach those heights, which spots each one opens, computed every night from NOAA predictions, and how to get down to each.',
  places: (p) => p.state === 'CA' && ['laguna-beach', 'newport-beach'].includes(p.slug),
  related: ['tide-pools-near-me', 'la-jolla-tide-pools'],
  live: (k) => {
    const lb = k.get('CA/laguna-beach');
    const z = lb.p.zone;
    const soon = lowsInDaylight(lb, 14).filter((e) => e.v <= MAX);
    const best = lowsInDaylight(lb, 30).sort((a, b) => a.v - b.v).slice(0, 6).sort((a, b) => a.t - b.t);
    const soonTable = soon.length
      ? `<table><thead><tr><th>Day</th><th>Low tide</th><th class="num">Height</th><th>Spots open</th></tr></thead><tbody>${soon.map((e) => `<tr><td>${k.esc(k.shortDate(e.date))}</td><td>${k.clock(e.t, z)}</td><td class="num"><b>${fmt(k, e.v)}</b></td><td class="small">${k.esc(opens(e.v))}</td></tr>`).join('')}</tbody></table>`
      : `<p class="muted">No daylight low of ${k.ft(MAX)} or lower in the next 14 days.</p>`;
    const bestList = best.length
      ? `<ul class="places">${best.map((e) => `<li><span>${k.esc(k.shortDate(e.date))}</span><span class="r">${k.clock(e.t, z)}, <b>${fmt(k, e.v)}</b></span></li>`).join('')}</ul>`
      : '';
    return `<h2>Daylight low tides for the Laguna Beach tide pools, next 14 days</h2>
<p>Every low tide between sunrise and sunset of ${k.ft(MAX)} or lower, and which of the Laguna Ocean Foundation’s six spots it opens (Crescent Bay’s north side and Wood’s Cove need ${k.ft(MIN)}). Be there from about an hour before the time shown. Full week view: <a href="${k.href(lb.p.path)}">Laguna Beach tide chart</a>.</p>
${soonTable}
${bestList ? `<h2>The six lowest daylight tides of the next 30 days</h2>\n${bestList}` : ''}
<p class="small muted">From NOAA’s Newport Bay Entrance station at Corona del Mar, about 8 miles up the coast, the station on our Laguna Beach page. Heights are feet above mean lower low water (MLLW); a minus number is below the average lowest tide. Computed ${k.esc(k.longDate(k.day))}; rebuilt every night. Not for navigation.</p>`;
  },
  sections: [
    { h: 'The six tide-pool spots and how to get down', html: `<p>The Laguna Ocean Foundation, whose Tidewater Docents and biologists teach at the pools, lists these six spots, north to south, with the tide each one needs:</p>
<table><thead><tr><th>Spot</th><th class="num">Tide</th><th>Access</th></tr></thead><tbody>${SPOTS.map(([n, h, a]) => `<tr><td>${n}</td><td class="num">${h.toFixed(1)} ft or lower</td><td class="small">${a}</td></tr>`).join('')}</tbody></table>
<p>California State Parks singles out <b>Shaw’s Cove</b>, down a 58-step staircase from Fairview Street, for its large pools of anemones, urchins and sea stars. Just north of the city, <a href="/guides/tide-pools-near-me/">Crystal Cove State Park</a> has more pools in its own protected area. Conditions change with the surf, so the foundation suggests checking with a lifeguard when you arrive.</p>` },
    { h: 'When to go', html: `<p>Low tide matters more than anything: the lower it is, the more reef you can walk. In Southern California the year’s lowest tides fall in daylight in late fall and winter, while in summer the lowest generally come at night; the National Park Service says so for the Cabrillo tidepools in San Diego, the same stretch of coast.</p>
<p>The deepest lows of each month come a day or two after the new and full moon (<a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>), the same days as the highest <a href="/king-tides/">king tides</a>.</p>` },
    { h: 'The rules: it’s a marine reserve', html: `<p>The California Department of Fish and Wildlife’s <b>Laguna Beach State Marine Reserve</b> covers about 4.4 miles of shore, from Abalone Point at the north city limit south to Goff Island, and the <b>Laguna Beach State Marine Conservation Area (No-Take)</b> continues from Goff Island to Table Rock. In both, it is unlawful to injure, damage, take or possess any living, geological or cultural marine resource, and there is no fishing.</p>
<ul><li>Leave every shell, rock and animal where it is.</li>
<li>Walk on bare rock or sand, not on animals.</li>
<li>Check with a lifeguard when you arrive and follow any closure, and never turn your back on the waves.</li></ul>` },
    { h: 'What you can see', html: `<p>The Department of Fish and Wildlife lists Kellet’s whelks, top snails, limpets, anemones and small fishes in the Laguna pools; State Parks adds urchins and sea stars at Shaw’s Cove, and sea hares, Spanish shawl nudibranchs and bat stars at nearby Crystal Cove.</p>` },
  ],
  faq: [
    ['When is low tide for the Laguna Beach tide pools?', 'The table on this page lists every daylight low tide of 2.5 ft or lower in the next 14 days, from NOAA predictions updated every night, and which spots each one opens.'],
    ['What tide do you need for tide pools in Laguna Beach?', 'The Laguna Ocean Foundation says 2.5 ft or lower for Heisler Park, Shaw’s Cove, Treasure Island, Goff Island and the south side of Crescent Bay, and 2 ft or lower for the north side of Crescent Bay and Wood’s Cove.'],
    ['Where are the best tide pools in Laguna Beach?', 'The Laguna Ocean Foundation’s six spots are Crescent Bay, Heisler Park, Shaw’s Cove, Wood’s Cove, Treasure Island and Goff Island. California State Parks singles out Shaw’s Cove.'],
    ['Can you take shells from the Laguna Beach tide pools?', 'No. The pools are in the Laguna Beach State Marine Reserve and the no-take conservation area south of it, where it is unlawful to take or possess any living, geological or cultural marine resource.'],
    ['What time of year is best for tide pools in Laguna Beach?', 'Late fall and winter, when the year’s lowest tides fall in daylight. In summer the lowest tides generally come at night.'],
  ],
  sources: [
    ['California Department of Fish and Wildlife: Laguna Beach SMR and SMCA (No-Take)', 'https://wildlife.ca.gov/Conservation/Marine/MPAs/Laguna-Beach'],
    ['California State Parks: marine protected areas near Crystal Cove (Shaw’s Cove)', 'https://www.parks.ca.gov/?page_id=27901'],
    ['Laguna Ocean Foundation: tidepool locations and tide heights', 'https://lagunaoceanfoundation.org/tidepool-locations/'],
    ['National Park Service: visit the Cabrillo tidepools (seasons of low tides)', 'https://www.nps.gov/thingstodo/visit-the-cabrillo-tidepools.htm'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
