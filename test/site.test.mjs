// Offline checks (no network): astronomy, NOAA parsing, limits, and full page renders from saved NOAA data.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sunTimes, moonIllumination, phaseName, moonPhases } from '../src/astro.mjs';
import { parseHilo, cosineCurve, movingWindows, lowWindows, meanGap } from '../src/tides.mjs';
import { localToUtc, clock } from '../src/time.mjs';
import { loadPlaces } from '../src/geo.mjs';
import { computePlace } from '../src/data.mjs';
import { placePage, placeTitle, displayName } from '../src/page-place.mjs';
import { fitDescription, TITLE_MAX, DESC_MAX } from '../src/html.mjs';
import { TIMEANDDATE, ours } from '../tools/check-astro.mjs';

const places = loadPlaces();
const byKey = new Map(places.map((p) => [`${p.state}/${p.slug}`, p]));
const fixture = (name) => JSON.parse(readFileSync(new URL(`./fixtures/${name}.json`, import.meta.url), 'utf8'));
const dupNames = new Set(places.map((p) => p.name).filter((n, i, a) => a.indexOf(n) !== i));

test('sun and moon match timeanddate.com (sun within 2 min, moon within 5)', () => {
  // Three of the published rows, one per kind of check: Myrtle Beach, Seattle (far north), Honolulu (no DST).
  for (const [key, date, ...ref] of [TIMEANDDATE[0], TIMEANDDATE[5], TIMEANDDATE[8]]) {
    const p = byKey.get(key);
    const got = ours(p, date);
    ref.forEach((r, i) => {
      const diff = Math.abs(got[i] - localToUtc(`${date} ${r}`, p.zone)) / 60000;
      assert.ok(diff <= (i < 2 ? 2 : 5), `${key} ${date} value ${i}: off by ${diff.toFixed(1)} min`);
    });
  }
});

test('moon phase: new moon on 2026-12-09, full moon on 2026-12-24 (UTC)', () => {
  assert.ok(moonIllumination(Date.UTC(2026, 11, 9, 12)).fraction < 0.03);
  assert.ok(moonIllumination(Date.UTC(2026, 11, 24, 2)).fraction > 0.97);
  assert.equal(phaseName(moonIllumination(Date.UTC(2026, 11, 17, 12)).phase), 'First quarter');
});

test('principal moon phases match the US Naval Observatory to within 2 minutes', () => {
  // USNO API (aa.usno.navy.mil/api/moon/phases), fetched 2026-12-12; times UTC.
  const usno = [['Last quarter', '2026-12-01T06:08Z'], ['New moon', '2026-12-09T00:52Z'], ['First quarter', '2026-12-17T05:42Z'],
    ['Full moon', '2026-12-24T01:28Z'], ['Last quarter', '2026-12-30T18:59Z'], ['New moon', '2027-01-07T20:24Z'],
    ['First quarter', '2027-01-15T20:34Z'], ['Full moon', '2027-01-22T12:17Z'], ['Last quarter', '2027-01-29T10:55Z'], ['New moon', '2027-02-06T15:56Z']];
  const got = moonPhases(Date.parse('2026-11-30T00:00Z'), Date.parse('2027-02-07T00:00Z'));
  assert.equal(got.length, usno.length);
  got.forEach((p, i) => {
    assert.equal(p.name, usno[i][0]);
    const diff = Math.abs(p.t - Date.parse(usno[i][1])) / 60000;
    assert.ok(diff <= 2, `${usno[i][0]} ${usno[i][1]}: off by ${diff.toFixed(1)} min`);
  });
});

test('sun times exist in Alaska in December, and are null where the sun never rises', () => {
  const anc = sunTimes(Date.UTC(2026, 11, 21, 21), 61.218, -149.9);
  assert.ok(anc.sunrise && anc.sunset && anc.sunset - anc.sunrise > 5 * 36e5);
  const utqiagvik = sunTimes(Date.UTC(2026, 11, 21, 22), 71.29, -156.79);
  assert.equal(utqiagvik.sunrise, null);
});

test('low-water windows: cut at the height limit, at opening and at closing', () => {
  const H = 36e5;
  const pts = [[0, 3], [1, 1], [2, -1], [3, 1], [4, 3], [5, 1], [6, 0]].map(([h, v]) => ({ t: h * H, v }));
  const all = lowWindows(pts, 1, 0, 6 * H);
  assert.deepEqual(all.map((w) => [w.start / H, w.end / H, w.low.v]), [[1, 3, -1], [5, 6, 0]]);
  const cut = lowWindows(pts, 0, 1.75 * H, 2.25 * H); // open only for half an hour round the low
  assert.deepEqual([cut[0].start / H, cut[0].end / H, cut[0].low.t / H], [1.75, 2.25, 2]);
  assert.deepEqual(lowWindows(pts, -2, 0, 6 * H), []);
  assert.equal(meanGap([{ o: 2, p: 1 }, { o: 1, p: 1 }]), 0.5);
});

