// node src/build.mjs  -> dist/   (nightly on Render)
// Fetches fresh NOAA predictions for every place. If NOAA fails, the build fails on purpose,
// and Render keeps serving the last good build.
import { mkdirSync, writeFileSync, cpSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { loadPlaces } from './geo.mjs';
import { fetchRaw, computePlace, pageDay, curveWarnings } from './data.mjs';
import { stats, hilo, curve, currents, observedVsPredicted, nwsAlerts, NoData } from './noaa.mjs';
import { addDays } from './time.mjs';
import { setAssetVersion, abs } from './html.mjs';
import { CSS } from './css.mjs';
import { placePage } from './page-place.mjs';
import { homePage, statePage, nearMePage, kingTidesPage, fishingTimesPage } from './page-hubs.mjs';
import { howTidesWorkPage, howWeRatePage, aboutPage, privacyPage, notFoundPage } from './page-static.mjs';
import { loadGuides, guidePage, guidesIndexPage, guidesFor } from './page-guides.mjs';
import { REGIONS, regionPage, regionsFor } from './page-region.mjs';
import { EDITED, checkLastmods, newest } from './lastmod.mjs';
import { INDEXNOW_KEY, CURVE_SOURCE } from './config.mjs';

const root = new URL('../', import.meta.url);
const out = new URL('dist/', root);
const t0 = Date.now();
const now = Number(process.env.BUILD_NOW) || Date.now();
const built = now;

const places = loadPlaces();
const nameCount = new Map();
for (const p of places) nameCount.set(p.name, (nameCount.get(p.name) ?? 0) + 1);
const dupNames = new Set([...nameCount].filter(([, n]) => n > 1).map(([k]) => k));

// ---- data
const datas = new Map();
const saveFixture = (process.env.SAVE_FIXTURE ?? '').split(','); // e.g. SC/myrtle-beach -> test/fixtures/<state>-<slug>.json
await Promise.all(places.map(async (p) => {
  const day = pageDay(now, p.zone);
  const raw = await fetchRaw(p, day);
  const key = `${p.state}/${p.slug}`;
  if (saveFixture.includes(key)) {
    writeFileSync(new URL(`test/fixtures/${p.state}-${p.slug}.json`, root), JSON.stringify({ place: { ...p }, day, now, raw }));
    console.log(`saved fixture for ${key}`);
  }
  datas.set(key, computePlace(p, day, raw));
}));
// Keep the source order (coast order) for every list.
const ordered = new Map(places.map((p) => [`${p.state}/${p.slug}`, datas.get(`${p.state}/${p.slug}`)]));
const tFetch = Date.now();

// Scaled-content guard: every place page must carry its own numbers.
const seen = new Map();
for (const [k, d] of ordered) {
  const sig = d.today.ext.map((e) => `${e.stamp}${e.v}`).join('|');
  if (seen.has(sig)) throw new Error(`${k} and ${seen.get(sig)} have identical tide data: merge them into one page`);
  seen.set(sig, k);
}

// ---- output
if (existsSync(out)) rmSync(out, { recursive: true });
mkdirSync(out, { recursive: true });
cpSync(new URL('assets/', root), new URL('assets/', out), { recursive: true });
cpSync(new URL('assets/favicon.svg', root), new URL('favicon.svg', out));
cpSync(new URL('assets/favicon.ico', root), new URL('favicon.ico', out)); // browsers and Google ask for this path whatever the page says
setAssetVersion(createHash('sha1').update(readFileSync(new URL('assets/site.js', root))).digest('hex').slice(0, 8));
if (Buffer.byteLength(CSS) > 15000) throw new Error(`inline CSS is ${Buffer.byteLength(CSS)} bytes; keep it under 15 KB`);

const today = new Date(now).toISOString().slice(0, 10);
const capped = (day) => (day > today ? today : day); // a place page may already show tomorrow
const urls = [];
const write = (path, html, { sitemap = true, priority = 0.5, freq = 'daily', lastmod = EDITED[path] ?? today } = {}) => {
  const file = path.endsWith('/') ? `${path}index.html` : path;
  const dest = new URL(`.${file}`, out);
  mkdirSync(new URL('./', dest), { recursive: true });
  writeFileSync(dest, html);
  if (sitemap) urls.push({ loc: abs(path), priority, freq, lastmod, file: dest });
};

const guides = await loadGuides();
// Extra NOAA stations a guide compares against (e.g. the back-bay gauge behind a beach): high/low
// predictions for 34 days from yesterday (US Eastern date). One request each.
const stationsRaw = new Map();
const extraDay = pageDay(now, 'America/New_York');
for (const id of new Set(guides.flatMap((g) => g.stations ?? []))) stationsRaw.set(id, await hilo(id, addDays(extraDay, -1), 34 * 24));
// Tidal current stations a guide lists (slack water etc.): max flood / max ebb / slack for 34 days from yesterday.
const currentsRaw = new Map();
for (const id of new Set(guides.flatMap((g) => g.currents ?? []))) currentsRaw.set(id, await currents(id, addDays(extraDay, -1), 34 * 24));
// Water-level gauges a guide lists (`levels`): observed vs predicted, 6-minute, for the 7 days before the build.
// A gauge that is down is left out (the guide says so) instead of failing the nightly build.
const levelsRaw = new Map();
const levelDay = new Date(now - 7 * 864e5).toISOString().slice(0, 10);
for (const id of new Set(guides.flatMap((g) => g.levels ?? []))) {
  try {
    levelsRaw.set(id, (await observedVsPredicted(id, levelDay, 8 * 24)).filter((r) => r.t <= now));
  } catch (e) {
    if (!(e instanceof NoData)) throw e;
    console.warn(`water level ${id}: ${e.message}`);
    levelsRaw.set(id, null);
  }
}
// 30-minute predictions for 32 days from yesterday, for guides that work out how long the water stays low (`curves`).
const curvesRaw = new Map();
for (const id of new Set(guides.flatMap((g) => g.curves ?? []))) {
  try { curvesRaw.set(id, await curve(id, addDays(extraDay, -1), 32 * 24)); } catch (e) {
    if (!(e instanceof NoData)) throw e;
    console.warn(`curve ${id}: ${e.message}`);
    curvesRaw.set(id, null); // the guide draws it from the highs and lows instead
  }
}
// National Weather Service alerts in force tonight at the points guides list (`alerts`: ['lat,lon']).
const alertsRaw = new Map();
for (const at of new Set(guides.flatMap((g) => g.alerts ?? []))) alertsRaw.set(at, await nwsAlerts(...at.split(',')));
const ctx = { datas: ordered, dupNames, built, guides, stationsRaw, currentsRaw, levelsRaw, curvesRaw, alertsRaw };
write('/', homePage(ctx), { priority: 1 });
for (const st of [...new Set(places.map((p) => p.state))]) {
  const any = places.find((p) => p.state === st);
  write(`/tides/${any.stateSlug}/`, statePage({ ...ctx, st }), { priority: 0.8 });
}
for (const d of ordered.values()) write(d.p.path, placePage({ d, all: places, dupNames, built, guides: guidesFor(d.p, guides), regions: regionsFor(d.p) }), { priority: 0.7, lastmod: capped(d.day) });
for (const region of REGIONS) {
  if (places.some((p) => p.state === region.state && p.slug === region.slug)) throw new Error(`region ${region.slug} clashes with a place page`);
  const r = regionPage({ region, ...ctx });
  write(r.path, r.html, { priority: 0.8 });
}
write('/guides/', guidesIndexPage(ctx), { priority: 0.7, lastmod: newest(guides) });
for (const g of guides) write(g.path, guidePage({ g, guides, ctx }), { priority: 0.7, freq: 'weekly', lastmod: g.updated });
write('/tides-near-me/', nearMePage(ctx), { priority: 0.8, freq: 'monthly' });
write('/king-tides/', kingTidesPage(ctx), { priority: 0.7 });
write('/fishing-times/', fishingTimesPage(ctx), { priority: 0.7 });
write('/how-tides-work/', howTidesWorkPage(ctx), { priority: 0.4, freq: 'monthly' });
write('/how-we-rate-fishing-times/', howWeRatePage(ctx), { priority: 0.4, freq: 'monthly' });
write('/about/', aboutPage({ ...ctx, count: places.length }), { priority: 0.3, freq: 'monthly' });
write('/privacy/', privacyPage(ctx), { priority: 0.1, freq: 'yearly' });
write('/404.html', notFoundPage(ctx), { sitemap: false });

// Search data for the browser: [name, state, path, lat, lon, also-covers, state name]
mkdirSync(new URL('data/', out), { recursive: true });
writeFileSync(new URL('data/places.json', out), JSON.stringify(places.map((p) => [p.name, p.state, p.path, p.lat, p.lon, [...p.aliases, ...p.also].join(', '), p.stateName])));
cpSync(new URL('data/zips.json', root), new URL('data/zips.json', out));

checkLastmods(urls, today);
writeFileSync(new URL('sitemap.xml', out), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${u.loc}</loc><lastmod>${u.lastmod}</lastmod><changefreq>${u.freq}</changefreq><priority>${u.priority}</priority></url>`).join('\n')}\n</urlset>\n`);
writeFileSync(new URL('robots.txt', out), `User-agent: *\nAllow: /\nSitemap: ${abs('/sitemap.xml')}\n`);
writeFileSync(new URL(`${INDEXNOW_KEY}.txt`, out), INDEXNOW_KEY);

// Refuse to deploy a page with template holes in it, or a description over the limit.
let bytes = 0;
for (const u of [...urls, { file: new URL('404.html', out) }]) {
  const html = readFileSync(u.file, 'utf8');
  bytes += html.length;
  const visible = html.replace(/<script type="application\/json"[\s\S]*?<\/script>/g, '');
  const bad = visible.match(/undefined|NaN|\[object Object\]|Infinity|\$\{/);
  if (bad) { console.error(`template hole "${bad[0]}" in ${u.loc ?? '/404.html'}`); process.exit(1); }
  const desc = html.match(/<meta name="description" content="([^"]*)"/)[1].replace(/&[a-z#0-9]+;/g, 'x');
  if (desc.length > 155) { console.error(`description over 155 chars in ${u.loc}`); process.exit(1); }
}

const secs = (ms) => (ms / 1000).toFixed(1);
writeFileSync(new URL('data/guides.json', out), JSON.stringify(guides.map((g) => ({ slug: g.slug, path: g.path, published: g.published, updated: g.updated }))));
console.log(`built ${urls.length} pages (+404, ${guides.length} guides) in ${secs(Date.now() - t0)}s (NOAA ${secs(tFetch - t0)}s) · ${places.length} places · curve ${CURVE_SOURCE}, ${[...ordered.values()].filter((d) => d.curveFrom === 'noaa').length} NOAA curves · NOAA ${JSON.stringify(stats)} · avg page ${Math.round(bytes / (urls.length + 1) / 1024)} KB`);
for (const w of curveWarnings) console.warn(`warning: ${w}`);
