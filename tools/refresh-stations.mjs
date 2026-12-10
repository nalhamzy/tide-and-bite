// Refresh the cached NOAA tide-prediction station list (data/stations.json).
// Run about once a week, not every night: the list rarely changes.
//   node tools/refresh-stations.mjs
import { writeFileSync, readFileSync, existsSync } from 'node:fs';

const URL_ = 'https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions';
const dest = new URL('../data/stations.json', import.meta.url);

const res = await fetch(URL_, { headers: { 'User-Agent': 'tide-and-bite site build' } });
if (!res.ok) { console.error(`NOAA station list: HTTP ${res.status}`); process.exit(1); }
const j = await res.json();
if (!Array.isArray(j.stations) || j.stations.length < 3000) { console.error(`NOAA station list looks wrong: ${j.stations?.length} stations`); process.exit(1); }

// Keep only what the site uses. One station per line keeps git diffs readable.
const slim = j.stations
  .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
  .map((s) => ({ id: s.id, name: s.name.trim(), state: s.state || '', lat: +s.lat.toFixed(4), lon: +s.lng.toFixed(4), type: s.type, ref: s.reference_id || '', tz: s.timezonecorr }))
  .sort((a, b) => a.id.localeCompare(b.id));

const before = existsSync(dest) ? JSON.parse(readFileSync(dest, 'utf8')).stations.length : 0;
const body = `{"fetched":"${new Date().toISOString().slice(0, 10)}","stations":[\n${slim.map((s) => JSON.stringify(s)).join(',\n')}\n]}\n`;
writeFileSync(dest, body);
console.log(`stations.json: ${slim.length} stations (was ${before})`);

// Warn if a station one of our pages uses has left NOAA's list (the nightly build would then fail).
const placesFile = new URL('../data/places.json', import.meta.url);
if (existsSync(placesFile)) {
  const ids = new Set(slim.map((s) => s.id));
  const gone = JSON.parse(readFileSync(placesFile, 'utf8')).places.filter((p) => !ids.has(p.station.id));
  if (gone.length) {
    console.log(`WARNING: ${gone.length} page stations are no longer listed by NOAA: ${gone.map((p) => `${p.name}, ${p.state} (${p.station.id})`).join('; ')}. Pin a new station in data/places-src.txt and run tools/resolve-places.mjs.`);
    process.exitCode = 2;
  } else console.log('all page stations still listed');
}
