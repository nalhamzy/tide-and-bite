// Sun and moon: sunrise, sunset, moonrise, moonset, moon phase, moon overhead/underfoot.
// The formulas are ported from SunCalc by Vladimir Agafonkin (BSD-2-Clause,
// https://github.com/mourner/suncalc), which follows "Astronomy Answers" (aa.quae.nl).
// Accuracy: about a minute for the sun, a few minutes for the moon. Times are UTC milliseconds.

const { PI, sin, cos, tan, asin, acos, atan2: atan } = Math;
const rad = PI / 180;
const dayMs = 864e5, J1970 = 2440588, J2000 = 2451545;
const toJulian = (ms) => ms / dayMs - 0.5 + J1970;
const fromJulian = (j) => (j + 0.5 - J1970) * dayMs;
const toDays = (ms) => toJulian(ms) - J2000;
// Delta T: the orbit formulas run on Terrestrial Time, clocks on UT. About 69 s in the 2020s.
const DT = 69e3;

const e = rad * 23.4397; // obliquity of the Earth
const rightAscension = (l, b) => atan(sin(l) * cos(e) - tan(b) * sin(e), cos(l));
const declination = (l, b) => asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l));
const altitude = (H, phi, dec) => asin(sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(H));
const siderealTime = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;

const solarMeanAnomaly = (d) => rad * (357.5291 + 0.98560028 * d);
function eclipticLongitude(M) {
  const C = rad * (1.9148 * sin(M) + 0.02 * sin(2 * M) + 0.0003 * sin(3 * M));
  return M + C + rad * 102.9372 + PI;
}
function sunCoords(d) {
  const L = eclipticLongitude(solarMeanAnomaly(d));
  return { dec: declination(L, 0), ra: rightAscension(L, 0) };
}

// ---- sun times
const J0 = 0.0009;
const julianCycle = (d, lw) => Math.round(d - J0 - lw / (2 * PI));
const approxTransit = (Ht, lw, n) => J0 + (Ht + lw) / (2 * PI) + n;
const solarTransitJ = (ds, M, L) => J2000 + ds + 0.0053 * sin(M) - 0.0069 * sin(2 * L);
const hourAngle = (h, phi, d) => acos((sin(h) - sin(phi) * sin(d)) / (cos(phi) * cos(d)));

/**
 * Sun events for the solar day nearest `ms` (pass local noon).
 * Returns { sunrise, sunset, dawn, dusk, noon }; a value is null when the sun never crosses that angle.
 */
export function sunTimes(ms, lat, lon) {
  const lw = rad * -lon, phi = rad * lat;
  const d = toDays(ms);
  const n = julianCycle(d, lw);
  const ds = approxTransit(0, lw, n);
  const M = solarMeanAnomaly(ds), L = eclipticLongitude(M), dec = declination(L, 0);
  const Jnoon = solarTransitJ(ds, M, L);
  const pair = (deg) => {
    const w = hourAngle(deg * rad, phi, dec);
    if (Number.isNaN(w)) return [null, null];
    const Jset = solarTransitJ(approxTransit(w, lw, n), M, L);
    return [fromJulian(Jnoon - (Jset - Jnoon)) - DT, fromJulian(Jset) - DT];
  };
  const [sunrise, sunset] = pair(-0.833);
  const [dawn, dusk] = pair(-6); // civil twilight
  return { sunrise, sunset, dawn, dusk, noon: fromJulian(Jnoon) - DT };
}

// ---- moon
// SunCalc keeps only the largest term of the moon's longitude, which left our moon times 3-8 minutes
// late against timeanddate.com. This is the Astronomical Almanac's low-precision series
// (about 0.3 degrees in longitude), with the moon's parallax.
const S = (deg) => sin(rad * deg), C = (deg) => cos(rad * deg);
function moonCoords(d) {
  const T = d / 36525;
  const l = 218.32 + 481267.881 * T
    + 6.29 * S(134.9 + 477198.85 * T) - 1.27 * S(259.2 - 413335.38 * T) + 0.66 * S(235.7 + 890534.23 * T)
    + 0.21 * S(269.9 + 954397.70 * T) - 0.19 * S(357.5 + 35999.05 * T) - 0.11 * S(186.6 + 966404.05 * T);
  const b = 5.13 * S(93.3 + 483202.03 * T) + 0.28 * S(228.2 + 960400.87 * T)
    - 0.28 * S(318.3 + 6003.18 * T) - 0.17 * S(217.6 - 407332.20 * T);
  const par = 0.9508 + 0.0518 * C(134.9 + 477198.85 * T) + 0.0095 * C(259.2 - 413335.38 * T)
    + 0.0078 * C(235.7 + 890534.23 * T) + 0.0028 * C(269.9 + 954397.70 * T);
  return { ra: rightAscension(rad * l, rad * b), dec: declination(rad * l, rad * b), dist: 6378.14 / sin(rad * par), par: rad * par };
}

/** Geocentric altitude of the moon's center, no refraction (radians), and its horizontal parallax. */
export function moonAltitude(ms, lat, lon) {
  const lw = rad * -lon, phi = rad * lat, d = toDays(ms);
  const c = moonCoords(toDays(ms + DT));
  const H = siderealTime(d, lw) - c.ra;
  return { h: altitude(H, phi, c.dec), par: c.par };
}

