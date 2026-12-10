// Local-time helpers on top of Intl (Node ships full ICU). All instants are UTC milliseconds.
const fmtCache = new Map();
function parts(ms, zone) {
  let f = fmtCache.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
    fmtCache.set(zone, f);
  }
  const o = {};
  for (const p of f.formatToParts(ms)) o[p.type] = p.value;
  return { y: +o.year, mo: +o.month, d: +o.day, h: +o.hour, mi: +o.minute, s: +o.second };
}

/** Offset of `zone` from UTC at instant `ms`, in milliseconds. */
export function offsetMs(ms, zone) {
  const p = parts(ms, zone);
  return Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(ms / 1000) * 1000;
}

/** '2026-12-10 07:58' (wall clock in `zone`) -> UTC ms. */
export function localToUtc(str, zone) {
  const [, y, mo, d, h, mi] = str.match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/).map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let t = guess - offsetMs(guess, zone);
  t = guess - offsetMs(t, zone); // second pass settles DST edges
  return t;
}

const pad = (n) => String(n).padStart(2, '0');
/** Local calendar date 'YYYY-MM-DD' of instant `ms` in `zone`. */
export function localDate(ms, zone) {
  const p = parts(ms, zone);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
}
/** Local wall clock 'YYYY-MM-DD HH:MM'. */
export function localStamp(ms, zone) {
  const p = parts(ms, zone);
  return `${p.y}-${pad(p.mo)}-${pad(p.d)} ${pad(p.h)}:${pad(p.mi)}`;
}
export const midnight = (date, zone) => localToUtc(`${date} 00:00`, zone);
export function addDays(date, n) {
  const t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10) + n);
  return new Date(t).toISOString().slice(0, 10);
}

/** '7:58 am' from a NOAA wall-clock string or HH:MM. */
export function clockFromStamp(stamp) {
  const [h, m] = stamp.slice(-5).split(':').map(Number);
  return `${h % 12 || 12}:${pad(m)} ${h < 12 ? 'am' : 'pm'}`;
}
export const clock = (ms, zone) => clockFromStamp(localStamp(ms, zone));

const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DOW_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MON_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const dateParts = (date) => { const t = new Date(`${date}T12:00:00Z`); return { dow: t.getUTCDay(), m: t.getUTCMonth(), d: t.getUTCDate(), y: t.getUTCFullYear() }; };
/** 'Thu, Dec 10' */
export const shortDate = (date) => { const p = dateParts(date); return `${DOW[p.dow]}, ${MON[p.m]} ${p.d}`; };
/** 'Thursday, December 10, 2026' */
export const longDate = (date) => { const p = dateParts(date); return `${DOW_LONG[p.dow]}, ${MON_LONG[p.m]} ${p.d}, ${p.y}`; };
/** 'December 10' */
export const monthDay = (date) => { const p = dateParts(date); return `${MON_LONG[p.m]} ${p.d}`; };

/** Short zone label for the given instant, e.g. 'EST' / 'EDT' / 'HST'. */
export function zoneAbbr(ms, zone) {
  const s = new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'short' }).formatToParts(ms).find((p) => p.type === 'timeZoneName')?.value ?? '';
  return s.startsWith('GMT') ? ({ 'America/Puerto_Rico': 'AST', 'Pacific/Honolulu': 'HST', 'America/Anchorage': 'AKT', 'America/Adak': 'HAT' }[zone] ?? s) : s;
}
