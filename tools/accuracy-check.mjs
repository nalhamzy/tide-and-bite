// Accuracy check: for N random places, compare the next high and next low tide that the BUILT page
// shows (dist/, the data its script uses) with a fresh NOAA answer asked in UTC (time_zone=gmt).
// The page data came from NOAA in local time plus our own time-zone conversion, so this checks the
// whole path. Must match to the minute.
//   node src/build.mjs && node tools/accuracy-check.mjs [count=10]
import { readFileSync } from 'node:fs';
import { loadPlaces } from '../src/geo.mjs';
import { localStamp } from '../src/time.mjs';

const count = Number(process.argv[2] || 10);
const dist = new URL('../dist/', import.meta.url);
const places = loadPlaces().sort(() => Math.random() - 0.5).slice(0, count);
const now = Date.now();
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replaceAll('-', '');

let bad = 0;
for (const p of places) {
  const html = readFileSync(new URL(`.${p.path}index.html`, dist), 'utf8');
  const data = JSON.parse(html.match(/<script type="application\/json" id="page-data">([\s\S]*?)<\/script>/)[1]);
  const ourNext = (type) => data.ext.find((e) => e[0] > now && e[1] === type);

  const url = `https://api.tidesandcurrents.noaa.gov/api/prod/datagetter?product=predictions&station=${p.station.id}&begin_date=${ymd(now - 864e5)}&range=96&datum=MLLW&units=english&time_zone=gmt&interval=hilo&format=json&application=tide_and_bite_check`;
  const j = await (await fetch(url)).json();
  if (!j.predictions) { console.log(`${p.name}: NOAA error ${JSON.stringify(j.error)}`); bad++; continue; }
  const noaa = j.predictions.map((e) => ({ t: Date.parse(`${e.t.replace(' ', 'T')}:00Z`), type: e.type, v: Number(e.v) }));
  const noaaNext = (type) => noaa.find((e) => e.t > now && e.type === type);

  const cells = [];
  for (const type of ['H', 'L']) {
    const a = ourNext(type), b = noaaNext(type);
    const ok = a && b && a[0] === b.t && Math.abs(a[2] - b.v) <= 0.051;
    if (!ok) bad++;
    cells.push(`${type === 'H' ? 'high' : 'low'} ours ${a ? `${localStamp(a[0], p.zone)} ${a[2]} ft` : '–'} / NOAA ${b ? `${localStamp(b.t, p.zone)} ${b.v.toFixed(1)} ft` : '–'} ${ok ? 'OK' : 'MISMATCH'}`);
  }
  console.log(`${p.name}, ${p.state} (${p.station.id}): ${cells.join(' · ')}`);
  await new Promise((r) => setTimeout(r, 400));
}
console.log(bad ? `${bad} mismatches` : `${places.length} of ${places.length} places match NOAA to the minute`);
process.exit(bad ? 1 : 0);
