// /tides/<state>/<region>/ : one page for a body of water that several of our place pages share, built only where
// the places really differ (scaled-content rule): the page's own numbers are how the tide changes along the water.
//
// Puget Sound: "puget sound tides" and "puget sound tide table" (Keyword Planner US 1K–10K each, discover pull
// 2026-12-12). Our five Puget Sound places run from Port Townsend in the north to Olympia at the southern end; the
// page shows today's and this week's tides at all five, and how much later and bigger the tide gets down the Sound.
import { layout, esc, href, faqHtml, faqLd } from './html.mjs';
import { clock, shortDate, longDate, addDays, midnight, zoneAbbr } from './time.mjs';
import { ft } from './tides.mjs';
import { displayName } from './page-place.mjs';
import { pairDelays } from './guides/beach-vs-bay-tides.mjs';

export const REGIONS = [
  { state: 'WA', slug: 'puget-sound', name: 'Puget Sound', places: ['WA/port-townsend', 'WA/everett', 'WA/seattle', 'WA/tacoma', 'WA/olympia'] },
];

const DAYS = 30;
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const gap = (min) => { const a = Math.round(Math.abs(min)), h = Math.floor(a / 60), m = a % 60; return `${h ? `${h} h ` : ''}${m} min ${min < 0 ? 'earlier' : 'later'}`; };

/** Regions a place page should link to. */
export const regionsFor = (p) => REGIONS.filter((r) => r.places.includes(`${p.state}/${p.slug}`));
export const regionPath = (r, stateSlug) => `/tides/${stateSlug}/${r.slug}/`;

function dailyRange(d) {
  const rs = [];
  for (let i = 0; i < DAYS; i++) {
    const es = d.ext.filter((e) => e.stamp.startsWith(addDays(d.day, i)));
    const hs = es.filter((e) => e.type === 'H'), ls = es.filter((e) => e.type === 'L');
    if (hs.length && ls.length) rs.push(Math.max(...hs.map((e) => e.v)) - Math.min(...ls.map((e) => e.v)));
  }
  return rs.reduce((s, x) => s + x, 0) / rs.length;
}

