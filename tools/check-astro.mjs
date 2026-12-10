// Compare our sun and moon times with timeanddate.com's published tables (read 2026-12-10).
//   node tools/check-astro.mjs
// Our times are for each page's town center; timeanddate uses its own city point, so a minute or two
// of difference is expected. Fails if the sun is off by more than 2 minutes or the moon by more than 6.
import { loadPlaces } from '../src/geo.mjs';
import { sunTimes, moonTimes, moonTransits } from '../src/astro.mjs';
import { localToUtc, localStamp, addDays, midnight } from '../src/time.mjs';

// [place key, date, sunrise, sunset, moonrise, moonset, moon meridian passing], local times.
export const TIMEANDDATE = [
  ['SC/myrtle-beach', '2026-12-10', '07:09', '17:07', '08:41', '18:23', '13:31'],
  ['SC/myrtle-beach', '2026-12-12', '07:10', '17:07', '10:02', '20:18', '15:08'],
  ['CA/san-diego', '2026-12-10', '06:40', '16:42', '08:16', '18:05', '13:09'],
  ['CA/san-diego', '2026-12-12', '06:41', '16:43', '09:36', '20:00', '14:46'],
  ['WA/seattle', '2026-12-10', '07:46', '16:17', '09:39', '17:27', '13:31'],
  ['WA/seattle', '2026-12-12', '07:48', '16:17', '10:43', '19:39', '15:07'],
  ['FL/key-west', '2026-12-10', '07:00', '17:39', '08:27', '19:01', '13:43'],
  ['FL/key-west', '2026-12-12', '07:01', '17:40', '09:53', '20:50', '15:19'],
  ['HI/honolulu', '2026-12-10', '06:58', '17:50', '08:33', '19:25', '13:58'],
  ['HI/honolulu', '2026-12-12', '06:59', '17:50', '09:59', '21:11', '15:33'],
];

export function ours(p, date) {
  const start = midnight(date, p.zone);
  const sun = sunTimes(localToUtc(`${date} 12:00`, p.zone), p.lat, p.lon);
  const moon = moonTimes(start, p.lat, p.lon);
  const over = moonTransits(start, midnight(addDays(date, 1), p.zone), p.lon).find((t) => t.kind === 'overhead');
  return [sun.sunrise, sun.sunset, moon.rise, moon.set, over?.t ?? null];
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const places = new Map(loadPlaces().map((p) => [`${p.state}/${p.slug}`, p]));
  const labels = ['sunrise', 'sunset', 'moonrise', 'moonset', 'moon overhead'];
  let worst = [0, 0], bad = 0;
  for (const [key, date, ...ref] of TIMEANDDATE) {
    const p = places.get(key);
    const got = ours(p, date);
    const row = ref.map((r, i) => {
      const diff = got[i] === null ? NaN : Math.round((got[i] - localToUtc(`${date} ${r}`, p.zone)) / 60000);
      const limit = i < 2 ? 2 : 6;
      worst[i < 2 ? 0 : 1] = Math.max(worst[i < 2 ? 0 : 1], Math.abs(diff));
      if (!(Math.abs(diff) <= limit)) bad++;
      return `${labels[i]} ${got[i] === null ? '–' : localStamp(got[i], p.zone).slice(11)} vs ${r} (${diff >= 0 ? '+' : ''}${diff})`;
    });
    console.log(`${key} ${date}: ${row.join(' · ')}`);
  }
  console.log(`worst difference: sun ${worst[0]} min, moon ${worst[1]} min${bad ? ` · ${bad} over the limit` : ' · all within limits'}`);
  process.exit(bad ? 1 : 0);
}
