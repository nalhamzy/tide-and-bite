// Target: "spring tide" and "neap tide" (Keyword Planner US 10K–100K each, pull 2026-12-12).
// Google results 2026-12-12 (US): NOAA Ocean Service, Britannica, NASA, Old Farmer's Almanac, WorldTides, Met Office;
// an AI Overview for "neap tide". People Also Ask: "How do you know if it's a spring or neap tide?", "What is the
// difference between neap tide and spring tide?", "What is stronger, neap or spring tide?". Related searches include
// "neap tide today". Every ranking page explains the idea in general; none gives the coming spring and neap dates or
// shows how much the range really changes at real US beaches. Ours: the next moon phases (instants checked against
// USNO), today's spring/neap status, and each sample place's biggest and smallest daily range in the next 30 days
// from the nightly NOAA predictions. Facts checked 2026-12-12 on NOAA Ocean Service pages (see sources).
import { moonPhases } from '../astro.mjs';
import { addDays, localDate } from '../time.mjs';

const H = 36e5, DAY = 24 * H;
const DAYS = 30;
const NEAR = 2; // days: our "around the new/full or quarter moon" window, the same as our fishing rating uses
const ET = 'America/New_York';
const SAMPLES = ['ME/bar-harbor', 'NY/montauk', 'SC/myrtle-beach', 'FL/miami-beach', 'TX/galveston', 'CA/la-jolla', 'WA/la-push', 'AK/anchorage'];

/** Principal moon phases from `from` for `days` days, each tagged spring (new, full) or neap (quarters). */
const phaseEvents = (from, days) => moonPhases(from, from + days * DAY).map((p) => ({ ...p, tide: p.quarter % 2 === 0 ? 'spring' : 'neap' }));

/** Each local day's range (highest high minus lowest low) for the next DAYS days at one place. */
function dailyRanges(d) {
  const out = [];
  for (let i = 0; i < DAYS; i++) {
    const date = addDays(d.day, i);
    const es = d.ext.filter((e) => e.stamp.startsWith(date));
    const hs = es.filter((e) => e.type === 'H'), ls = es.filter((e) => e.type === 'L');
    if (hs.length && ls.length) out.push({ date, range: Math.max(...hs.map((e) => e.v)) - Math.min(...ls.map((e) => e.v)) });
  }
  return out;
}

/** Today's status: how far the build time is from the nearest new/full moon and the nearest quarter. */
function today(k) {
  const around = phaseEvents(k.built - 10 * DAY, 20);
  const dist = (tide) => Math.min(...around.filter((e) => e.tide === tide).map((e) => Math.abs(e.t - k.built))) / DAY;
  const toSpring = dist('spring'), toNeap = dist('neap');
  const kind = toSpring <= NEAR ? 'spring' : toNeap <= NEAR ? 'neap' : 'between';
  return { kind, line: kind === 'spring' ? 'a spring-tide period: the moon is within 2 days of new or full'
    : kind === 'neap' ? 'a neap-tide period: the moon is within 2 days of a quarter'
      : 'between spring and neap tides: the moon is more than 2 days from new, full or a quarter' };
}

const etDate = (t) => localDate(t, ET);
const daysApart = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / DAY;

