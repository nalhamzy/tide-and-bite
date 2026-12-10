// Today's tide curve as inline SVG. Works without JavaScript; the page script only moves the
// "now" marker (already in the SVG, hidden) so nothing shifts.
import { clock } from './time.mjs';
import { esc } from './html.mjs';

export const W = 720, Hh = 250;
const X0 = 8, X1 = 712, TOP = 34, BOT = 200, WIN_Y = 214;

export function scaleFor(points) {
  let lo = Math.min(...points.map((p) => p.v)), hi = Math.max(...points.map((p) => p.v));
  const pad = Math.max(0.3, (hi - lo) * 0.08);
  lo -= pad; hi += pad;
  return { lo, hi, y: (v) => BOT - ((v - lo) / (hi - lo)) * (BOT - TOP) };
}

/** day = fishingDay() result; points = [{t,v}] covering the day; ext = turning points that day. */
export function tideChart({ day, points, ext, zone }) {
  const { start, end, sun, windows } = day;
  const x = (t) => X0 + ((t - start) / (end - start)) * (X1 - X0);
  const pts = points.filter((p) => p.t >= start && p.t <= end);
  const s = scaleFor(pts);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${s.y(p.v).toFixed(1)}`).join('');
  const area = `${path}L${x(pts.at(-1).t).toFixed(1)},${BOT}L${x(pts[0].t).toFixed(1)},${BOT}Z`;

  const night = [];
  if (sun.sunrise !== null && sun.sunrise > start) night.push([start, sun.sunrise]);
  if (sun.sunset !== null && sun.sunset < end) night.push([sun.sunset, end]);
  const nightEls = night.map(([a, b]) => `<rect class="night" x="${x(a).toFixed(1)}" y="${TOP - 26}" width="${(x(b) - x(a)).toFixed(1)}" height="${BOT - TOP + 26}"/>`).join('');

  const ticks = [];
  for (let h = 0; h <= 24; h += 3) {
    const t = start + ((end - start) * h) / 24; // even on 23/25-hour DST days
    const label = h === 24 ? '' : h === 0 ? '12a' : h === 12 ? '12p' : h < 12 ? `${h}a` : `${h - 12}p`;
    ticks.push(`<line x1="${x(t).toFixed(1)}" x2="${x(t).toFixed(1)}" y1="${TOP - 26}" y2="${BOT}"/>${label ? `<text x="${(x(t) + 3).toFixed(1)}" y="${BOT + 40}">${label}</text>` : ''}`);
  }

  const extEls = ext.map((e) => {
    const cx = x(e.t), cy = s.y(e.v);
    const above = e.type === 'H';
    const ty = above ? cy - 12 : cy + 22;
    const anchor = cx < 60 ? 'start' : cx > W - 60 ? 'end' : 'middle';
    return `<circle class="ext" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5"/><text class="lbl" x="${cx.toFixed(1)}" y="${Math.max(16, Math.min(BOT - 4, ty)).toFixed(1)}" text-anchor="${anchor}">${esc(clock(e.t, zone))}</text>`;
  }).join('');

  const winEls = windows.map((w) => {
    const a = Math.max(x(w.start), X0), b = Math.min(x(w.end), X1);
    return b > a ? `<rect class="w-${w.kind}" x="${a.toFixed(1)}" y="${WIN_Y}" width="${(b - a).toFixed(1)}" height="8" rx="3"><title>${esc(w.why)}</title></rect>` : '';
  }).join('');

  return {
    svg: `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Tide height through the day, with high and low tide times">
${nightEls}<g class="grid">${ticks.join('')}</g>
<path class="area" d="${area}"/><path class="line" d="${path}"/>
${extEls}${winEls}
<g id="now" visibility="hidden"><line class="now" x1="0" x2="0" y1="${TOP - 26}" y2="${BOT}"/><circle class="now-dot" cx="0" cy="0" r="6"/></g>
</svg>`,
    // What the page script needs to place the "now" marker.
    geom: { start, end, x0: X0, x1: X1, lo: +s.lo.toFixed(3), hi: +s.hi.toFixed(3), top: TOP, bot: BOT, pts: pts.map((p) => [p.t, +p.v.toFixed(2)]) },
  };
}