/** Moon hour angle in radians, normalised to (-PI, PI]. 0 = overhead (upper transit), +-PI = underfoot. */
export function moonHourAngle(ms, lon) {
  const d = toDays(ms);
  let H = (siderealTime(d, rad * -lon) - moonCoords(toDays(ms + DT)).ra) % (2 * PI);
  if (H > PI) H -= 2 * PI;
  if (H <= -PI) H += 2 * PI;
  return H;
}

/** { fraction lit 0..1, phase 0..1 (0 new, 0.25 first quarter, 0.5 full, 0.75 last quarter) } */
export function moonIllumination(ms) {
  const d = toDays(ms + DT), s = sunCoords(d), m = moonCoords(d), sdist = 149598000;
  const phi = acos(sin(s.dec) * sin(m.dec) + cos(s.dec) * cos(m.dec) * cos(s.ra - m.ra));
  const inc = atan(sdist * sin(phi), m.dist - sdist * cos(phi));
  const angle = atan(cos(s.dec) * sin(s.ra - m.ra), sin(s.dec) * cos(m.dec) - cos(s.dec) * sin(m.dec) * cos(s.ra - m.ra));
  return { fraction: (1 + cos(inc)) / 2, phase: 0.5 + (0.5 * inc * (angle < 0 ? -1 : 1)) / PI };
}

export function phaseName(phase) {
  const names = ['New moon', 'Waxing crescent', 'First quarter', 'Waxing gibbous', 'Full moon', 'Waning gibbous', 'Last quarter', 'Waning crescent'];
  return names[Math.floor(((phase + 1 / 16) % 1) * 8)];
}

/** Days from `ms` to the nearest new or full moon (0 = that day). */
export function daysToNewOrFull(ms) {
  const { phase } = moonIllumination(ms);
  const toNew = Math.min(phase, 1 - phase), toFull = Math.abs(phase - 0.5);
  return Math.min(toNew, toFull) * 29.53;
}

/**
 * Moonrise and moonset between `start` and `start + 24 h` (pass local midnight).
 * Same hourly quadratic search as SunCalc.getMoonTimes. Missing events are null.
 */
export function moonTimes(start, lat, lon) {
  // Standard moonrise/moonset: the upper limb on the horizon, with refraction and parallax,
  // i.e. geocentric altitude of the center = 0.7275 x parallax - 0.5667 degrees (Meeus, ch. 15).
  const alt = (h) => { const m = moonAltitude(start + h * 36e5, lat, lon); return m.h - (0.7275 * m.par - 0.5667 * rad); };
  let h0 = alt(0), rise = null, set = null;
  for (let i = 1; i <= 24; i += 2) {
    const h1 = alt(i), h2 = alt(i + 1);
    const a = (h0 + h2) / 2 - h1, b = (h2 - h0) / 2;
    const xe = -b / (2 * a), ye = (a * xe + b) * xe + h1;
    const disc = b * b - 4 * a * h1;
    let roots = 0, x1 = 0, x2 = 0;
    if (disc >= 0) {
      const dx = Math.sqrt(disc) / (Math.abs(a) * 2);
      x1 = xe - dx; x2 = xe + dx;
      if (Math.abs(x1) <= 1) roots++;
      if (Math.abs(x2) <= 1) roots++;
      if (x1 < -1) x1 = x2;
    }
    if (roots === 1) {
      if (h0 < 0) rise = i + x1; else set = i + x1;
    } else if (roots === 2) {
      rise = i + (ye < 0 ? x2 : x1);
      set = i + (ye < 0 ? x1 : x2);
    }
    if (rise !== null && set !== null) break;
    h0 = h2;
  }
  return { rise: rise === null ? null : start + rise * 36e5, set: set === null ? null : start + set * 36e5 };
}

/**
 * Moon overhead (upper transit) and underfoot (lower transit) times between start and end.
 * Scans the hour angle every 10 minutes and refines each crossing by bisection to under a second.
 */
export function moonTransits(start, end, lon) {
  const step = 6e5, out = [];
  // Upper transit: hour angle crosses 0 going up. Lower: crosses +-PI (wraps from +PI to -PI).
  let t0 = start, H0 = moonHourAngle(t0, lon);
  for (let t1 = start + step; t1 <= end + step; t1 += step) {
    const H1 = moonHourAngle(t1, lon);
    let kind = null;
    if (H0 < 0 && H1 >= 0 && H1 - H0 < PI) kind = 'overhead';
    else if (H0 > 0 && H1 < 0 && H0 - H1 > PI) kind = 'underfoot';
    if (kind) {
      let a = t0, b = t1;
      // g < 0 before the crossing, > 0 after. For the lower transit, measure from PI (H wraps there).
      const g = kind === 'overhead'
        ? (t) => moonHourAngle(t, lon)
        : (t) => { const H = moonHourAngle(t, lon); return H > 0 ? H - PI : H + PI; };
      for (let k = 0; k < 30; k++) {
        const m = (a + b) / 2;
        if (g(m) < 0) a = m; else b = m;
      }
      const t = Math.round((a + b) / 2);
      if (t >= start && t < end) out.push({ kind, t });
    }
    t0 = t1; H0 = H1;
  }
  return out;
}