export function regionPage({ region, datas, dupNames, built }) {
  const ds = region.places.map((key) => {
    const d = datas.get(key);
    if (!d) throw new Error(`region ${region.slug}: no place ${key}`);
    return d;
  });
  const first = ds[0], z = first.p.zone, day = first.day;
  const path = regionPath(region, first.p.stateSlug);
  const tz = zoneAbbr(first.today.start + 12 * 36e5, z);
  const name = (d) => esc(displayName(d.p, dupNames));
  const t0 = midnight(day, z), t1 = midnight(addDays(day, DAYS), z);
  const win = (d) => d.ext.filter((e) => e.t >= t0 && e.t < t1);
  const stats = ds.map((d, i) => {
    const pd = i === 0 ? null : pairDelays(win(first), d.ext);
    return { d, range: dailyRange(d), high: pd && median(pd.H.map((x) => x.min)), low: pd && median(pd.L.map((x) => x.min)) };
  });
  const last = stats.at(-1);

  const cell = (es) => es.map((e) => `${clock(e.t, z)} <span class="muted small">${ft(e.v)}</span>`).join('<br>') || '–';
  const todayRows = ds.map((d) => `<tr><td><a href="${href(d.p.path)}">${name(d)}</a><br><span class="small muted">${esc(d.p.station.name)}</span></td><td>${cell(d.today.ext.filter((e) => e.type === 'H'))}</td><td>${cell(d.today.ext.filter((e) => e.type === 'L'))}</td></tr>`).join('');
  const weekDays = first.days.map((f) => f.date);
  const weekCell = (d, date, type) => {
    const es = d.ext.filter((e) => e.stamp.startsWith(date) && e.type === type);
    if (!es.length) return '–';
    const e = es.reduce((a, b) => (type === 'H' ? (b.v > a.v ? b : a) : (b.v < a.v ? b : a)));
    return `${clock(e.t, z)}<br><span class="muted small">${ft(e.v)}</span>`;
  };
  const weekTable = (type) => `<div style="overflow-x:auto"><table class="week"><thead><tr><th>Day</th>${ds.map((d) => `<th>${name(d)}</th>`).join('')}</tr></thead><tbody>${weekDays.map((date) => `<tr><td class="d">${shortDate(date).replace(', ', '<br>')}</td>${ds.map((d) => `<td>${weekCell(d, date, type)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  const alongRows = stats.map((s) => `<tr><td><a href="${href(s.d.p.path)}">${name(s.d)}</a></td><td class="num">${s.high === null ? '<span class="muted">reference</span>' : gap(s.high)}</td><td class="num">${s.low === null ? '<span class="muted">reference</span>' : gap(s.low)}</td><td class="num">${ft(s.range)}</td></tr>`).join('');

  const qa = [
    [`When is high tide in ${region.name} today?`, `It depends where you are on the Sound. On ${longDate(day)}: ${ds.map((d) => `${displayName(d.p, dupNames)} ${d.today.ext.filter((e) => e.type === 'H').map((e) => clock(e.t, z)).join(' and ') || 'no high tide'}`).join('; ')} (${tz}).`],
    [`Why is the tide later in Olympia than in Port Townsend?`, `The tide comes into ${region.name} from the north and takes time to travel down it. Over the next ${DAYS} days NOAA’s predictions put high tide at ${displayName(last.d.p, dupNames)} a median ${gap(last.high)} than at ${displayName(first.p, dupNames)}, and low tide ${gap(last.low)}.`],
    [`How big are the tides in ${region.name}?`, `They grow toward the south. Over the next ${DAYS} days the average daily range (highest high minus lowest low) is ${ft(stats[0].range)} at ${displayName(first.p, dupNames)} and ${ft(last.range)} at ${displayName(last.d.p, dupNames)}.`],
    ['Which tide table should I use in Puget Sound?', 'The station closest to you on the same stretch of water. Each place page below names its NOAA station; NOAA has many more stations around the Sound on its tide predictions map.'],
  ];

  const body = `
<h1>${esc(region.name)} Tide Table Today</h1>
<p class="muted">${longDate(day)} · times in ${tz} · ${ds.length} NOAA stations from ${name(first)} to ${name(last.d)}</p>
<p class="lede">The tide in ${esc(region.name)} is not one tide: it arrives later and rises higher the farther south you go. Over the next ${DAYS} days NOAA predicts high tide at ${name(last.d)} a median ${gap(last.high)} than at ${name(first)}, with an average daily range of ${ft(last.range)} against ${ft(stats[0].range)}. Below are today’s tides at all ${ds.length} of our ${esc(region.name)} stations, this week’s highest and lowest tides, and how the tide changes down the Sound.</p>
<h2>${esc(region.name)} tides today</h2>
<div style="overflow-x:auto"><table><thead><tr><th>Place (NOAA station), north to south</th><th>High tide</th><th>Low tide</th></tr></thead><tbody>${todayRows}</tbody></table></div>
<h2>How the tide changes down the Sound</h2>
<div style="overflow-x:auto"><table><thead><tr><th>Place</th><th class="num">High tide vs ${name(first)}</th><th class="num">Low tide vs ${name(first)}</th><th class="num">Average daily range</th></tr></thead><tbody>${alongRows}</tbody></table></div>
<p class="small muted">Median gap between each tide at ${name(first)} and the matching tide at each place over the next ${DAYS} days; range = each day’s highest high minus lowest low, averaged. From NOAA predictions, computed ${longDate(day)}, rebuilt every night.</p>
<h2>${esc(region.name)} tide table: highest tide each day, next 7 days</h2>
${weekTable('H')}
<h2>Lowest tide each day, next 7 days</h2>
${weekTable('L')}
<p class="small muted">Local time (${tz}), feet above mean lower low water (MLLW). Each place page has every high and low, a tide curve, fishing times and a 30-day calendar.</p>
<h2>${esc(region.name)} tide questions</h2>
${faqHtml(qa)}
<p>See also: <a href="${href('/guides/beach-vs-bay-tides/')}">why tides run later inside bays</a>, <a href="${href('/guides/highest-tides-in-the-us/')}">the highest tides in the US</a> and <a href="${href(`/tides/${first.p.stateSlug}/`)}">all ${esc(first.p.stateName)} tide charts</a>.</p>
<p class="note"><b>Not for navigation.</b> These are NOAA’s astronomical predictions. Wind, river flow and storms move real water levels.</p>`;

  return {
    path,
    html: layout({
      title: `${region.name} Tides Today: Tide Table for ${ds.length} Stations`,
      description: `${region.name} tide table for ${shortDate(day)}: high and low tides at ${ds.length} NOAA stations from ${displayName(first.p, dupNames)} to ${displayName(last.d.p, dupNames)}, and how the tide changes down the Sound.`,
      path, body, built,
      crumbs: [['Home', '/'], [first.p.stateName, `/tides/${first.p.stateSlug}/`], [region.name, path]],
      jsonld: [faqLd(qa)],
    }),
  };
}