test('NOAA high/low parsing', () => {
  const ext = parseHilo([
    { t: '2026-12-10 01:40', v: '0.283', type: 'L' },
    { t: '2026-12-10 07:58', v: '5.554', type: 'H' },
    { t: '2026-12-10 14:24', v: '-0.405', type: 'L' },
  ], 'America/New_York');
  assert.equal(ext.length, 3);
  assert.equal(new Date(ext[1].t).toISOString(), '2026-12-10T12:58:00.000Z'); // EST = UTC-5
  assert.equal(ext[2].v, -0.405);
  assert.equal(clock(ext[1].t, 'America/New_York'), '7:58 am');
  // Daylight time: 03:30 on the spring-forward morning is UTC-4.
  assert.equal(new Date(parseHilo([{ t: '2026-03-08 03:30', v: '1', type: 'H' }], 'America/New_York')[0].t).toISOString(), '2026-03-08T07:30:00.000Z');
  assert.throws(() => parseHilo([{ t: '2026-12-10 01:40', v: 'x', type: 'L' }], 'America/New_York'));
  assert.throws(() => parseHilo([{ t: '2026-12-10 07:58', v: '1', type: 'H' }, { t: '2026-12-10 01:40', v: '0', type: 'L' }], 'America/New_York'));
  assert.throws(() => parseHilo([], 'America/New_York'));
});

test('cosine curve passes through the turning points, moving windows sit between them', () => {
  const ext = parseHilo([{ t: '2026-12-10 01:40', v: '0', type: 'L' }, { t: '2026-12-10 07:58', v: '6', type: 'H' }, { t: '2026-12-10 14:24', v: '0', type: 'L' }], 'America/New_York');
  const pts = cosineCurve(ext, ext[0].t + 1, ext[2].t - 1, 60e3);
  const top = pts.reduce((a, b) => (b.v > a.v ? b : a));
  assert.ok(Math.abs(top.t - ext[1].t) <= 60e3 && Math.abs(top.v - 6) < 0.01);
  const w = movingWindows(ext);
  assert.equal(w[0].kind, 'rising');
  assert.ok(w[0].start > ext[0].t && w[0].end < ext[1].t);
});

test('every title fits in 60 characters and every description in 155', () => {
  for (const p of places) {
    const name = displayName(p, dupNames);
    assert.ok(placeTitle(name).length <= TITLE_MAX, name);
  }
  const long = 'x '.repeat(120);
  assert.ok(fitDescription(long).length <= DESC_MAX);
  assert.equal(fitDescription('short'), 'short');
});

test('place list: about 300 pages, unique URLs and stations, a time zone for each', () => {
  assert.ok(places.length >= 250 && places.length <= 320, `${places.length} places`);
  assert.equal(new Set(places.map((p) => p.path)).size, places.length);
  assert.equal(new Set(places.map((p) => p.station.id)).size, places.length);
  for (const p of places) assert.ok(p.zone && Number.isFinite(p.lat) && p.station.miles < 25, p.name);
});

