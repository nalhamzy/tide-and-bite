// Target: "la jolla tide pools", with "tide pools san diego" and "cabrillo tide pools" as secondary terms.
// US bands: see ops/growth/tide-and-bite-seo/keyword-map.md in the studio repo (Keyword Planner, United States).
// Google results 2026-12-12 (US): AI Overview ("best explored during low or minus tides ... winter afternoons from
// November through March"), NPS, La Jolla Mom, California Beaches, Tripadvisor, AllTrails. People Also Ask: "What is
// the best time to go to the La Jolla tide pools?", "What time of year is best for tide pools?". "People also search
// for": "la jolla tide pools low tide today", "... tide chart", "... best time". None of the top results lists the
// actual low-tide days and times for the coming weeks. Ours: every daylight low tide of the next 30 days at La Jolla
// that is low enough (NOAA station at Scripps Pier, 0 miles), and every Cabrillo low at or below the NPS's 0.7 ft that
// falls inside the park's standard tidepool hours (NOAA's Point Loma station).
// Facts checked 2026-12-12 on NPS (La Jolla places page, Cabrillo "visit" and "rocky intertidal" pages), UC San Diego
// NRS (Scripps Coastal Reserve) and CDFW (Matlahuayl SMR / San Diego-Scripps SMCA, South La Jolla SMR) pages.
import { sunTimes } from '../astro.mjs';
import { addDays, localToUtc } from '../time.mjs';

const DAYS_AHEAD = 30;
const LJ_MAX = 1.0; // ft; no figure is published for La Jolla, so we use the same rule of thumb as /guides/tide-pools-near-me/
const CABR_MAX = 0.7; // ft; National Park Service, Cabrillo
const CABR_OPEN = '09:00', CABR_CLOSE = '16:30'; // NPS: park opens 9 a.m.; tidepool area closes 4:30 p.m. (later in summer)

function lowsInDaylight(d) {
  const { zone, lat, lon } = d.p;
  const out = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    if (sun.sunrise === null || sun.sunset === null) continue;
    for (const e of d.ext) if (e.type === 'L' && e.stamp.startsWith(date) && e.t >= sun.sunrise && e.t <= sun.sunset) out.push({ ...e, date });
  }
  return out;
}

const table = (k, d, rows) => rows.length
  ? `<table><thead><tr><th>Day</th><th>Low tide</th><th class="num">Height</th></tr></thead><tbody>${rows.map((e) => `<tr><td>${k.esc(k.shortDate(e.date))}</td><td>${k.clock(e.t, d.p.zone)}</td><td class="num"><b>${k.ft(e.v)}</b></td></tr>`).join('')}</tbody></table>`
  : '<p class="muted">None in the next 30 days.</p>';

