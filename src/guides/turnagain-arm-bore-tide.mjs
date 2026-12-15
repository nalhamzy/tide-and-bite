// Target: "bore tide" / "turnagain arm bore tide" / "bore tide schedule" / "alaska bore tide" (US bands not measured
// yet: no Keyword Planner on the 2026-12-15 run; measure next time Chrome is available).
// Results checked 2026-12-15 (web search): alaska.org (a summer-only "best bore tides" table, May to August),
// Visit Girdwood, Visit Anchorage, Atlas Obscura, news items, and generic tide pages for "Sunrise, Turnagain Arm".
// None lists the coming big bore days for the rest of the year, with the time at a viewing point and whether it
// falls in daylight. Ours: every Anchorage low tide of −2.0 ft or lower in the next 60 days (NOAA's brochure: the
// most dramatic bores come with lows between −2.0 and −5.5 ft), the bore's expected time at the Indian Creek
// pullout (NOAA: about 1 1/2 hours after the predicted Anchorage low), the size of the flood that follows, the
// moon, and sunrise/sunset at Indian, all rebuilt every night from NOAA's Anchorage predictions.
// Facts checked 2026-12-15: NOAA/NWS "Alaska Bore Tales" (revised April 2007, NOAA National Ocean Service Alaska
// Region): forms at the mouth within an hour after each predicted Anchorage low, 5 1/2 hours to the head of the arm,
// 1/2 to 6 ft, 10–15 mph, nearly every day, most dramatic with lows −2.0 to −5.5 ft, opposing winds (Portage toward
// Anchorage) enhance it, Indian Creek pullout about 1 1/2 h after the low, be there 1/2 h early, view between
// McHugh Creek and Indian Creek or at Hope; Knik Arm bores about 1 1/2 h after the low near Goose Bay with lows of
// −4.5 ft or less. alaska.org: never walk onto the mudflats; best odds in the five days around new and full moon;
// Beluga Point an hour earlier than Bird Point in its tables. Visit Girdwood: Bird Point about 2.5 h after low tide
// at Fire Island.
import { sunTimes, moonPhases } from '../astro.mjs';
import { localDate, localToUtc } from '../time.mjs';

const PLACE = 'AK/anchorage';
const DAYS = 60;
const BIG = -2.0; // ft, NOAA brochure: the most dramatic bores come with Anchorage lows between −2.0 and −5.5 ft
const LAG = 90 * 6e4; // NOAA brochure: the bore reaches the Indian Creek pullout about 1 1/2 hours after the Anchorage low
const INDIAN = { lat: 60.995, lon: -149.505 }; // Indian Creek pullout area, Seward Highway
const DAY = 864e5;

/** Every Anchorage low in the next DAYS days, with the flood that follows, the bore time at Indian and daylight. */
function lows(k) {
  const d = k.get(PLACE);
  const zone = d.p.zone;
  const t0 = d.today.start, t1 = t0 + DAYS * DAY;
  const phases = moonPhases(t0 - 4 * DAY, t1 + 4 * DAY).filter((p) => p.quarter % 2 === 0);
  const out = [];
  for (let i = 0; i < d.ext.length; i++) {
    const e = d.ext[i];
    if (e.type !== 'L' || e.t < t0 || e.t >= t1) continue;
    const hi = d.ext.slice(i + 1).find((x) => x.type === 'H');
    if (!hi) continue;
    const bore = e.t + LAG;
    const date = localDate(bore, zone);
    const sun = sunTimes(localToUtc(`${date} 12:00`, zone), INDIAN.lat, INDIAN.lon);
    const light = sun.sunrise !== null && sun.sunset !== null && bore >= sun.sunrise && bore <= sun.sunset;
    const near = phases.reduce((a, b) => (Math.abs(b.t - e.t) < Math.abs(a.t - e.t) ? b : a));
    out.push({ e, hi, range: hi.v - e.v, bore, date, light, sun, moon: near, moonDays: (e.t - near.t) / DAY });
  }
  return { d, zone, rows: out };
}