for (const name of ['SC-myrtle-beach', 'NC-kitty-hawk']) {
  test(`full page render from saved NOAA data: ${name}`, () => {
    const f = fixture(name);
    const p = byKey.get(`${f.place.state}/${f.place.slug}`);
    const d = computePlace(p, f.day, f.raw);
    const html = placePage({ d, all: places, dupNames, built: f.now });

    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    const desc = html.match(/<meta name="description" content="([^"]*)"/)[1];
    assert.ok(title.length <= 60 && title.includes(p.name), title);
    assert.ok(desc.replace(/&[a-z#0-9]+;/g, 'x').length <= 155, desc);
    assert.match(html, new RegExp(`<link rel="canonical" href="https://[^"]+${p.path}">`));
    assert.doesNotMatch(html.replace(/<script type="application\/json"[\s\S]*?<\/script>/g, ''), /undefined|NaN|\[object Object\]|Infinity/);

    // JSON-LD: WebPage + BreadcrumbList + FAQPage, and the FAQ is visible on the page.
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    const types = ld['@graph'].map((g) => g['@type']);
    assert.deepEqual(types, ['WebPage', 'BreadcrumbList', 'FAQPage']);
    const faq = ld['@graph'][2].mainEntity;
    assert.equal(faq.length, 4);
    for (const q of faq) assert.ok(html.includes(`<dt>${q.name.replace(/'/g, '&#39;')}</dt>`), q.name);

    // The page's tide times are NOAA's, to the minute.
    for (const e of d.today.ext) assert.ok(html.includes(clock(e.t, p.zone)), e.stamp);
    assert.equal(d.days.length, 7);
    assert.ok(d.today.rating >= 1 && d.today.rating <= 4);
    assert.equal(d.curveFrom, f.raw.curve ? 'noaa' : 'hilo');
  });
}

test('Myrtle Beach fixture: the known NOAA times for 2026-12-10', () => {
  const f = fixture('SC-myrtle-beach');
  const p = byKey.get('SC/myrtle-beach');
  const d = computePlace(p, f.day, f.raw);
  assert.deepEqual(d.today.ext.map((e) => `${e.type} ${e.stamp.slice(11)} ${e.v}`), ['L 01:40 0.283', 'H 07:58 5.554', 'L 14:24 0.405', 'H 20:07 4.313']);
});

test('beach-vs-bay guide pairs each ocean tide with the matching bay tide', async () => {
  const { pairDelays } = await import('../src/guides/beach-vs-bay-tides.mjs');
  const z = 'America/New_York';
  const ocean = parseHilo([{ t: '2026-12-10 01:40', v: '0', type: 'L' }, { t: '2026-12-10 07:58', v: '5', type: 'H' }, { t: '2026-12-10 14:24', v: '0', type: 'L' }, { t: '2026-12-10 20:30', v: '4.6', type: 'H' }], z);
  // The bay runs 3 h 10 min later at high water and 4 h later at low water; its first row is yesterday's last high.
  const bay = parseHilo([{ t: '2026-12-10 00:05', v: '1.2', type: 'H' }, { t: '2026-12-10 05:40', v: '0.1', type: 'L' }, { t: '2026-12-10 11:08', v: '1.5', type: 'H' }, { t: '2026-12-10 18:24', v: '0.1', type: 'L' }, { t: '2026-12-10 23:40', v: '1.4', type: 'H' }], z);
  const d = pairDelays(ocean, bay);
  assert.deepEqual(d.H.map((x) => x.min), [190, 190]);
  assert.deepEqual(d.L.map((x) => x.min), [240, 240]);
});

test('sitemap dates follow the content, not the build', async () => {
  const { EDITED, checkLastmods, newest } = await import('../src/lastmod.mjs');
  const { layout } = await import('../src/html.mjs');
  const { HOME_GUIDES } = await import('../src/page-hubs.mjs');
  const { loadGuides, guidesIndexPage } = await import('../src/page-guides.mjs');
  const guides = await loadGuides();
  for (const d of Object.values(EDITED)) assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
  for (const s of HOME_GUIDES) assert.ok(guides.some((g) => g.slug === s), s);
  const built = Date.parse('2030-01-01T08:00:00Z');
  assert.match(layout({ title: 't', description: 'd', path: '/about/', body: '', built }), new RegExp(`"dateModified":"${EDITED['/about/']}"`));
  assert.match(layout({ title: 't', description: 'd', path: '/tides/maine/', body: '', built }), /"dateModified":"2030-01-01T/);
  assert.match(guidesIndexPage({ guides, built }), new RegExp(`"dateModified":"${newest(guides)}T`));
  assert.throws(() => checkLastmods([{ loc: 'a', lastmod: '2026-12-18' }, { loc: 'b', lastmod: '2026-12-18' }], '2026-12-18'), /same lastmod/);
  assert.throws(() => checkLastmods([{ loc: 'a', lastmod: '2026-12-19' }], '2026-12-18'), /future/);
});

test('rule of twelfths: steps 1-2-3-3-2-1 and turning points of a 6-minute series', async () => {
  const { twelfths, turningPoints } = await import('../src/guides/rule-of-twelfths.mjs');
  const marks = [0, 1, 2, 3, 4, 5, 6].map((s) => Math.round(twelfths(s / 6) * 12 * 1e9) / 1e9);
  assert.deepEqual(marks, [0, 1, 3, 6, 9, 11, 12]);
  // A clean 12 h 25 min cosine tide, 2 days at 6-minute steps: highs and lows alternate, ~6 h 12 min apart.
  const P = (12 * 60 + 25) * 6e4, rows = [];
  for (let t = 0; t <= 2 * 864e5; t += 6 * 6e4) rows.push({ t, p: 3 + 2 * Math.cos((2 * Math.PI * t) / P), o: 0 });
  const ext = turningPoints(rows);
  assert.ok(ext.length >= 6);
  for (let i = 1; i < ext.length; i++) {
    assert.notEqual(ext[i].type, ext[i - 1].type);
    assert.ok(Math.abs(ext[i].t - ext[i - 1].t - P / 2) <= 6 * 6e4);
  }
});