export default {
  slug: 'la-jolla-tide-pools',
  kind: 'coast',
  published: '2026-12-12',
  nav: 'La Jolla & San Diego tide pools',
  dek: 'This month’s low tides for the La Jolla tide pools and Cabrillo, with where to go and the rules.',
  title: 'La Jolla Tide Pools & Cabrillo: Best Low Tides This Month',
  description: 'When to visit the La Jolla tide pools and Cabrillo in San Diego: every good daylight low tide of the next 30 days from NOAA, where to go and the rules.',
  h1: 'La Jolla tide pools and Cabrillo: the best low tides this month',
  lede: 'The La Jolla tide pools and the Cabrillo tidepools on Point Loma are San Diego’s best-known places to see sea stars, anemones and octopus, but only at a low tide, and only on the right days. Below are the exact days and times in the next 30 days when the tide is low enough in daylight at each, computed every night from NOAA predictions, followed by where the pools are and the rules that protect them.',
  places: (p) => p.state === 'CA' && ['la-jolla', 'san-diego', 'coronado'].includes(p.slug),
  related: ['tide-pools-near-me', 'spring-tide-vs-neap-tide'],
  live: (k) => {
    const lj = k.get('CA/la-jolla'), pl = k.get('CA/coronado');
    const ljRows = lowsInDaylight(lj).filter((e) => e.v <= LJ_MAX);
    const cabRows = lowsInDaylight(pl).filter((e) => {
      const hm = e.stamp.slice(11, 16);
      return e.v <= CABR_MAX && hm >= CABR_OPEN && hm <= CABR_CLOSE;
    });
    const best = [...ljRows].sort((a, b) => a.v - b.v)[0];
    return `<h2>La Jolla: low tides in daylight, next 30 days</h2>
<p>${best ? `The lowest is <b>${k.ft(best.v)}</b> on ${k.esc(k.longDate(best.date))} at ${k.clock(best.t, lj.p.zone)}. ` : ''}These are all the low tides of ${k.ft(LJ_MAX)} or lower that fall between sunrise and sunset, from NOAA’s station at Scripps Pier. The pools are best from about an hour before to an hour after the time shown. Full week view: <a href="${k.href(lj.p.path)}">La Jolla tide chart</a>.</p>
${table(k, lj, ljRows)}
<h2>Cabrillo National Monument: low tides during tidepool hours</h2>
<p>The National Park Service says a tide of ${k.ft(CABR_MAX)} or lower is best at Cabrillo. These are the ones in the next 30 days that fall between 9 a.m., when the park opens, and 4:30 p.m., when the tidepool area usually closes. Times come from NOAA’s Point Loma prediction station, the one on our <a href="${k.href(pl.p.path)}">Coronado tide page</a>.</p>
${table(k, pl, cabRows)}
<p class="small muted">Times are local; heights are feet above mean lower low water (MLLW), so a minus number is below the average lowest tide. Check the park’s own page for hours and closures before you go. Computed ${k.esc(k.longDate(k.day))}; rebuilt every night.</p>`;
  },
  sections: [
    { h: 'Where the La Jolla tide pools are', html: `<p>The National Park Service says tidepools run along the whole La Jolla coastline, from <b>Dike Rock</b> near Scripps Pier in the north to <b>Windansea Beach</b> in the south. Google Maps puts its “La Jolla Tide Pools” pin at 303 Coast Boulevard, but any rocky stretch of this shore has pools at a low enough tide.</p>
<p>At the north end, the shore below the <b>Scripps Coastal Reserve</b> is run by UC San Diego’s Natural Reserve System. Its intertidal area is open to the public at all times, but there is no beach access from the mesa top: walk in from Blacks Beach Way, the Coastal Meander Trail at Scripps Institution of Oceanography, or the trails at Torrey Pines State Natural Reserve. Further south, the California Department of Fish and Wildlife names <b>Sun Gold Point, Bird Rock and Pacific Beach (False) Point</b> as the best tidepool spots in the South La Jolla reserve.</p>
<p>The <b>Children’s Pool</b> beach is closed to people from December 15 to May 15, the harbor seal pupping season, according to the National Park Service.</p>` },
    { h: 'Cabrillo tidepools on Point Loma', html: `<p>The Cabrillo tidepools are inside Cabrillo National Monument at the tip of Point Loma, run by the National Park Service. The park opens at 9 a.m. every day and the tidepool area closes at 4:30 p.m.; in summer it closes 30 minutes before sunset or at 7:30 p.m., whichever is earlier. Entrance fees may apply. When the parking lots are full, the road down to the tidepools closes, usually for about 30 minutes.</p>
<p>There is no cell service at the pools. The NPS strongly discourages sandals and flip-flops on the slippery rocks, and large groups must reserve a visit when the tide is below 0.7 ft.</p>` },
    { h: 'When to go', html: `<p>Low tide is everything: the lower it is, the more of the reef you can see. A minus tide (below 0.0 ft) uncovers rock that is under water most of the year. The NPS says the best season at Cabrillo is late fall and winter, when the extreme low tides come in daylight; in summer the lowest tides generally come at night. It suggests visiting from about two hours before low tide, while the water drops, to about two hours after.</p>
<p>The very lowest tides come around the new and full moon, the same days as the highest <a href="/king-tides/">king tides</a>; <a href="/how-tides-work/">how tides work</a> explains why. For other tide-pool spots from Cabrillo to Acadia, see <a href="/guides/tide-pools-near-me/">tide pools near me</a>.</p>` },
    { h: 'The rules: look, don’t take', html: `<ul><li><b>Nothing leaves the beach.</b> The NPS says the La Jolla coastline is an ecological reserve, so nothing may be removed, living or dead. At Cabrillo, collecting any natural item, including shells and rocks, is strictly prohibited.</li>
<li><b>Most of this coast is a marine protected area.</b> The Matlahuayl State Marine Reserve, which includes La Jolla Cove, and the South La Jolla State Marine Reserve allow no take at all. The San Diego–Scripps Coastal State Marine Conservation Area allows only recreational hook-and-line fishing for a few coastal pelagic fish such as anchovy, sardine and mackerel. Fishing is not permitted at Cabrillo National Monument.</li>
<li><b>Leave rocks and animals where they are.</b> Cabrillo asks you not to move or turn rocks, not to pull off animals attached to them, and not to bring containers, nets or prying tools. Pets are not allowed in the Cabrillo tidepools.</li>
<li><b>Watch the water.</b> Never turn your back on the ocean, and keep an eye on the incoming tide so you can walk back the way you came.</li></ul>` },
    { h: 'What you can see', html: `<p>The NPS lists sea anemones, crabs, limpets, octopus, sea stars, sea slugs, sea hares and barnacles in the La Jolla pools; the Department of Fish and Wildlife adds snails and chitons. In the low zone at Cabrillo, the park names octopus, sea stars, nudibranchs, sea hares, spiny lobsters, urchins and small fish.</p>` },
  ],
  faq: (k) => [
    ['What is the best time to visit the La Jolla tide pools?', 'At a low tide of about 1 foot or lower that falls in daylight, from about an hour before to an hour after the low. The table on this page lists every such low tide in the next 30 days, updated nightly from NOAA.'],
    ['What time of year is best for tide pools in San Diego?', 'Late fall and winter. The National Park Service says the extreme low tides come in daylight then, while in summer the lowest tides generally come at night.'],
    ['Where are the best tide pools in La Jolla?', 'The National Park Service says tidepools run from Dike Rock near Scripps Pier south to Windansea Beach. The state names Sun Gold Point, Bird Rock and Pacific Beach (False) Point as the best spots in the South La Jolla reserve.'],
    ['What tide is best for the Cabrillo tidepools?', 'The National Park Service says 0.7 ft or lower. The park opens at 9 a.m. and the tidepool area usually closes at 4:30 p.m., so the low has to fall inside those hours.'],
    ['Can you take shells from the La Jolla or Cabrillo tide pools?', 'No. Nothing may be removed from the La Jolla coastline, living or dead, and at Cabrillo collecting any natural item, including shells and rocks, is strictly prohibited.'],
    ['Are there tide pools in San Diego right now?', 'Only near a low tide that is low enough. The tables on this page show the next ones at La Jolla and Cabrillo.'],
  ],
  sources: [
    ['National Park Service: La Jolla tidepools and the Children’s Pool', 'https://www.nps.gov/places/la-jolla-tidepools-and-the-children-s-pool.htm'],
    ['National Park Service: visit the Cabrillo tidepools', 'https://www.nps.gov/thingstodo/visit-the-cabrillo-tidepools.htm'],
    ['National Park Service: the rocky intertidal zone at Cabrillo', 'https://www.nps.gov/cabr/learn/nature/tidepools.htm'],
    ['UC San Diego Natural Reserve System: Scripps Coastal Reserve', 'https://nrs.ucsd.edu/reserves/scripps/'],
    ['California Department of Fish and Wildlife: San Diego–Scripps Coastal SMCA and Matlahuayl SMR', 'https://wildlife.ca.gov/Conservation/Marine/MPAs/San-Diego-Scripps-Coastal-Matlahuayl'],
    ['California Department of Fish and Wildlife: South La Jolla SMR and SMCA', 'https://wildlife.ca.gov/Conservation/Marine/MPAs/South-La-Jolla'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
