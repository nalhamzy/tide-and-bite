// Review helper: for each place, list the nearest NOAA stations so a person can pick the right one.
//   node tools/station-candidates.mjs            -> only places whose station name looks inland
//   node tools/station-candidates.mjs all        -> every place
//   node tools/station-candidates.mjs "Myrtle Beach"
// Pin a choice by putting the station id in the 4th field of data/places-src.txt.
import { readFileSync } from 'node:fs';
import { miles } from '../src/geo.mjs';

const INLAND = /river|creek|bridge|icww|bayou|slough|landing|dock|thorofare|causeway|canal|lake|ditch|reach|marsh|meadow|airport|hwy|highway|lagoon|sound|bay\b|harbor|cove/i;
const OCEAN = /ocean|pier|beach|inlet|entrance|light\b|coast guard|uscg|outer|point|jetty|pass\b/i;
const stations = JSON.parse(readFileSync(new URL('../data/stations.json', import.meta.url), 'utf8')).stations;
const places = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url), 'utf8')).places;
const arg = process.argv[2];
for (const p of places) {
  if (arg && arg !== 'all' && p.name !== arg) continue;
  if (!arg && !INLAND.test(p.station.name)) continue;
  const near = stations.map((s) => ({ s, d: miles(p.lat, p.lon, s.lat, s.lon) })).sort((a, b) => a.d - b.d).slice(0, 10);
  console.log(`\n${p.name}, ${p.state}  [now ${p.station.id} ${p.station.name}]`);
  for (const { s, d } of near) console.log(`  ${s.id.padEnd(8)} ${s.type} ${d.toFixed(1).padStart(5)} mi  ${OCEAN.test(s.name) ? '*' : ' '} ${s.name}`);
}
