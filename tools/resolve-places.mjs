// Turn data/places-src.txt into data/places.json (+ data/zips.json for the ZIP search).
//   node tools/resolve-places.mjs <folder with the 2024 Census Gazetteer .txt files>
// Gazetteer files (public domain): https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html
//   2024_Gaz_place_national.txt, 2024_Gaz_cousubs_national.txt, 2024_Gaz_zcta_national.txt
// For each place: coordinates -> nearest NOAA prediction station that really returns MLLW high/low data.
// Places that land on the same station are merged into one page (first listed wins).
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { miles, slugify, STATES, zoneFor } from '../src/geo.mjs';
import { hilo, curve, NoData } from '../src/noaa.mjs';

const gazDir = process.argv[2];
if (!gazDir) { console.error('usage: node tools/resolve-places.mjs <gazetteer folder>'); process.exit(1); }

const SUFFIX = /\s(city|town|village|borough|CDP|municipality|zona urbana|comunidad|city and borough|consolidated government \(balance\)|metro government \(balance\)|urban county)$/;
function gaz(file) {
  const rows = readFileSync(join(gazDir, file), 'utf8').split(/\r?\n/).slice(1).filter(Boolean).map((l) => l.split('\t').map((s) => s.trim()));
  const head = readFileSync(join(gazDir, file), 'utf8').split(/\r?\n/)[0].split('\t').map((s) => s.trim());
  const iName = head.indexOf('NAME'), iLat = head.indexOf('INTPTLAT'), iLon = head.indexOf('INTPTLONG'), iSt = head.indexOf('USPS');
  const map = new Map();
  for (const r of rows) {
    if (iName < 0) continue;
    const name = r[iName].replace(SUFFIX, '');
    const key = `${r[iSt]}|${name.toLowerCase()}`;
    if (!map.has(key)) map.set(key, [+r[iLat], +r[iLon]]);
  }
  return { map, rows, head };
}
const places = gaz('2024_Gaz_place_national.txt').map;
const cousubs = gaz('2024_Gaz_cousubs_national.txt').map;

const stations = JSON.parse(readFileSync(new URL('../data/stations.json', import.meta.url), 'utf8')).stations;

const src = readFileSync(new URL('../data/places-src.txt', import.meta.url), 'utf8').split(/\r?\n/)
  .map((l) => l.trim()).filter((l) => l && !l.startsWith('#'))
  .map((l) => { const [name, state, ll = '', station = '', aliases = '', note = ''] = l.split('|'); return { name, state, ll, station, aliases, note }; });

const missing = [];
for (const p of src) {
  if (!STATES[p.state]) throw new Error(`unknown state ${p.state} for ${p.name}`);
  if (p.ll) { [p.lat, p.lon] = p.ll.split(',').map(Number); continue; }
  const k = `${p.state}|${p.name.toLowerCase()}`;
  const hit = places.get(k) ?? cousubs.get(k);
  if (!hit) { missing.push(`${p.name}|${p.state}`); continue; }
  [p.lat, p.lon] = hit;
}
if (missing.length) { console.error(`No Gazetteer match, add lat,lon by hand:\n  ${missing.join('\n  ')}`); process.exit(1); }

// Probe a station once: does it return MLLW high/low data, and does it have a 30-minute curve?
const probed = new Map();
const today = new Date().toISOString().slice(0, 10);
function probe(id) {
  if (!probed.has(id)) {
    probed.set(id, (async () => {
      try { await hilo(id, today, 24); } catch (e) { if (e instanceof NoData) return null; throw e; }
      try { await curve(id, today, 2); return { curve: true }; } catch (e) { if (e instanceof NoData) return { curve: false }; throw e; }
    })());
  }
  return probed.get(id);
}

async function resolve(p) {
  const ranked = p.station
    ? [stations.find((s) => s.id === p.station)]
    : stations.map((s) => ({ s, d: miles(p.lat, p.lon, s.lat, s.lon) })).sort((a, b) => a.d - b.d).slice(0, 6).map((x) => x.s);
  for (const s of ranked) {
    if (!s) break;
    const ok = await probe(s.id);
    if (ok) return { ...s, curve: ok.curve, dist: miles(p.lat, p.lon, s.lat, s.lon) };
  }
  throw new Error(`no usable station for ${p.name}, ${p.state}`);
}

const resolved = await Promise.all(src.map(async (p) => ({ p, s: await resolve(p) })));

// Merge places that share a station.
const byStation = new Map();
const out = [];
for (const { p, s } of resolved) {
  const prev = byStation.get(s.id);
  if (prev) { prev.also.push(p.name); continue; }
  zoneFor(p.state, s.tz); // throws if we can't place it in a time zone
  const rec = {
    name: p.name, state: p.state, slug: slugify(p.name), lat: +p.lat.toFixed(4), lon: +p.lon.toFixed(4),
    aliases: p.aliases ? p.aliases.split(',').map((a) => a.trim()) : [], also: [], note: p.note || '',
    station: { id: s.id, name: s.name, lat: s.lat, lon: s.lon, type: s.type, ref: s.ref, tz: s.tz, curve: s.curve, miles: +s.dist.toFixed(1) },
  };
  byStation.set(s.id, rec);
  out.push(rec);
}
const dupSlug = out.map((p) => `${p.state}/${p.slug}`).filter((k, i, a) => a.indexOf(k) !== i);
if (dupSlug.length) throw new Error(`duplicate slugs: ${dupSlug.join(', ')}`);

writeFileSync(new URL('../data/places.json', import.meta.url), `{"resolved":"${today}","places":[\n${out.map((p) => JSON.stringify(p)).join(',\n')}\n]}\n`);

// ZIP codes within 40 miles of a page -> index of the nearest page. Loaded only when someone types a ZIP.
const z = gaz('2024_Gaz_zcta_national.txt');
const iZ = z.head.indexOf('GEOID'), iLa = z.head.indexOf('INTPTLAT'), iLo = z.head.indexOf('INTPTLONG');
const zips = {};
for (const r of z.rows) {
  const lat = +r[iLa], lon = +r[iLo];
  let best = -1, bd = 40;
  for (let i = 0; i < out.length; i++) {
    if (Math.abs(out[i].lat - lat) > 0.7) continue;
    const d = miles(lat, lon, out[i].lat, out[i].lon);
    if (d < bd) { bd = d; best = i; }
  }
  if (best >= 0) zips[r[iZ]] = best;
}
writeFileSync(new URL('../data/zips.json', import.meta.url), JSON.stringify(zips));

import { stats } from "../src/noaa.mjs";
console.log("noaa", JSON.stringify(stats));
console.log(`${src.length} places -> ${out.length} pages (${src.length - out.length} merged), ${out.filter((p) => p.station.curve).length} with a 30-min curve, ${Object.keys(zips).length} ZIP codes`);
for (const p of out) if (p.station.miles > 8) console.log(`  far: ${p.name}, ${p.state} -> ${p.station.name} (${p.station.miles} mi)`);
for (const p of out) if (p.also.length) console.log(`  merged into ${p.name}, ${p.state}: ${p.also.join(', ')}`);
