// Target: "clamming tides" (Keyword Planner US 1K–10K, pull 2026-12-12), with "razor clam tides" (100–1K) as a
// secondary term. Bands: ops/growth/tide-and-bite-seo/keyword-map.md in the studio repo.
// Google results 2026-12-12 (US, web search): ODFW "Start clamming", Salt Water Sportsman, Travel Oregon, Beach
// Connection news items, a Washington beach-town blog and a keyword-stuffed Seaside page. The agency pages say
// "negative tides are the best" but leave the dates to a tide table; the news items cover one weekend each. None
// lists the coming minus tides at the dig beaches. Ours: every evening low of +0.5 ft or lower at the three open
// Washington razor-clam beach groups (WDFW digs on PM tides from October to mid-March), every minus tide at the
// Clatsop beaches, and the lowest daylight low at the bay-clamming flats, all from the nightly NOAA predictions.
// Facts checked 2026-12-12 on WDFW (razor clam seasons page, current digs), ODFW (Start clamming, Marine Zone),
// Oregon Department of Agriculture, Washington DOH and the Town of Eastham shellfish pages. We make no rules of
// our own: openings, limits and closures are linked to the agencies.
import { sunTimes } from '../astro.mjs';
import { addDays, localToUtc } from '../time.mjs';

const DAYS = 30;
const RAZOR_MAX = 0.5; // ft; WDFW's December 2026 digs ran on evening lows from +0.3 to −0.5 ft
const WA_RAZOR = [['WA/westport', 'Twin Harbors'], ['WA/ocean-shores', 'Copalis & Mocrocks'], ['WA/long-beach', 'Long Beach']];
const CLATSOP = 'OR/seaside';
const FLATS = [
  ['OR/cannon-beach', 'Tillamook Bay (Garibaldi)'],
  ['OR/newport', 'Yaquina Bay (Newport)'],
  ['OR/coos-bay', 'Coos Bay'],
  ['WA/seattle', 'Puget Sound (Seattle)'],
  ['MA/wellfleet', 'Wellfleet, Cape Cod'],
  ['MA/cape-cod', 'Barnstable Harbor, Cape Cod'],
  ['MA/plymouth', 'Plymouth Bay'],
];

/** Low tides in the next DAYS days at one place, with a daylight flag. */
function lows(d) {
  const { zone, lat, lon } = d.p;
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), lat, lon);
    for (const e of d.ext) {
      if (e.type !== 'L' || !e.stamp.startsWith(date)) continue;
      const light = sun.sunrise !== null && sun.sunset !== null && e.t >= sun.sunrise && e.t <= sun.sunset;
      out.push({ ...e, date, light, pm: +e.stamp.slice(11, 13) >= 12 });
    }
  }
  return out;
}

/** WDFW: October to mid-March the good razor-clam lows come in the afternoon and evening; after mid-March, mornings. */
/** Heights to 0.1 ft, without a “−0.0”. Minus = rounds below zero. */
const fmt = (k, v) => k.ft(Math.abs(v) < 0.05 ? 0 : v);
const minus = (v) => v <= -0.05;

const razorSide = (date) => { const md = date.slice(5); return md >= '10-01' || md <= '03-15' ? 'pm' : 'am'; };

