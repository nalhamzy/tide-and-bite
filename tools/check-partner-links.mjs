// Check which partner town pages exist, so the site never links to a 404.
//   node tools/check-partner-links.mjs        -> data/partner-links.json
// One request at a time, one second apart (~10 minutes for 300 places). Run it when the place list changes.
// A Getmyboat town page can answer 200 with no boats in that town; we treat a page whose title has no
// "N boats" count as missing and fall back to the state page.
import { writeFileSync } from 'node:fs';
import { loadPlaces, STATES } from '../src/geo.mjs';
import { fbTown, fbState, gmbTown, gmbState } from '../src/partners.mjs';

const BOATS = /<title>[^<]*\d+\s+boats/i;
const UA ='Mozilla/5.0 (compatible; tide-and-bite link check)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function check(url, mustMatch) {
  await sleep(1000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, redirect: 'follow', signal: AbortSignal.timeout(20000) });
    if (res.status !== 200) return false;
    if (!mustMatch) return true;
    return mustMatch.test(await res.text());
  } catch { return false; }
}

const places = loadPlaces();
const out = { checked: new Date().toISOString().slice(0, 10), states: {}, towns: {} };
for (const st of [...new Set(places.map((p) => p.state))]) {
  out.states[st] = { fb: await check(fbState(st)), gmb: await check(gmbState(st), BOATS) };
  console.log(st, STATES[st], JSON.stringify(out.states[st]));
}
let n = 0;
for (const p of places) {
  out.towns[`${p.state}/${p.slug}`] = { fb: await check(fbTown(p), /charter/i), gmb: await check(gmbTown(p), BOATS) };
  if (++n % 25 === 0) console.log(`${n}/${places.length}`);
}
writeFileSync(new URL('../data/partner-links.json', import.meta.url), `${JSON.stringify(out, null, 0).replace(/},"/g, '},\n"')}\n`);
const t = Object.values(out.towns);
console.log(`FishingBooker towns ${t.filter((x) => x.fb).length}/${t.length}, Getmyboat towns ${t.filter((x) => x.gmb).length}/${t.length}`);
