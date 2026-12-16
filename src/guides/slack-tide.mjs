// Target: "slack water" (KP US 10K–100K) and "slack tide" (KP US 1K–10K), Keyword Planner discover pull 2026-12-12.
// Ranking pages define slack in a sentence; none shows, with real predictions, how far slack water falls from
// high and low tide at named US inlets. Ours: NOAA's current predictions (max flood / max ebb / slack) at 7 current
// stations next to our place pages, paired with the tide station on each page, for the next 30 days.
// Facts checked 2026-12-12: NOAA Ocean Service currents tutorial (flood, ebb, slack, reversing currents) and the
// CO-OPS glossary (slack water; its timing relative to the tide varies by location; tide vs tidal current).
import { midnight, addDays } from '../time.mjs';
import { miles } from '../geo.mjs';

const H = 36e5;
const DAYS = 30;
// [place page, NOAA current station id, NOAA bin used by the API's default depth, NOAA's name, lat, lon]
const PAIRS = [
  ['CA/san-francisco', 'SFB1201', 26, 'San Francisco Bay Entrance (Outside)', 37.8106, -122.502],
  ['NY/montauk', 'LIS1001', 13, 'The Race', 41.22818, -72.06252],
  ['NJ/atlantic-city', 'ACT4011', 1, 'Absecon Inlet', 39.3765, -74.4145],
  ['NY/jones-beach', 'ACT3546', 1, 'Jones Inlet', 40.5917, -73.5667],
  ['FL/fort-lauderdale', 'PEV0901', 9, 'Port Everglades Entrance', 26.09318, -80.10549],
  ['WA/port-townsend', 'PUG1616', 31, 'Admiralty Inlet (off Bush Point)', 48.0335, -122.6376],
  ['SC/charleston', 'ACT6651', 1, 'Charleston Harbor (off Fort Sumter)', 32.756, -79.8703],
];

const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
const fmt = (min) => {
  const a = Math.abs(Math.round(min)), h = Math.floor(a / 60), m = a % 60;
  const len = h ? `${h} h${m ? ` ${m} min` : ''}` : `${m} min`;
  return min < 0 ? `${len} before` : `${len} after`;
};

/**
 * Each slack is tagged by the current that follows it (slack before flood / before ebb) and paired with the
 * nearest low tide (before flood) or high tide (before ebb) within 7 hours. Gap in minutes, positive = slack later.
 */
export function slackGaps(cur, ext) {
  const out = { flood: [], ebb: [] };
  for (let i = 0; i < cur.length - 1; i++) {
    if (cur[i].type !== 'slack' || cur[i + 1].type === 'slack') continue;
    const next = cur[i + 1].type, want = next === 'flood' ? 'L' : 'H', t = cur[i].t;
    const e = ext.filter((x) => x.type === want && Math.abs(x.t - t) <= 7 * H).sort((a, b) => Math.abs(a.t - t) - Math.abs(b.t - t))[0];
    if (e) out[next].push({ slack: cur[i], tide: e, min: Math.round((t - e.t) / 6e4) });
  }
  return out;
}

// A station whose NOAA current list comes back short is left out of the table (with a warning) instead of
// failing the whole nightly build; 12-15 a deploy failed on a short list for Absecon Inlet.
let warned = false;
function rows(k) {
  const out = PAIRS.map(([key, id, bin, cname, lat, lon]) => {
    const d = k.get(key);
    const z = d.p.zone;
    const t0 = midnight(d.day, z), t1 = midnight(addDays(d.day, DAYS), z);
    const cur = k.current(id, z).filter((r) => r.t >= t0 && r.t < t1);
    const g = slackGaps(cur, d.ext);
    if (g.flood.length < DAYS * 0.8 || g.ebb.length < DAYS * 0.8) {
      if (!warned) console.warn(`slack-tide: too few paired slacks at ${id}; left out of this build`);
      return null;
    }
    const fl = g.flood.map((x) => x.min), eb = g.ebb.map((x) => x.min);
    const peak = cur.filter((r) => r.type !== 'slack').reduce((a, b) => (Math.abs(b.knots) > Math.abs(a.knots) ? b : a));
    const todaySlacks = cur.filter((r) => r.type === 'slack' && r.stamp.startsWith(d.day));
    return {
      d, id, bin, cname, apart: miles(d.p.station.lat, d.p.station.lon, lat, lon),
      afterHigh: median(eb), afterLow: median(fl), ebRange: [Math.min(...eb), Math.max(...eb)], flRange: [Math.min(...fl), Math.max(...fl)],
      peak, todaySlacks,
    };
  }).filter(Boolean);
  warned = true;
  if (out.length < 4) throw new Error(`slack-tide: only ${out.length} of ${PAIRS.length} current stations usable`);
  return out;
}