/** Today's and the shortest/longest day length at Indian in the window, in words. */
function daylight(k) {
  const d = k.get(PLACE), zone = d.p.zone;
  const len = (i) => { const date = new Date(Date.parse(`${d.day}T12:00:00Z`) + i * DAY).toISOString().slice(0, 10); const s = sunTimes(localToUtc(`${date} 12:00`, zone), INDIAN.lat, INDIAN.lon); return s.sunrise === null ? 0 : s.sunset - s.sunrise; };
  const hm = (ms) => { const m = Math.round(ms / 6e4); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
  const all = Array.from({ length: DAYS }, (_, i) => len(i));
  const today = all[0], min = Math.min(...all), max = Math.max(...all);
  return `Today the sun is up ${hm(today)} at Indian; over the next ${DAYS} days that runs from ${hm(min)} to ${hm(max)}, so ${min < 9 * 36e5 ? 'in this stretch many big lows come in the dark.' : 'check the Light column for each date.'}`;
}

const moonWord = (r) => {
  const n = Math.round(r.moonDays), name = r.moon.name.toLowerCase();
  return n === 0 ? name : `${Math.abs(n)} day${Math.abs(n) === 1 ? '' : 's'} ${n > 0 ? 'after' : 'before'} ${name}`;
};

export default {
  slug: 'turnagain-arm-bore-tide',
  kind: 'coast',
  published: '2026-12-15',
  nav: 'Turnagain Arm bore tide',
  dek: 'The next big bore tide days near Anchorage, the time at Indian Creek and whether it is light, from NOAA predictions.',
  title: 'Turnagain Arm Bore Tide Schedule: Next 60 Days',
  description: 'When to see the Turnagain Arm bore tide near Anchorage: every big minus tide in the next 60 days, the bore time at Indian Creek and daylight.',
  h1: 'Turnagain Arm bore tide schedule',
  lede: 'The Turnagain Arm bore tide is a wave that runs up the arm south of Anchorage, Alaska, at the start of the flood tide. NOAA says it forms at the mouth of the arm within an hour after each predicted low tide in Anchorage and reaches the Indian Creek pullout on the Seward Highway about an hour and a half after that low. The biggest bores come with the lowest lows. Below is every Anchorage low tide of −2.0 feet or lower in the next 60 days, with the time to be at Indian Creek and whether it is light, and the biggest bores that come in daylight, from NOAA predictions rebuilt every night.',
  places: (p) => `${p.state}/${p.slug}` === PLACE,
  related: ['highest-tides-in-the-us', 'spring-tide-vs-neap-tide'],
  live: (k) => {
    const { d, zone, rows } = lows(k);
    const big = rows.filter((r) => r.e.v <= BIG);
    const lit = big.filter((r) => r.light);
    const todays = rows.filter((r) => localDate(r.e.t, zone) === d.day);
    const best = [...lit].sort((a, b) => a.e.v - b.e.v)[0];
    const fmt = (t) => `${k.clock(t, zone)}`;
    const table = big.length ? `<table><thead><tr><th>Date</th><th>Anchorage low</th><th>Bore at Indian Creek</th><th class="num">Flood</th><th>Light?</th></tr></thead><tbody>${big.map((r) => `<tr><td>${k.esc(k.shortDate(r.date))}<br><span class="small muted">${k.esc(moonWord(r))}</span></td><td>${fmt(r.e.t)} <span class="muted small">${k.ft(r.e.v)}</span></td><td><b>~${fmt(r.bore)}</b></td><td class="num">${k.ft(r.range)}</td><td>${r.light ? 'Yes' : `<span class="muted">Dark</span>`}<br><span class="small muted">sun ${r.sun.sunrise !== null ? `${fmt(r.sun.sunrise)}–${fmt(r.sun.sunset)}` : 'does not rise'}</span></td></tr>`).join('')}</tbody></table>` : `<p>No Anchorage low tide in the next ${DAYS} days reaches ${k.ft(BIG)} or lower. Bores still run, but smaller; the five lowest lows are below.</p>`;
    const fallback = big.length ? '' : `<ul>${[...rows].sort((a, b) => a.e.v - b.e.v).slice(0, 5).map((r) => `<li>${k.esc(k.shortDate(r.date))}: low ${fmt(r.e.t)} (${k.ft(r.e.v)}), bore at Indian Creek ~${fmt(r.bore)}${r.light ? '' : ', in the dark'}</li>`).join('')}</ul>`;
    const day = [...rows].filter((r) => r.light).sort((a, b) => b.range - a.range).slice(0, 8).sort((a, b) => a.e.t - b.e.t);
    const dayTable = day.length ? `<table><thead><tr><th>Date</th><th>Anchorage low</th><th>Bore at Indian Creek</th><th class="num">Flood</th></tr></thead><tbody>${day.map((r) => `<tr><td>${k.esc(k.shortDate(r.date))}<br><span class="small muted">${k.esc(moonWord(r))}</span></td><td>${fmt(r.e.t)} <span class="muted small">${k.ft(r.e.v)}</span></td><td><b>~${fmt(r.bore)}</b></td><td class="num">${k.ft(r.range)}</td></tr>`).join('')}</tbody></table>` : '<p>No low tide in the next 60 days puts the bore at Indian Creek in daylight.</p>';
    return `<h2>Today’s bores</h2>
<p>${todays.length ? `Today, ${k.esc(k.longDate(d.day))}, Anchorage has ${todays.length === 1 ? 'one low tide' : `${todays.length} low tides`}: ${todays.map((r) => `${fmt(r.e.t)} (${k.ft(r.e.v)}), so a bore at Indian Creek around ${fmt(r.bore)}${r.light ? '' : ' (dark)'}`).join('; ')}. ${todays.some((r) => r.e.v <= BIG) ? 'That is a big minus tide: a good day to go.' : 'Neither is a big minus tide, so expect a small bore.'}` : 'No low tide falls today in Anchorage.'} Times are Alaska time. See the full day on the <a href="${k.href(d.p.path)}">Anchorage tide chart</a>.</p>
<h2>Big bore days, next ${DAYS} days</h2>
<p>${big.length} Anchorage low tides of ${k.ft(BIG)} or lower in the next ${DAYS} days; ${lit.length} of them put the bore at Indian Creek in daylight.${best ? ` The lowest daylight one: ${k.esc(k.longDate(best.date))}, low ${fmt(best.e.t)} at ${k.ft(best.e.v)}, bore at Indian Creek about ${fmt(best.bore)}.` : ''}</p>
${table}${fallback}
<h2>Biggest bores in daylight</h2>
<p>NOAA ties the bore’s size to the day’s tide range. These are the ${day.length} lows in the next ${DAYS} days with the biggest flood after them whose bore reaches Indian Creek between sunrise and sunset${lit.length ? '' : '. In this stretch the big minus tides all fall at night, so these daylight lows are higher, and the bores smaller, than the ones above'}.</p>
${dayTable}
<p class="small muted">Low tides: NOAA predictions for Anchorage (station ${k.esc(d.p.station.id)}), Alaska time. Bore time: the low plus 1 h 30 min, NOAA’s rule for the Indian Creek pullout; be there 30 minutes early. Flood: the rise from that low to the next high at Anchorage. Light: the bore time falls between sunrise and sunset at Indian (our calculation). Computed ${k.esc(k.longDate(k.day))}, rebuilt every night.</p>`;
  },
  sections: (k) => {
    const { rows } = lows(k);
    const big = rows.filter((r) => r.e.v <= BIG);
    const maxR = [...rows].sort((a, b) => b.range - a.range)[0];
    return [
      { h: 'What the bore tide is', html: `<p>A tidal bore is the front edge of the incoming tide, pushed up into a wave where the water rushes into a long, narrow, shallow inlet. NOAA’s Alaska bore guide says the only places in the US where bores occur regularly are Turnagain Arm and Knik Arm, the two arms of upper Cook Inlet at Anchorage. Cook Inlet has one of the biggest tide ranges in the country (see <a href="/guides/highest-tides-in-the-us/">the highest tides in the US</a>), and the arms are narrow and gently sloping, so the rising water forms a raised, abrupt front.</p><p>In Turnagain Arm the bore is usually ½ foot to 6 feet high and moves at 10 to 15 mph, according to NOAA. Tourism sites (alaska.org, Visit Girdwood) say it can reach 6 to 10 feet. It takes about 5½ hours to travel from the mouth of the arm to its head.</p>` },
      { h: 'How to pick a day', html: `<p>NOAA says a bore can be seen nearly every day somewhere in Turnagain Arm just after low tide, but its size depends on that day’s tide range. The most dramatic bores come with extreme minus tides, between −2.0 and −5.5 feet at Anchorage. So:</p><ol><li>Pick the days around a new or full moon, when the tides are biggest (<a href="/guides/spring-tide-vs-neap-tide/">spring tides</a>). alaska.org gives the five days around each new and full moon as the best odds.</li><li>Among those, choose a day when the Anchorage low tide is a big negative number. The table above does that for you: ${big.length} such lows in the next ${DAYS} days.</li><li>Check that the bore time falls in daylight. ${daylight(k)}</li><li>Arrive at least half an hour before the bore is due. NOAA notes the water looks calm just before it comes.</li></ol><p>NOAA adds that wind blowing from Portage toward Anchorage, against the bore, can make it bigger. The biggest flood after a low in the next ${DAYS} days: ${k.ft(maxR.range)}, after the ${k.esc(k.clock(maxR.e.t, k.get(PLACE).p.zone))} low on ${k.esc(k.shortDate(maxR.date))}.</p>` },
      { h: 'Where to watch, and when it gets there', html: `<p>NOAA suggests a vantage point between McHugh Creek and Indian Creek on the Seward Highway, or the Hope campground on the south side of the arm. Its timing rule is for the Indian Creek pullout: about 1½ hours after the predicted Anchorage low. Further up the arm the bore comes later; at 10 to 15 mph you can estimate it from the distance.</p><table><thead><tr><th>Spot</th><th>When, from the sources</th></tr></thead><tbody><tr><td>Mouth of the arm</td><td>The bore forms within 1 hour after the Anchorage low (NOAA)</td></tr><tr><td>Beluga Point</td><td>About 20 minutes’ drive south of Anchorage; alaska.org’s tables put it an hour ahead of Bird Point</td></tr><tr><td>Indian Creek pullout</td><td>About 1½ hours after the Anchorage low (NOAA)</td></tr><tr><td>Bird Point</td><td>About 2½ hours after low tide at Fire Island (Visit Girdwood); about 30 minutes’ drive south of Anchorage</td></tr><tr><td>Hope</td><td>On the far shore; NOAA says you can see the bore breaking near Hope from the Indian Creek side</td></tr></tbody></table><p>These are rules of thumb. The channels in the arm shift, and NOAA notes they change both the size of the bore and the best places to see it. If the water is already rising when you reach a spot, the bore has passed: drive on up the arm.</p>` },
      { h: 'Stay off the mudflats', html: `<p>The mud of Turnagain Arm is glacial silt. alaska.org warns never to walk out onto the mudflats: people have been stuck in the silt and drowned by the incoming tide. NOAA’s guide adds that the bore itself is powerful, and its best advice is not to be in the water or near the shore shortly after low tide, especially on a very low tide. Watch from the pullouts.</p>` },
      { h: 'The Knik Arm bore', html: `<p>Knik Arm, north of Anchorage, has a bore too, but smaller and less common. NOAA observers saw it just north of Goose Bay, at Knik and near Bay City on days with minus tides of −4.5 feet or lower, about 1½ hours after the predicted Anchorage low, and from Knik village about 3 hours after the low. NOAA says the 1964 earthquake deepened the channels in both arms, which made the bores smaller.</p>` },
    ];
  },
  faq: (k) => {
    const { zone, rows } = lows(k);
    const big = rows.filter((r) => r.e.v <= BIG);
    const next = big.find((r) => r.light) ?? big[0];
    const bestDay = [...rows].filter((r) => r.light).sort((a, b) => b.range - a.range)[0];
    return [
      ['When is the next big bore tide in Turnagain Arm?', next ? `The next Anchorage low of −2.0 ft or lower${next.light ? ' with the bore in daylight' : ''} is on ${k.longDate(next.date)}: low tide ${k.clock(next.e.t, zone)} (${k.ft(next.e.v)}), bore at the Indian Creek pullout about ${k.clock(next.bore, zone)}${next.light ? '' : ', in the dark'}.${!next.light && bestDay ? ` The biggest flood with the bore in daylight in the next 60 days is on ${k.longDate(bestDay.date)}, bore about ${k.clock(bestDay.bore, zone)}.` : ''} The tables on this page list every one.` : 'No Anchorage low of −2.0 ft or lower in the next 60 days. Bores still run every day, just smaller; the tables on this page list the best of them.'],
      ['How long after low tide does the bore tide come?', 'NOAA says the bore forms at the mouth of Turnagain Arm within an hour after the predicted Anchorage low tide and reaches the Indian Creek pullout about 1½ hours after it. It takes about 5½ hours to reach the head of the arm.'],
      ['How big is the Turnagain Arm bore tide?', 'NOAA gives ½ foot to 6 feet, moving at 10 to 15 mph. The biggest come with Anchorage low tides between −2.0 and −5.5 feet, around new and full moon.'],
      ['Where is the best place to see the bore tide?', 'NOAA suggests the Seward Highway between McHugh Creek and Indian Creek, or the Hope campground across the arm. Beluga Point and Bird Point are popular pullouts. Stay on the pullouts; never walk onto the mudflats.'],
      ['Is there a bore tide every day?', 'Yes. NOAA says a bore can be seen nearly every day somewhere in Turnagain Arm just after low tide, but on small tides it is a small ripple you have to look for.'],
    ];
  },
  sources: [
    ['NOAA National Ocean Service, Alaska Region: Alaska Bore Tales, a local guide to bore tide sightings (rev. 2007)', 'https://www.weather.gov/media/arh/brochures/ALASKA_BORE_TALES.pdf'],
    ['NOAA tide predictions: Anchorage, Knik Arm (9455920)', 'https://tidesandcurrents.noaa.gov/noaatidepredictions.html?id=9455920'],
    ['alaska.org: Alaska bore tide', 'https://www.alaska.org/advice/alaska-bore-tide'],
    ['Visit Girdwood: Turnagain bore tide', 'https://visitgirdwood.com/explore/turnagain-bore-tide'],
    ['Visit Anchorage: Alaska bore tide viewing', 'https://www.anchorage.net/blog/post/alaska-bore-tide-viewing/'],
  ],
};
