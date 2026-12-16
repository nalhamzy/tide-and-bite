// Target: "tide pools near me" (Keyword Planner US 10K–100K, top-of-page bid $9.55; pull 2026-12-10).
// Google results 2026-12-10: NPS pages for single parks (Cabrillo, Point Reyes, Olympic), tourism and listicle
// pages. None lists, for many official spots at once, WHICH DAYS this month have a low tide in daylight that is low
// enough. Ours: every official spot below is tied to the NOAA station of one of our place pages, and the build
// computes the lowest daylight low tides of the next 30 days at each, against the height that spot's own manager
// recommends. Spot facts were checked on each manager's own page on 2026-12-10 (URLs in `url` and `sources`).
import { sunTimes } from '../astro.mjs';
import { addDays, localToUtc } from '../time.mjs';

const DAYS_AHEAD = 30;
const DEFAULT_MAX = 1.0; // feet above MLLW, used where the manager gives no figure (Olympic NP's "lower than 1 foot")

// key = our place page; max = recommended low-tide height in feet, with who says so; null = no figure published.
const SPOTS = [
  { region: 'Southern California', name: 'Cabrillo National Monument tidepools', where: 'Point Loma, San Diego', key: 'CA/san-diego', max: 0.7, maxBy: 'National Park Service', url: 'https://www.nps.gov/thingstodo/visit-the-cabrillo-tidepools.htm', note: 'National Park Service. Opens 9 a.m. and usually closes 4:30 p.m.; entrance fee. Collecting anything, living or dead, is prohibited. No cell service at the pools.' },
  { region: 'Southern California', name: 'La Jolla tidepools (Dike Rock to Windansea)', where: 'La Jolla, San Diego', key: 'CA/la-jolla', max: null, url: 'https://www.nps.gov/places/la-jolla-tidepools-and-the-children-s-pool.htm', note: 'Much of this shore sits in state marine protected areas where nothing may be taken. The Scripps Coastal Reserve shore is open at all times, with no beach access from the mesa top.' },
  { region: 'Southern California', name: 'Crystal Cove State Park', where: 'between Corona del Mar and Laguna Beach', key: 'CA/newport-beach', max: 1.5, maxBy: 'the park’s tidepool FAQ', url: 'https://www.parks.ca.gov/?page_id=644', note: 'California State Parks; day-use parking fee. Taking living things from the tidepools is prohibited (Crystal Cove SMCA).' },
  { region: 'Southern California', name: 'Laguna Beach tide pools (Treasure Island, Shaws Cove, Main Beach)', where: 'Laguna Beach', key: 'CA/laguna-beach', max: 2.0, maxBy: 'Laguna Ocean Foundation’s docents', url: 'https://www.lagunabeachcity.net/government/departments/marine-safety/tide-pools-ocean-wildlife-ecology/tide-pools', note: 'City of Laguna Beach Marine Safety. All the pools are in state marine reserves: no collecting, never turn rocks over. If lifeguards post “Rocks closed”, stay off.' },
  { region: 'Central California', name: 'Asilomar State Marine Reserve', where: 'Pacific Grove, by Monterey', key: 'CA/monterey', max: null, url: 'https://parks.ca.gov/?page_id=566', note: 'California State Parks, open 8 a.m. to sunset. A no-take reserve: no fishing or collecting.' },
  { region: 'Central California', name: 'Point Lobos State Natural Reserve (Weston Beach)', where: 'south of Carmel', key: 'CA/carmel-by-the-sea', max: null, url: 'https://www.parks.ca.gov/?page_id=571', note: 'California State Parks, 8 a.m. to 5 p.m. (last entry 4:30), vehicle fee, no dogs anywhere in the reserve. Everything is protected by law.' },
  { region: 'Northern California', name: 'Fitzgerald Marine Reserve', where: 'Moss Beach, north of Half Moon Bay', key: 'CA/half-moon-bay', max: null, url: 'https://www.smcgov.org/parks/fitzgerald-marine-reserve', note: 'San Mateo County Parks. No buckets, no dogs at the pools, nothing removed. The ramp to the pools has been closed; check the county’s closures page for the detour.' },
  { region: 'Northern California', name: 'Sculptured Beach, Point Reyes National Seashore', where: 'south of Limantour', key: 'CA/point-reyes', max: 0, maxBy: 'National Park Service (“minus low tide”)', url: 'https://www.nps.gov/pore/planyourvisit/tidepooling.htm', note: 'National Park Service, which calls it the best and safest tidepools at Point Reyes. At high tide there is no way out: leave within an hour after the tide turns.' },
  { region: 'Oregon', name: 'Haystack Rock Marine Garden', where: 'Cannon Beach', key: 'OR/cannon-beach', max: null, url: 'https://haystackrockawareness.com/rules-and-regulations', note: 'Haystack Rock Awareness Program (City of Cannon Beach). No climbing the rock; no taking animals or seaweed except single mussels for bait; dogs leashed.' },
  { region: 'Oregon', name: 'Yaquina Head Outstanding Natural Area (Cobble Beach)', where: 'Newport', key: 'OR/newport', max: null, url: 'https://www.blm.gov/visit/yaquina-head-outstanding-natural-area', note: 'Bureau of Land Management; vehicle fee; 8 a.m. to sunset. No pets in the Cobble Beach pools. Seal pupping and seabird nesting can close access in late spring and summer.' },
  { region: 'Oregon', name: 'Yachats State Recreation Area', where: 'Yachats', key: 'OR/yachats', max: null, url: 'https://stateparks.oregon.gov/park_133.php', note: 'Oregon State Parks. The path down is steep: go on calmer days. Yachats Marine Garden allows no shellfish or invertebrate take.' },
  { region: 'Washington', name: 'Hole-in-the-Wall and Rialto Beach, Olympic National Park', where: 'near La Push', key: 'WA/la-push', max: 1.0, maxBy: 'National Park Service', url: 'https://www.nps.gov/olym/planyourvisit/tidepool-activities.htm', note: 'National Park Service; a 1.5-mile beach walk from Rialto Beach. Do not cross when the tide starts to cover the arch floor. Normal park entrance fees, nothing extra to tidepool.' },
  { region: 'New England', name: 'Acadia National Park (Ship Harbor, Bar Island)', where: 'near Bar Harbor', key: 'ME/bar-harbor', max: null, url: 'https://www.nps.gov/acad/planyourvisit/tidepooling.htm', note: 'National Park Service; collecting is prohibited. Go from 1.5 hours before to 1.5 hours after low tide. If the tide cuts you off on Bar Island, the bar is under water for about 9 hours.' },
  { region: 'New England', name: 'Odiorne Point State Park', where: 'Rye', key: 'NH/rye', max: null, url: 'https://www.nhstateparks.org/visit/state-parks/odiorne-point-state-park', note: 'New Hampshire State Parks; small entry fee, no pets. Collecting is not allowed, living or dead, shells and stones included.' },
];