export default {
  slug: 'clamming-tides',
  kind: 'coast',
  published: '2026-12-12',
  nav: 'Clamming tides',
  dek: 'The next minus tides for razor clams in Washington and Oregon, and for bay clams from Tillamook to Cape Cod.',
  title: 'Clamming Tides: The Next Minus Tides for Razor & Bay Clams',
  description: 'The best clamming tides of the next 30 days from NOAA: evening razor clam lows in Washington, Clatsop minus tides, and bay flats from Oregon to Cape Cod.',
  h1: 'Clamming tides: the next minus tides for razor and bay clams',
  lede: 'The best clamming tides are minus tides, low tides that fall below the average lowest tide and uncover sand and mud that is under water most of the month. They come in sets of a few days around each new and full moon. Below are the clamming tides of the next 30 days at the Washington and Oregon razor clam beaches and at bay-clam flats from Tillamook Bay to Cape Cod, computed every night from NOAA predictions, with the agency pages to check before you dig.',
  places: (p) => [...WA_RAZOR.map(([k]) => k), CLATSOP, ...FLATS.map(([k]) => k)].includes(`${p.state}/${p.slug}`),
  related: ['spring-tide-vs-neap-tide', 'tide-pools-near-me'],
  live: (k) => {
    // Washington razor clam beaches: the evening (or, from mid-March, morning) lows low enough for a dig.
    const wa = WA_RAZOR.map(([key, label]) => ({ d: k.get(key), label }));
    const byDate = new Map();
    for (const { d, label } of wa) {
      for (const e of lows(d)) {
        if (e.v > RAZOR_MAX || (razorSide(e.date) === 'pm') !== e.pm) continue;
        if (!byDate.has(e.date)) byDate.set(e.date, {});
        byDate.get(e.date)[label] = { e, z: d.p.zone };
      }
    }
    const dates = [...byDate.keys()].sort();
    const cell = (x) => (x ? `${k.clock(x.e.t, x.z)}<br><b>${fmt(k, x.e.v)}</b>` : '–');
    const waTable = dates.length
      ? `<table><thead><tr><th>Day</th>${wa.map((x) => `<th>${k.esc(x.label)}</th>`).join('')}</tr></thead><tbody>${dates.map((date) => `<tr><td>${k.esc(k.shortDate(date))}</td>${wa.map((x) => `<td>${cell(byDate.get(date)[x.label])}</td>`).join('')}</tr>`).join('')}</tbody></table>`
      : '<p class="muted">None in the next 30 days.</p>';

    // Clatsop beaches: every minus tide, day or dark.
    const cl = k.get(CLATSOP);
    const clRows = lows(cl).filter((e) => minus(e.v));
    const clTable = clRows.length
      ? `<table><thead><tr><th>Day</th><th>Low tide</th><th class="num">Height</th><th>Light</th></tr></thead><tbody>${clRows.map((e) => `<tr><td>${k.esc(k.shortDate(e.date))}</td><td>${k.clock(e.t, cl.p.zone)}</td><td class="num"><b>${fmt(k, e.v)}</b></td><td>${e.light ? 'daylight' : 'dark'}</td></tr>`).join('')}</tbody></table>`
      : '<p class="muted">No minus tides in the next 30 days.</p>';

    // Bay-clam flats: how many minus tides, and the lowest one in daylight.
    const flatRows = FLATS.map(([key, label]) => {
      const d = k.get(key);
      const ls = lows(d);
      const mins = ls.filter((e) => minus(e.v));
      const dayLow = ls.filter((e) => e.light).sort((a, b) => a.v - b.v)[0];
      return `<tr><td><a href="${k.href(d.p.path)}">${k.esc(label)}</a></td><td class="num">${mins.length}<br><span class="small muted">${mins.filter((e) => e.light).length} in daylight</span></td><td>${dayLow ? `${k.esc(k.shortDate(dayLow.date))}, ${k.clock(dayLow.t, d.p.zone)}<br><b>${fmt(k, dayLow.v)}</b>` : '–'}</td></tr>`;
    }).join('');

    const ws = k.get('WA/westport');
    return `<h2>Washington razor clam beaches: low enough for a dig</h2>
<p>Every ${razorSide(k.day) === 'pm' ? 'afternoon and evening' : 'morning'} low tide of ${k.ft(RAZOR_MAX)} or lower in the next 30 days. These are the tides the Washington Department of Fish and Wildlife (WDFW) picks digs from, but <b>a dig is legal only on the days WDFW announces</b>, after marine toxin tests, and only on the beaches it names. Heights come from the NOAA stations on our <a href="${k.href(ws.p.path)}">Westport</a>, <a href="${k.href(k.get('WA/ocean-shores').p.path)}">Ocean Shores</a> and <a href="${k.href(k.get('WA/long-beach').p.path)}">Long Beach</a> pages.</p>
${waTable}
<p class="small muted">WDFW lists one low-tide time per dig day; for the December 2026 digs it ran about 15 to 20 minutes earlier than these NOAA stations. On an announced dig day, go by WDFW’s time.</p>
<h2>Oregon’s Clatsop beaches: every minus tide</h2>
<p>From NOAA’s Point Adams station at the mouth of the Columbia, the one on our <a href="${k.href(cl.p.path)}">Seaside tide page</a>. “Dark” means the low falls before sunrise or after sunset.</p>
${clTable}
<h2>Bay clam flats: minus tides in the next 30 days</h2>
<table><thead><tr><th>Flats</th><th class="num">Minus tides</th><th>Lowest daylight low</th></tr></thead><tbody>${flatRows}</tbody></table>
<p class="small muted">Where every minus tide falls after dark, the lowest daylight low can sit well above zero. Times are local. Heights are feet above mean lower low water (MLLW), so a minus number is below the average lowest tide. Computed ${k.esc(k.longDate(k.day))} from NOAA predictions; rebuilt every night. Not for navigation.</p>`;
  },
  sections: [
    { h: 'What tide is best for clamming', html: `<p>The lower, the better. The Oregon Department of Fish and Wildlife puts it simply: negative tides are the best, because the lower the tide, the more sand there is to dig in. A “minus” or negative tide is a low tide below 0.0 ft, the average of the lower of each day’s two low tides (mean lower low water), so it uncovers ground that stays wet on most days.</p>
<p>Minus tides come in runs of a few days around each new and full moon, the <a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>, and the deepest ones of the month come when the moon is also close to the Earth. WDFW says most successful razor clam digging happens one to two hours <b>before</b> the listed low tide, so be on the sand while the water is still dropping. Every <a href="/tides/washington/westport/">place page</a> shows the week’s low times and heights.</p>` },
    { h: 'Razor clams in Washington', html: `<p>WDFW manages razor clam digging on five ocean beaches: Long Beach, Twin Harbors, Copalis, Mocrocks and Kalaloch. It opens them a few days at a time, only after the clams test safe for marine toxins, and announces each set of digs on its razor clam page. As of December 12, 2026, Long Beach was postponed “until further notice” because domoic acid was still above the health guideline, and Kalaloch was not open because there were too few clams of harvestable size.</p>
<ul><li><b>Evening tides in winter.</b> From October to mid-March the best low tides come in the afternoon and evening, and those digs are open from noon to midnight only. After mid-March they shift to the morning.</li>
<li><b>Limit.</b> 15 clams per person per day, and you must keep the first 15 you dig, whatever their size or condition, each digger’s clams in a separate container.</li>
<li><b>License.</b> Everyone 16 or older needs a current Washington fishing license that covers razor clams.</li></ul>
<p>WDFW’s summer 2026 survey found fewer razor clams on Copalis and Mocrocks than in recent years, so expect fewer dig days this season.</p>` },
    { h: 'Razor clams in Oregon', html: `<p>The Oregon Department of Fish and Wildlife says about 90 percent of Oregon’s razor clams come from 18 miles of beach in Clatsop County, between Seaside and the Columbia River. Those beaches close to razor clamming every year from July 15 to September 30 to protect young clams; outside that, they are open unless the state closes them for marine toxins.</p>
<ul><li><b>Limit.</b> 15 razor clams a day, and you keep the first 15 you dig, regardless of size or condition.</li>
<li><b>License.</b> Everyone 12 or older needs an Oregon shellfish license to clam or crab.</li>
<li><b>Toxins.</b> Call the Oregon Department of Agriculture’s shellfish safety hotline, 1-800-448-2474, or check its closures page before you go.</li></ul>
<p>ODFW says clamming is a year-round opportunity on the Oregon coast and can be good through the winter when the seas are calm enough and the tides are low, but ocean swells can be unpredictable.</p>` },
    { h: 'Bay clams: Oregon bays, Puget Sound and Cape Cod', html: `<p>“Bay clams” is ODFW’s catch-all for everything that isn’t a razor clam: gapers, butter clams, littlenecks and cockles, with softshell and purple varnish clams often grouped in. They live in the mud and sand of bays and estuaries, where a minus tide uncovers whole flats. ODFW says almost all bays, beaches and estuaries on the Oregon coast have bay clams; softshell and purple varnish clams have their own daily limits in the Oregon regulations.</p>
<p>In <b>Washington</b>, the Department of Health handles safety and WDFW sets the seasons, beach by beach. Check the Department of Health’s Shellfish Safety Map on the day you go, or call its hotline, 1-800-562-5632. The department notes that cooking or freezing does not remove the toxins, that butter clams can hold them for up to years after an algae bloom ends, and that varnish clams build up higher levels than other clams.</p>
<p>In <b>Massachusetts</b>, recreational shellfish permits come from each town, not the state, and each town sets its own rules. Eastham, for example, sells its recreational permits at the town sticker office and asks you to carry the permit on the flats. Check the town’s shellfish department before you dig; the <a href="/tides/massachusetts/wellfleet/">Wellfleet</a> and <a href="/tides/massachusetts/cape-cod/">Barnstable Harbor</a> pages have the week’s low tides.</p>` },
    { h: 'Stay safe on the flats', html: `<ul><li>Start before low tide and leave while the tide is still low: on wide flats the water comes back faster than it seems, and channels fill first.</li>
<li>On ocean beaches, never turn your back on the surf. WDFW asks winter razor clam diggers to watch the surf, especially in storms or when the swell is forecast above 11 ft, and to check the National Weather Service ocean forecast first.</li>
<li>Winter evening digs end in the dark: bring a lantern or headlamp and know the way off the beach.</li>
<li>Tide times here are NOAA’s predictions, not for navigation. Wind, swell and river flow change real water levels.</li></ul>
<p>For the highest tides of the next 60 days, the other half of the same moon cycle, see <a href="/king-tides/">king tides</a>.</p>` },
  ],
  faq: [
    ['What is the best tide for clamming?', 'A minus tide, a low tide below 0.0 ft. The Oregon Department of Fish and Wildlife says negative tides are the best, because the lower the tide, the more sand there is to dig in.'],
    ['How long before low tide should you go clamming?', 'Washington’s Department of Fish and Wildlife says most successful razor clam digging happens one to two hours before the listed low tide.'],
    ['When are the next razor clam digs in Washington?', 'Only WDFW can say: it announces digs a few days at a time after marine toxin tests. The table on this page lists the evening low tides low enough for a dig in the next 30 days.'],
    ['Why are Washington razor clam digs in the evening in winter?', 'From October to mid-March the lowest tides come in the afternoon and evening, so WDFW opens those digs from noon to midnight only. After mid-March the good low tides shift to the morning.'],
    ['When is razor clamming closed on Oregon’s Clatsop beaches?', 'Every year from July 15 to September 30, to protect young clams. The beaches can also close at any time for marine toxins: call the Oregon Department of Agriculture hotline, 1-800-448-2474, before you go.'],
    ['Do you need a license to dig clams?', 'Yes in both states. Washington requires a fishing license that covers razor clams for everyone 16 or older; Oregon requires a shellfish license for everyone 12 or older. In Massachusetts, permits come from each town.'],
  ],
  sources: [
    ['WDFW: razor clam seasons and beaches (current digs, limits, tide timing)', 'https://wdfw.wa.gov/fishing/shellfishing-regulations/razor-clams'],
    ['ODFW: Start clamming', 'https://myodfw.com/articles/start-clamming'],
    ['ODFW: Razor clam conservation closure on Clatsop beaches', 'https://myodfw.com/news/razor-clam-conservation-closure-begins-july-15-clatsop-beaches'],
    ['Oregon Department of Agriculture: shellfish closures', 'https://www.oregon.gov/oda/food-safety/shellfish/pages/shellfish-closures.aspx'],
    ['Washington State Department of Health: recreational shellfish and the Shellfish Safety Map', 'https://doh.wa.gov/community-and-environment/shellfish/recreational-shellfish'],
    ['Town of Eastham, MA: recreational shellfish permits', 'https://www.eastham-ma.gov/315/Recreational-Shellfish-Permits'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
