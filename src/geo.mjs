// Places, states, distances and time zones.
import { readFileSync } from 'node:fs';

export const STATES = {
  ME: 'Maine', NH: 'New Hampshire', MA: 'Massachusetts', RI: 'Rhode Island', CT: 'Connecticut', NY: 'New York',
  NJ: 'New Jersey', DE: 'Delaware', MD: 'Maryland', VA: 'Virginia', NC: 'North Carolina', SC: 'South Carolina',
  GA: 'Georgia', FL: 'Florida', AL: 'Alabama', MS: 'Mississippi', LA: 'Louisiana', TX: 'Texas', CA: 'California',
  OR: 'Oregon', WA: 'Washington', HI: 'Hawaii', AK: 'Alaska', PR: 'Puerto Rico', VI: 'US Virgin Islands',
};
// Coast order, used for hubs and region lists.
export const REGIONS = [
  { name: 'New England', states: ['ME', 'NH', 'MA', 'RI', 'CT'] },
  { name: 'Mid-Atlantic', states: ['NY', 'NJ', 'DE', 'MD', 'VA'] },
  { name: 'Carolinas and Georgia', states: ['NC', 'SC', 'GA'] },
  { name: 'Florida', states: ['FL'] },
  { name: 'Gulf Coast', states: ['AL', 'MS', 'LA', 'TX'] },
  { name: 'West Coast', states: ['CA', 'OR', 'WA'] },
  { name: 'Hawaii, Alaska and the islands', states: ['HI', 'AK', 'PR', 'VI'] },
];
export const stateSlug = (st) => STATES[st].toLowerCase().replace(/[^a-z]+/g, '-');
export const slugify = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/'/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/**
 * IANA zone from NOAA's own standard-time offset for the station, so our local times
 * agree with NOAA's lst_ldt output (this also handles split states such as the Florida Panhandle).
 */
export function zoneFor(state, tzStd) {
  if (state === 'PR' || state === 'VI') return 'America/Puerto_Rico';
  if (state === 'HI') return 'Pacific/Honolulu';
  if (state === 'AK') return tzStd === -10 ? 'America/Adak' : 'America/Anchorage';
  const z = { '-5': 'America/New_York', '-6': 'America/Chicago', '-8': 'America/Los_Angeles' }[String(tzStd)];
  if (!z) throw new Error(`no time zone for state ${state} offset ${tzStd}`);
  return z;
}

export function miles(aLat, aLon, bLat, bLon) {
  const r = Math.PI / 180, R = 3958.8;
  const dLat = (bLat - aLat) * r, dLon = (bLon - aLon) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function loadPlaces() {
  const j = JSON.parse(readFileSync(new URL('../data/places.json', import.meta.url), 'utf8'));
  return j.places.map((p) => ({
    ...p,
    stateName: STATES[p.state],
    stateSlug: stateSlug(p.state),
    path: `/tides/${stateSlug(p.state)}/${p.slug}/`,
    zone: zoneFor(p.state, p.station.tz),
    station: { ...p.station, name: tidyStationName(p.station.name) },
  }));
}

/** NOAA writes some station names in capitals ("MAYPORT (BAR PILOT DOCK)"): title-case those, leave the rest. */
export function tidyStationName(name) {
  if (/[a-z]/.test(name)) return name;
  return name.toLowerCase().replace(/(^|[\s(\-/.,])([a-z])/g, (m, a, b) => a + b.toUpperCase())
    .replace(/\b(\d+)(n|s|e|w|ne|nw|se|sw)\b/gi, (m, n, d) => n + d.toUpperCase());
}

/** The n nearest other places, with distance in miles. */
export function nearby(p, all, n = 5) {
  return all.filter((q) => q !== p)
    .map((q) => ({ q, mi: miles(p.lat, p.lon, q.lat, q.lon) }))
    .sort((a, b) => a.mi - b.mi).slice(0, n);
}