/** Low tides between sunrise and sunset over the next DAYS_AHEAD days, for one place. */
function daylightLows(d) {
  const { zone, lat, lon } = d.p;
  const out = [];
  for (let i = 0; i < DAYS_AHEAD; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    if (sun.sunrise === null || sun.sunset === null) continue;
    for (const e of d.ext) if (e.type === 'L' && e.t >= sun.sunrise && e.t <= sun.sunset) out.push({ ...e, date });
  }
  return out;
}

export default {
  slug: 'tide-pools-near-me',
  kind: 'coast',
  published: '2026-12-10',
  nav: 'Tide pools near me',
  dek: 'The best daylight low tides of the next 30 days at 14 official tide-pool spots, with each spot’s rules.',
  title: 'Tide Pools Near Me: Best Low Tides This Month',
  description: 'The best daylight low tides of the next 30 days at 14 official US tide-pool spots, from Cabrillo to Acadia, with NOAA times and each spot’s own rules.',
  h1: 'Tide pools near me: the best low tides this month',
  lede: 'Tide pools only open up at low tide, and not every low tide is low enough: the best days are the ones with a very low tide, often below zero, that falls in daylight. Below are 14 official tide-pool spots on the US coast, from Cabrillo in San Diego to Acadia in Maine, with the lowest daylight low tides of the next 30 days at each, computed from NOAA predictions every night, and the rules each park sets.',
  places: (p) => SPOTS.some((s) => s.key === `${p.state}/${p.slug}`),
  related: ['minus-tide'],
  live: (k) => {
    const rows = SPOTS.map((s) => {
      const d = k.get(s.key);
      const lows = daylightLows(d);
      const max = s.max ?? DEFAULT_MAX;
      const good = lows.filter((e) => e.v <= max);
      const best = [...lows].sort((a, b) => a.v - b.v).slice(0, 3).sort((a, b) => a.t - b.t);
      return { s, d, good, best, max };
    });
    let region = '';
    const body = rows.map(({ s, d, good, best, max }) => {
      const head = s.region !== region ? `<tr><th colspan="2">${k.esc(s.region)}</th></tr>` : '';
      region = s.region;
      const list = best.map((e) => `<span style="white-space:nowrap">${k.esc(k.shortDate(e.date).slice(5))} ${k.clock(e.t, d.p.zone)}</span> <b style="white-space:nowrap">${k.ft(e.v)}</b>`).join('<br>');
      const target = s.max === null ? `${k.ft(max)} or lower (our default)` : `${k.ft(max)} or lower (${k.esc(s.maxBy)})`;
      return `${head}<tr><td><a href="${k.esc(s.url)}" rel="noopener"><b>${k.esc(s.name)}</b></a><br><span class="small muted">${k.esc(s.where)} · tides: <a href="${k.href(d.p.path)}">${k.esc(k.name(d.p))}</a><br>${good.length} good daylight lows: ${target}</span></td><td>${list || '<span class="muted">none in daylight</span>'}</td></tr>`;
    }).join('');
    const lowest = rows.flatMap((r) => r.best.map((e) => ({ ...e, r }))).sort((a, b) => a.v - b.v)[0];
    return `<h2>The best tide-pool days of the next 30 days</h2>
<p>${lowest ? `The lowest daylight tide in this list is <b>${k.ft(lowest.v)}</b> at ${k.esc(lowest.r.s.name)} on ${k.esc(k.shortDate(lowest.date))} at ${k.clock(lowest.t, lowest.r.d.p.zone)}. ` : ''}For each spot: the three lowest low tides that fall between sunrise and sunset, and how many daylight low tides in the next 30 days reach the height that spot’s manager recommends.</p>
<table><thead><tr><th>Spot</th><th>Lowest daylight lows</th></tr></thead><tbody>${body}</tbody></table>
<p class="small muted">Times are local; heights are feet above mean lower low water (MLLW), so a minus number is below the average lowest tide. Tides come from the NOAA station of the linked place page, which can be a few miles from the pools and a few minutes off. Where a manager publishes no height, we use ${k.ft(DEFAULT_MAX)}, the figure Olympic National Park gives. Computed ${k.esc(k.longDate(k.day))}; rebuilt every night.</p>`;
  },
  sections: [
    { h: 'When to go: the low tide that matters', html: `<p>The pools are only exposed near low tide, and the lower the tide, the more of the shore you can see. Park managers put numbers on it: the National Park Service says the Cabrillo tidepools are best at a 0.7 ft tide or lower, Olympic National Park says to aim for tides lower than 1 foot (best below zero), and Point Reyes says to go on a minus low tide. A low tide of 2 or 3 feet leaves most of the pools under water.</p>
<p>Timing matters as much as height. Point Reyes advises arriving an hour or more before low tide and leaving within an hour after the tide turns; Acadia gives a window from 1.5 hours before to 1.5 hours after low tide. A very low tide at 2 a.m. is no use, which is why the table above counts only low tides between sunrise and sunset. On every one of our place pages (find yours with <a href="/tides-near-me/">tides near me</a>) the 7-day table shows every low tide with its height, so you can plan a trip anywhere on the coast.</p>` },
    { h: 'Stay safe on the rocks', html: `<ul><li><b>Never turn your back on the ocean.</b> The National Weather Service warns that sneaker waves can run at least 150 feet up a beach without warning. Watch the waves for a while before you go out, and stay off big logs.</li>
<li><b>Know your way back.</b> The tide comes back in faster than it seems. At Point Reyes the NPS warns that at high tide there is no way out, and at Acadia’s Bar Island the bar stays under water for about 9 hours.</li>
<li><b>Wear closed-toe shoes with grip.</b> Algae makes wet rock extremely slippery; the NPS advises against flip-flops and against leaping from rock to rock.</li>
<li><b>Keep small children within arm’s reach</b>, and check for posted closures before you go: lifeguards close the rocks in Laguna Beach in big surf, and seal pupping and nesting seasons close parts of Yaquina Head.</li></ul>` },
    { h: 'Look, don’t take', html: `<p>Most of the best tide pools in the US are protected. At Cabrillo, Acadia, Odiorne Point and in California’s marine reserves (La Jolla, Laguna Beach, Crystal Cove, Asilomar, Point Lobos, Fitzgerald) collecting is prohibited, and at Cabrillo that includes empty shells and rocks. NOAA’s advice holds everywhere: step on bare rock, leave plants and animals where they are, and if you lift a rock, put it back exactly as you found it. Never pull an animal off the rock it clings to. No buckets or containers at Cabrillo or Fitzgerald; no pets at the pools at Cabrillo, Fitzgerald, Yaquina Head’s Cobble Beach, Olympic’s tidepools or Odiorne Point.</p>` },
    { h: 'What you might see', html: `<p>On the Pacific coast: ochre sea stars, giant green anemones, sea urchins, hermit crabs, chitons and, with luck, an octopus or a nudibranch (Cabrillo, Point Reyes and Olympic all list them). In New England the pools are colder and the cast changes: green sea urchins, periwinkles, Jonah crabs, small anemones and sea stars at Acadia and Odiorne Point. Haystack Rock in Cannon Beach adds seabirds: Oregon’s state ocean site says the rock holds the second-largest tufted puffin nesting colony in Oregon.</p>` },
    { h: 'Reading the tide numbers', html: `<p>Tide heights on our pages and in the table above are in feet above <b>mean lower low water</b> (MLLW), the average of each day’s lower low tide. A <a href="/guides/minus-tide/">minus tide</a> such as −1.2 ft is lower than that average and uncovers shore that is usually under water. The very lowest tides come around new and full moon, which is also when the highest <a href="/king-tides/">king tides</a> happen. For how all this works, see <a href="/how-tides-work/">how tides work</a>; to find the nearest place to you, use <a href="/tides-near-me/">tides near me</a>.</p>` },
  ],
  faq: (k) => [
    ['What tide is best for tide pooling?', 'A low tide at or below about 1 foot, and better still a minus tide, that falls in daylight. Park figures differ: Cabrillo says 0.7 ft or lower, Olympic National Park says under 1 foot, and Point Reyes says a minus low tide.'],
    ['How early should I get to the tide pools?', 'About an hour before low tide. Point Reyes advises arriving an hour or more before and leaving within an hour after the tide turns; Acadia gives 1.5 hours either side of low tide.'],
    ['Can I take shells or animals from tide pools?', 'Usually not. Collecting is prohibited at Cabrillo, Acadia, Odiorne Point and in California’s marine reserves, and at Cabrillo that includes empty shells and rocks. Leave everything where you found it.'],
    ['Where are the best tide pools in the US?', 'Well-known official spots include Cabrillo National Monument and La Jolla in San Diego, Laguna Beach and Crystal Cove, Asilomar and Point Lobos near Monterey, Fitzgerald Marine Reserve, Point Reyes, Haystack Rock and Yaquina Head in Oregon, Olympic National Park, and Acadia in Maine.'],
    ['Why are some low tides shown as negative numbers?', 'Heights are measured from mean lower low water, the average of each day’s lowest tide. A negative low tide is lower than that average, so it uncovers more of the shore: the best days for tide pooling.'],
  ],
  sources: [
    ['National Park Service: visit the Cabrillo tidepools', 'https://www.nps.gov/thingstodo/visit-the-cabrillo-tidepools.htm'],
    ['National Park Service: tidepooling at Point Reyes', 'https://www.nps.gov/pore/planyourvisit/tidepooling.htm'],
    ['National Park Service: tidepool activities, Olympic National Park', 'https://www.nps.gov/olym/planyourvisit/tidepool-activities.htm'],
    ['National Park Service: tidepooling in Acadia', 'https://www.nps.gov/acad/planyourvisit/tidepooling.htm'],
    ['NOAA Ocean Service: what is a tide pool?', 'https://oceanservice.noaa.gov/facts/tide-pool.html'],
    ['National Weather Service: sneaker waves', 'https://www.weather.gov/safety/sneaker-waves'],
    ['California Department of Fish and Wildlife: marine protected areas', 'https://wildlife.ca.gov/Conservation/Marine/MPAs'],
    ['Crystal Cove State Park: tidepool FAQ', 'https://www.crystalcovestatepark.org/faq-tidepool/'],
    ['Laguna Ocean Foundation: tidepool locations', 'https://lagunaoceanfoundation.org/tidepool-locations/'],
    ['San Mateo County Parks: Fitzgerald Marine Reserve closures', 'https://www.smcgov.org/parks/news/fitzgerald-marine-reserve-closures'],
    ['Haystack Rock Awareness Program: rules', 'https://haystackrockawareness.com/rules-and-regulations'],
    ['Oregon Ocean Information: Haystack Rock Marine Garden', 'https://oregonocean.info/index.php/marine-gardens/haystack-rock'],
    ['Bureau of Land Management: Yaquina Head', 'https://www.blm.gov/visit/yaquina-head-outstanding-natural-area'],
    ['Seacoast Science Center: Odiorne Point tide pools', 'https://www.seacoastsciencecenter.org/visit/tide-pools/'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