export default {
  slug: 'spring-tide-vs-neap-tide',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'Spring tide vs neap tide',
  dek: 'The next spring and neap tide dates, and how much the tide range really changes at 8 US places.',
  title: 'Spring Tide vs Neap Tide: This Month’s Dates and Ranges',
  description: 'Spring tide vs neap tide in plain words: the next spring and neap dates, and how much the tide range really changes at 8 US places, from NOAA predictions.',
  h1: 'Spring tide vs neap tide: this month’s dates and real ranges',
  lede: 'A spring tide is the bigger-than-usual tide that comes with every new and full moon; a neap tide is the smaller one that comes at the quarter moons, about a week later. Neither has anything to do with the season. Below are the next spring and neap tide dates, and how much the tide range really changes at eight US places from Maine to Alaska, computed every night from NOAA predictions.',
  places: (p) => SAMPLES.includes(`${p.state}/${p.slug}`),
  related: ['tide-pools-near-me', 'la-jolla-tide-pools'],
  live: (k) => {
    const events = phaseEvents(k.built - DAY, DAYS + 1).slice(0, 5);
    const now = today(k);
    const springs = events.filter((e) => e.tide === 'spring').map((e) => etDate(e.t));
    const quarters = events.filter((e) => e.tide === 'neap').map((e) => etDate(e.t));
    const rows = SAMPLES.map((key) => {
      const d = k.get(key);
      const r = dailyRanges(d);
      const big = r.reduce((a, b) => (b.range > a.range ? b : a));
      const small = r.reduce((a, b) => (b.range < a.range ? b : a));
      return { d, big, small };
    });
    const nearSpring = rows.filter((x) => springs.some((s) => daysApart(s, x.big.date) <= NEAR)).length;
    const nearNeap = rows.filter((x) => quarters.some((s) => daysApart(s, x.small.date) <= NEAR)).length;
    const cell = (x) => `<b>${k.ft(x.range)}</b><br><span class="small muted">${k.esc(k.shortDate(x.date))}</span>`;
    return `<h2>Is it a spring or neap tide today?</h2>
<p>${k.esc(k.longDate(k.day))} is ${k.esc(now.line)}.</p>
<table><thead><tr><th>Moon phase</th><th>Date (Eastern time)</th><th>Tides</th></tr></thead><tbody>${events.map((e) => `<tr><td>${k.esc(e.name)}</td><td>${k.esc(k.shortDate(etDate(e.t)))}, ${k.clock(e.t, ET)}</td><td>${e.tide === 'spring' ? '<b>Spring</b>' : 'Neap'}</td></tr>`).join('')}</tbody></table>
<h2>How much the range really changes</h2>
<p>For each place: the biggest and the smallest daily tide range (the day’s highest high minus its lowest low) in the next ${DAYS} days. At ${nearSpring} of ${rows.length} places the biggest range falls within ${NEAR} days of a new or full moon, and at ${nearNeap} of ${rows.length} the smallest falls within ${NEAR} days of a quarter moon.</p>
<table><thead><tr><th>Place</th><th class="num">Biggest range</th><th class="num">Smallest range</th></tr></thead><tbody>${rows.map(({ d, big, small }) => `<tr><td><a href="${k.href(d.p.path)}">${k.esc(k.name(d.p))}</a>, ${d.p.state}</td><td class="num">${cell(big)}</td><td class="num">${cell(small)}</td></tr>`).join('')}</tbody></table>
<p class="small muted">Moon phases are computed by us and match the US Naval Observatory to within about a minute; dates and times are Eastern; on the Pacific coast the same moment is 3 hours earlier, so a phase just after midnight Eastern falls on the evening before there. Ranges are local days, in feet, from NOAA’s high and low predictions for the station on each place page. Computed ${k.esc(k.longDate(k.day))}; rebuilt every night.</p>`;
  },
  sections: [
    { h: 'What is a spring tide?', html: `<p>NOAA describes a spring tide as the “springing forth” of the tide at new and full moon. It has nothing to do with spring the season: it happens twice every lunar month, all year long. At new and full moon the sun, moon and Earth line up, so the sun’s pull adds to the moon’s. High tides are a little higher and low tides a little lower than average, so the range between them is bigger.</p>` },
    { h: 'What is a neap tide?', html: `<p>About a week after a spring tide, at the first and last quarter moon (when the moon looks half full), the sun and moon are at right angles to each other. The sun’s tide then partly cancels the moon’s. NOAA calls the result moderate tides: high tides a little lower and low tides a little higher than average. Every lunar month brings two sets of spring tides and two sets of neap tides.</p>` },
    { h: 'Spring tides and king tides', html: `<p>NOAA notes that spring tides are popularly called king tides, but the name usually goes to the very highest of them. Those come when a new or full moon falls close to perigee, the moon’s nearest point to Earth: a perigean spring tide, which NOAA says lines up 6 to 8 times a year. NOAA says its high tides can be more than a foot higher than those of a spring tide with the moon at its farthest. It can bring minor flooding in low-lying areas, but NOAA says major coastal flooding usually takes strong onshore winds and a storm as well. Our <a href="/king-tides/">king tides page</a> ranks the highest tides of the next 60 days at every place we cover.</p>` },
    { h: 'What it means on the beach', html: `<p>The lowest low tides of the month come with the spring tides, which is why the best tide-pool days cluster around new and full moon: see <a href="/guides/tide-pools-near-me/">tide pools near me</a>, or the day-by-day list for <a href="/guides/la-jolla-tide-pools/">La Jolla and Cabrillo</a>. The highest high tides come then too, so check the time of high water before you walk around a headland or park close to the water.</p>
<p>The table above also shows that the moon’s phase is not the whole story. NOAA explains that the shape of the shoreline, and of bays and estuaries, can magnify or damp the tide, and that in parts of the Gulf of Mexico there is only one high and one low tide a day. So the same moon gives a much bigger swing in some towns than in others. For how tides work in general, see <a href="/how-tides-work/">how tides work</a>.</p>` },
    { h: 'How to tell which one you have', html: `<p>Look at the moon: around a new or full moon you get spring tides, around a half moon neap tides. Or open the tide page for your town (find it with <a href="/tides-near-me/">tides near me</a>): it says how far the water moves from one turn of the tide to the next over the coming week, and lists the next 60 days’ highest tide.</p>` },
  ],
  faq: (k) => [
    ['What is the difference between a spring tide and a neap tide?', 'Spring tides come at new and full moon, when the sun and moon line up: high tides a little higher and low tides a little lower than average. Neap tides come at the quarter moons, about a week later, when the sun and moon are at right angles: high tides a little lower and low tides a little higher.'],
    ['Why is it called a spring tide?', 'NOAA says the name comes from the tide “springing forth”. It has nothing to do with the season: spring tides happen twice every lunar month, all year long.'],
    ['Is a spring tide the same as a king tide?', 'King tide is a popular name for the highest spring tides. The very highest are perigean spring tides, when a new or full moon falls close to the moon’s nearest point to Earth, which NOAA says happens 6 to 8 times a year.'],
    ['Is it a spring or neap tide today?', `${k.longDate(k.day)} is ${today(k).line}. This page updates every night.`],
    ['How often do spring and neap tides happen?', 'Each lunar month brings two sets of spring tides and two sets of neap tides, about a week apart.'],
  ],
  sources: [
    ['NOAA Ocean Service: what are spring and neap tides?', 'https://oceanservice.noaa.gov/facts/springtide.html'],
    ['NOAA Ocean Service: tides tutorial, changing angles and the tides', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides06_variations.html'],
    ['NOAA Ocean Service: what is a perigean spring tide?', 'https://oceanservice.noaa.gov/facts/perigean-spring-tide.html'],
    ['NOAA Ocean Service: tides tutorial, types and causes of tidal cycles', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides07_cycles.html'],
    ['NOAA Ocean Service: tides tutorial, what affects tides besides the sun and moon', 'https://oceanservice.noaa.gov/education/tutorial_tides/tides08_othereffects.html'],
    ['US Naval Observatory: phases of the moon', 'https://aa.usno.navy.mil/data/MoonPhases'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
