// Fishing windows: solunar periods plus tide movement plus dawn and dusk.
// Everything here is explained in plain words on /how-we-rate-fishing-times/. Keep the two in step.
import { sunTimes, moonTimes, moonTransits, moonIllumination, phaseName, daysToNewOrFull } from './astro.mjs';
import { movingWindows } from './tides.mjs';
import { midnight, addDays, localToUtc } from './time.mjs';

const H = 36e5;
export const RULES = {
  majorHalf: 1 * H, // moon overhead or underfoot, +-1 hour
  minorHalf: 0.5 * H, // moonrise or moonset, +-30 minutes
  lightHalf: 1 * H, // sunrise and sunset, +-1 hour
  moonDays: 2, // within 2 days of a new or full moon
};

const overlaps = (a, b) => a.start < b.end && b.start < a.end;

/** One local day of fishing windows for a place. `ext` = parsed high/low list covering the day. */
export function fishingDay({ date, zone, lat, lon, ext }) {
  const start = midnight(date, zone), end = midnight(addDays(date, 1), zone);
  const noon = localToUtc(`${date} 12:00`, zone);
  const sun = sunTimes(noon, lat, lon);
  const moon = moonTimes(start, lat, lon);
  const ill = moonIllumination(noon);
  const moving = movingWindows(ext).filter((w) => w.end > start - 3 * H && w.start < end + 3 * H);
  const light = [[sun.sunrise, 'sunrise'], [sun.sunset, 'sunset']].filter(([t]) => t !== null).map(([t, name]) => ({ name, start: t - RULES.lightHalf, end: t + RULES.lightHalf }));

  const windows = [];
  for (const tr of moonTransits(start, end, lon)) {
    windows.push({ kind: 'major', why: tr.kind === 'overhead' ? 'Moon overhead' : 'Moon underfoot', center: tr.t, start: tr.t - RULES.majorHalf, end: tr.t + RULES.majorHalf });
  }
  for (const [t, why] of [[moon.rise, 'Moonrise'], [moon.set, 'Moonset']]) {
    if (t !== null && t >= start && t < end) windows.push({ kind: 'minor', why, center: t, start: t - RULES.minorHalf, end: t + RULES.minorHalf });
  }
  // A window counts as "on a moving tide" or "at sunrise/sunset" when its center falls inside.
  // (Plain overlap of a 2-hour window with a 2-hour band was true two days in three: too loose to mean anything.)
  for (const w of windows) {
    const at = { start: w.center, end: w.center + 1 };
    w.tide = moving.find((m) => overlaps(at, m))?.kind ?? null;
    w.light = light.find((l) => overlaps(at, l))?.name ?? null;
    w.score = (w.kind === 'major' ? 2 : 1) + (w.tide ? 1 : 0) + (w.light ? 1 : 0);
  }
  windows.sort((a, b) => a.start - b.start);

  const nearNewOrFull = daysToNewOrFull(noon) <= RULES.moonDays;
  const majorOnMovingTide = windows.some((w) => w.kind === 'major' && w.tide);
  const atDawnOrDusk = windows.some((w) => w.light);
  const rating = 1 + (majorOnMovingTide ? 1 : 0) + (atDawnOrDusk ? 1 : 0) + (nearNewOrFull ? 1 : 0);
  const best = windows.length ? windows.reduce((a, b) => (b.score > a.score ? b : a)) : null;

  return {
    date, start, end, sun, windows, best, rating,
    reasons: { majorOnMovingTide, atDawnOrDusk, nearNewOrFull },
    moon: { rise: moon.rise, set: moon.set, fraction: ill.fraction, phase: ill.phase, name: phaseName(ill.phase) },
  };
}

export const RATING_WORD = ['', 'Fair', 'Good', 'Better', 'Best'];
