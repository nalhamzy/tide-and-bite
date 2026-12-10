// The "find a charter" box. Links go to the town page on each partner site when
// tools/check-partner-links.mjs found one, else to the state page, else nothing.
import { readFileSync, existsSync } from 'node:fs';
import { esc } from './html.mjs';
import { fishingbookerUrl, getmyboatUrl, affiliateOn } from './config.mjs';
import { STATES } from './geo.mjs';

const file = new URL('../data/partner-links.json', import.meta.url);
const checked = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : { towns: {}, states: {} };

const cap = (s) => s.split(/[\s-]+/).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
const town = (p) => p.name.replace(/[.']/g, '').replace(/\s+/g, ' ');

export const fbTown = (p) => `https://fishingbooker.com/destinations/location/us/${p.state}/${town(p).toLowerCase().replace(/\s+/g, '-')}`;
export const fbState = (st) => `https://fishingbooker.com/destinations/state/us/${st}`;
export const gmbTown = (p) => `https://www.getmyboat.com/boat-rental/${cap(town(p))}--${p.state}--United-States/`;
export const gmbState = (st) => `https://www.getmyboat.com/boat-rental/${STATES[st].replace(/\s+/g, '-')}--United-States/`;

export function partnerLinks(p, name) {
  const key = `${p.state}/${p.slug}`;
  const t = checked.towns[key] ?? {};
  const s = checked.states[p.state] ?? {};
  const fb = t.fb ? fbTown(p) : s.fb ? fbState(p.state) : null;
  const gmb = t.gmb ? gmbTown(p) : s.gmb ? gmbState(p.state) : null;
  if (!fb && !gmb) return '';
  const rel = affiliateOn() ? 'sponsored noopener' : 'nofollow noopener';
  const items = [];
  if (fb) items.push(`<p><a href="${esc(fishingbookerUrl(fb))}" rel="${rel}">Find a fishing charter ${t.fb ? `near ${esc(name)}` : `in ${esc(STATES[p.state])}`}</a> <span class="muted small">on FishingBooker: compare captains, reviews and prices.</span></p>`);
  if (gmb) items.push(`<p><a href="${esc(getmyboatUrl(gmb))}" rel="${rel}">Rent a boat ${t.gmb ? `near ${esc(name)}` : `in ${esc(STATES[p.state])}`}</a> <span class="muted small">on Getmyboat.</span></p>`);
  if (affiliateOn()) items.push('<p class="small muted">Partner links: we may earn a commission if you book, at no extra cost to you. It never changes a tide time or a rating.</p>');
  return items.join('');
}