export default {
  slug: 'slack-tide',
  kind: 'tides',
  published: '2026-12-12',
  nav: 'Slack tide (slack water)',
  dek: 'What slack water is, and how long after high and low tide it really comes at 7 US inlets.',
  title: 'Slack Tide & Slack Water: When It Comes at 7 US Inlets',
  description: 'Slack water is when a tidal current stops before it turns. See how long after high and low tide slack comes at 7 US inlets, from NOAA current predictions.',
  h1: 'Slack tide: when slack water really comes',
  lede: 'Slack tide, or slack water, is the short pause when a tidal current stops and turns: from flooding in to ebbing out, or back. It is about the current, not the height of the water, and at many inlets it does not come at the moment of high or low tide. Below, for 7 US inlets and harbor entrances, is how long after high and low tide NOAA predicts slack water over the next 30 days, and today’s slack times.',
  places: (p) => PAIRS.some(([key]) => key === `${p.state}/${p.slug}`),
  currents: PAIRS.map(([, id]) => id),
  related: ['ebb-and-flood-tide', 'beach-vs-bay-tides'],
  live: (k) => {
    const rs = rows(k);
    const sf = rs[0];
    const hourPlus = rs.filter((r) => Math.abs(r.afterHigh) >= 60 || Math.abs(r.afterLow) >= 60).length;
    return `<h2>Slack water vs high and low tide, next ${DAYS} days</h2>
<p>At ${hourPlus} of ${rs.length} stations, slack comes an hour or more away from high or low tide (median). Today at ${k.esc(sf.cname)}, NOAA predicts slack at ${sf.todaySlacks.map((r) => k.clock(r.t, sf.d.p.zone)).join(', ') || 'no time today'}; high and low tide at the ${k.esc(sf.d.p.station.name)} tide station are at ${sf.d.ext.filter((e) => e.stamp.startsWith(sf.d.day)).map((e) => `${k.clock(e.t, sf.d.p.zone)} (${e.type === 'H' ? 'high' : 'low'})`).join(', ')}.</p>
<div style="overflow-x:auto"><table><thead><tr><th>Place (tide station)</th><th>NOAA current station</th><th class="num">Slack before ebb</th><th class="num">Slack before flood</th></tr></thead><tbody>${rs.map((r) => `<tr><td><a href="${k.href(r.d.p.path)}">${k.esc(k.name(r.d.p))}</a>${k.dupNames.has(r.d.p.name) ? '' : `, ${r.d.p.state}`}<br><span class="small muted">${k.esc(r.d.p.station.name)}</span></td><td><a href="https://tidesandcurrents.noaa.gov/noaacurrents/predictions.html?id=${r.id}_${r.bin}" rel="noopener">${k.esc(r.cname)}</a><br><span class="small muted">${r.apart.toFixed(1)} mi from the tide station · strongest: ${Math.abs(r.peak.knots).toFixed(1)} kn ${r.peak.type}</span></td><td class="num"><b>${k.esc(fmt(r.afterHigh))}</b> high<br><span class="small muted">${k.esc(fmt(r.ebRange[0]))} to ${k.esc(fmt(r.ebRange[1]))}</span></td><td class="num"><b>${k.esc(fmt(r.afterLow))}</b> low<br><span class="small muted">${k.esc(fmt(r.flRange[0]))} to ${k.esc(fmt(r.flRange[1]))}</span></td></tr>`).join('')}</tbody></table></div>
<p class="small muted">Each slack is matched with the nearest high tide (slack before ebb) or low tide (slack before flood) at the tide station on our place page, within 7 hours. Bold = median over the next ${DAYS} days; below it, the earliest and latest. Current stations sit some distance from the tide station, as shown, so part of each gap is distance; the point is that slack and high or low water are separate predictions. From NOAA current and tide predictions, local time; computed ${k.esc(k.longDate(k.day))}, rebuilt every night. Not for navigation.</p>`;
  },
  sections: (k) => {
    const rs = rows(k);
    const ch = rs.find((r) => r.id === 'ACT6651'), race = rs.find((r) => r.id === 'LIS1001');
    return [
      { h: 'What slack water is', html: `<p>NOAA’s glossary defines slack water as the state of a tidal current when its speed is near zero, especially the moment when a reversing current changes direction. In rivers, estuaries and inlets the current runs one way, then the other: NOAA calls these reversing (or rectilinear) currents. When the current runs toward land it floods; when it runs toward the sea it ebbs. Between the two there is a brief slack which, NOAA’s currents tutorial says, can last from seconds to several minutes before the current picks up the other way.</p>
<p>So “slack tide” is a slightly loose name: the tide is the rise and fall of the water, the tidal current is its sideways movement, and slack belongs to the current. At the inlets below, the water level is often already falling while the current is still running in. For the rising and falling side, see <a href="/guides/ebb-and-flood-tide/">ebb and flood tide</a>.</p>` },
      { h: 'Why slack is not the same as high or low tide', html: `<p>NOAA’s tutorial says slack generally comes near high or low tide, and its glossary adds that how slack lines up with the tide varies from place to place. The table shows how much.${ch ? ` At ${k.esc(ch.cname)}, slack before the ebb comes a median ${k.esc(fmt(ch.afterHigh))} high tide at the Customhouse Wharf.` : ''}${race ? ` At ${k.esc(race.cname)}, at the mouth of Long Island Sound, it comes ${k.esc(fmt(race.afterHigh))} high tide at Montauk.` : ''} Behind inlets the water level itself runs late too: see <a href="/guides/beach-vs-bay-tides/">beach vs bay tides</a>.</p>
<p>That is why anglers and divers who want slack at an inlet, a bridge or a jetty use a current prediction, not a tide table. NOAA publishes current predictions for thousands of stations; the current stations in the table link to theirs.</p>` },
      { h: 'Why slack matters', html: `<p>Slack is, by definition, when the current is weakest, so it is the window people look for when they dive, paddle or cross a narrow inlet. Fishing is the other way round for our rating: <a href="/how-we-rate-fishing-times/">how we rate fishing times</a> gives a dot for a strongly moving tide, not for slack.</p>
<p>The strongest currents in the table, in knots, are a reminder of why timing matters at an inlet: a small boat or a swimmer can’t fight several knots. These are predictions; wind, river flow and waves change real currents. Not for navigation.</p>` },
    ];
  },
  faq: (k) => {
    const rs = rows(k);
    return [
      ['What is slack tide?', 'Slack tide, or slack water, is the short time when a tidal current is near zero speed as it changes direction between flooding (in) and ebbing (out). NOAA says it can last from seconds to several minutes.'],
      ['Is slack tide the same as high or low tide?', `Not exactly. High and low tide are about the height of the water; slack is about the current. NOAA says slack generally comes near high or low tide, but the timing varies by place: at the ${rs.length} US current stations on this page the median gap is up to ${fmt(Math.max(...rs.flatMap((r) => [r.afterHigh, r.afterLow])))} high or low tide.`],
      ['How long does slack water last?', 'NOAA’s currents tutorial says the slack period can range from seconds to several minutes, after which the current turns and speeds up in the other direction.'],
      ['How do I find slack water times?', 'Use a NOAA current prediction for the station nearest your inlet, harbor entrance or bridge, not a tide table. The current stations in the table on this page link to NOAA’s predictions.'],
      ['What is the difference between slack before flood and slack before ebb?', 'Slack before flood is the pause before the current starts running in, usually some time after low tide. Slack before ebb is the pause before it starts running out, usually some time after high tide.'],
    ];
  },
  sources: [
    ['NOAA Ocean Service: currents tutorial, tidal currents', 'https://oceanservice.noaa.gov/education/tutorial_currents/02tidal1.html'],
    ['NOAA CO-OPS glossary: slack water, flood current, ebb current, tidal current', 'https://tidesandcurrents.noaa.gov/glossary.html'],
    ['NOAA current predictions', 'https://tidesandcurrents.noaa.gov/noaacurrents/'],
    ['NOAA tide predictions (CO-OPS)', 'https://tidesandcurrents.noaa.gov/'],
  ],
};
