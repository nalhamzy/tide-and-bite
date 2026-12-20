// Guides: hand-written articles with a live block from the nightly NOAA build.
// One file per guide in src/guides/<slug>.mjs (default export). The build picks up every file there.
//
// A guide exports:
//   slug, published ('YYYY-MM-DD'), updated?, kind ('fishing' | 'tides' | 'coast'),
//   nav (short link text), dek (one-line summary for lists),
//   title (<= 60 chars), description (<= 155), h1, lede (first ~100 words, keyword in it),
//   live?: (k) => html             live block built from tonight's data (see kit below)
//   sections: [{ h, html, id? }] or (k) => [...]
//   faq: [[q, a], ...] or (k) => [...]   (shown on the page, so FAQPage schema is honest)
//   sources: [[label, url], ...]
//   related?: [slugs]              other guides to link
//   places?: (p) => boolean        place pages that should link to this guide
//   stations?: [ids]               extra NOAA stations to fetch; read them with k.station(id, zone)
//   currents?: [ids]               NOAA tidal current stations to fetch; read them with k.current(id, zone)
//   levels?: [ids]                 NOAA water-level gauges: observed vs predicted for the last 7 days, k.level(id)
//   curves?: [ids]                 NOAA reference stations: 30-minute predictions for the next 30 days, k.curve(id, zone)
//   alerts?: ['lat,lon']           National Weather Service alerts in force at build time, k.alerts('lat,lon') (null = no answer)
import { readdirSync } from 'node:fs';
import { layout, esc, href, abs, rating, faqLd, faqHtml, adSlot, TITLE_MAX, DESC_MAX } from './html.mjs';
import { clock, shortDate, longDate, monthDay, localToUtc } from './time.mjs';
import { ft, parseHilo, parseCurve } from './tides.mjs';
import { RATING_WORD } from './fishing.mjs';
import { displayName, windowLine } from './page-place.mjs';
import { SITE } from './config.mjs';
import { newest } from './lastmod.mjs';

export async function loadGuides() {
  const dir = new URL('./guides/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.mjs')).sort();
  const out = [];
  for (const f of files) {
    const g = (await import(new URL(f, dir))).default;
    if (!g?.slug || `${g.slug}.mjs` !== f) throw new Error(`guide ${f}: slug must match the file name`);
    for (const k of ['title', 'description', 'h1', 'lede', 'published', 'sections', 'faq', 'sources', 'nav', 'dek', 'kind']) {
      if (!g[k]) throw new Error(`guide ${f}: missing ${k}`);
    }
    if (!KINDS.some(([k]) => k === g.kind)) throw new Error(`guide ${f}: kind must be one of ${KINDS.map(([k]) => k).join(', ')}`);
    if (g.title.length > TITLE_MAX) throw new Error(`guide ${f}: title is ${g.title.length} chars, max ${TITLE_MAX}`);
    if (g.description.length > DESC_MAX) throw new Error(`guide ${f}: description is ${g.description.length} chars, max ${DESC_MAX}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(g.published)) throw new Error(`guide ${f}: published must be YYYY-MM-DD`);
    out.push({ ...g, path: `/guides/${g.slug}/`, updated: g.updated ?? g.published });
  }
  for (const g of out) for (const s of g.related ?? []) if (!out.some((x) => x.slug === s)) throw new Error(`guide ${g.slug}: related guide "${s}" does not exist`);
  return out.sort((a, b) => b.published.localeCompare(a.published) || a.slug.localeCompare(b.slug));
}

const KINDS = [['tides', 'Tides explained'], ['fishing', 'Fishing by the tide'], ['coast', 'On the coast']];

/** Today's tides and fishing rating for a list of places (place data objects from the build). */
function placeTable(ds, dupNames, { lows = true } = {}) {
  const rows = ds.map((d) => {
    const z = d.p.zone;
    const hi = d.today.ext.filter((e) => e.type === 'H').map((e) => `${clock(e.t, z)} <span class="muted small">${ft(e.v)}</span>`).join('<br>');
    const lo = d.today.ext.filter((e) => e.type === 'L').map((e) => `${clock(e.t, z)} <span class="muted small">${ft(e.v)}</span>`).join('<br>');
    return `<tr><td><a href="${href(d.p.path)}">${esc(displayName(d.p, dupNames))}</a>${dupNames.has(d.p.name) ? '' : `, ${d.p.state}`}</td><td>${hi || '–'}</td>${lows ? `<td>${lo || '–'}</td>` : ''}<td>${rating(d.today.rating)}</td></tr>`;
  }).join('');
  return `<table><thead><tr><th>Place</th><th>High tide</th>${lows ? '<th>Low tide</th>' : ''}<th>Fishing</th></tr></thead><tbody>${rows}</tbody></table>
<p class="small muted">Today, local time at each place, from NOAA predictions rebuilt every night. Fishing dots: 1 to 4, see <a href="${href('/how-we-rate-fishing-times/')}">how we rate</a>.</p>`;
}

/** Helpers handed to every guide's live(), sections() and faq(). */
function kit({ datas, dupNames, built, stationsRaw = new Map(), currentsRaw = new Map(), levelsRaw = new Map(), curvesRaw = new Map(), alertsRaw = new Map() }) {
  const all = [...datas.values()];
  return {
    all, datas, dupNames, built, day: all[0].day,
    esc, href, ft, clock, shortDate, longDate, monthDay, rating, RATING_WORD, windowLine,
    name: (p) => displayName(p, dupNames),
    get: (key) => datas.get(key),
    by: (fn) => all.filter((d) => fn(d.p, d)),
    placeTable: (ds, opts) => placeTable(ds, dupNames, opts),
    /** High/lows of an extra station the guide listed in `stations` (fetched by the build). */
    station: (id, zone) => {
      if (!stationsRaw.has(id)) throw new Error(`station ${id} was not fetched: list it in the guide's stations`);
      return parseHilo(stationsRaw.get(id), zone);
    },
    /** Observed vs predicted water level, 6-minute, last 7 days: [{ t, o, p }] (feet above MLLW), or null if the gauge was down. */
    level: (id) => {
      if (!levelsRaw.has(id)) throw new Error(`water-level gauge ${id} was not fetched: list it in the guide's levels`);
      return levelsRaw.get(id);
    },
    /** 30-minute predicted heights of a station the guide listed in `curves`: [{ t, v }], or null if NOAA had none tonight. */
    curve: (id, zone) => {
      if (!curvesRaw.has(id)) throw new Error(`curve ${id} was not fetched: list it in the guide's curves`);
      return curvesRaw.get(id) && parseCurve(curvesRaw.get(id), zone);
    },
    /** NWS alerts in force at a point the guide listed in `alerts`, or null if the service did not answer. */
    alerts: (at) => {
      if (!alertsRaw.has(at)) throw new Error(`alerts ${at} were not fetched: list the point in the guide's alerts`);
      return alertsRaw.get(at);
    },
    /** Max flood / max ebb / slack rows of a current station the guide listed in `currents`: [{ t, stamp, type, knots }]. */
    current: (id, zone) => {
      if (!currentsRaw.has(id)) throw new Error(`current station ${id} was not fetched: list it in the guide's currents`);
      return currentsRaw.get(id).map((r) => {
        if (!/^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(r.Time) || !['flood', 'ebb', 'slack'].includes(r.Type)) throw new Error(`current ${id}: bad row ${JSON.stringify(r)}`);
        return { t: localToUtc(r.Time, zone), stamp: r.Time, type: r.Type, knots: Number(r.Velocity_Major) };
      });
    },
  };
}

export function guidePage({ g, guides, ctx }) {
  const k = kit(ctx);
  const sections = typeof g.sections === 'function' ? g.sections(k) : g.sections;
  const faq = typeof g.faq === 'function' ? g.faq(k) : g.faq;
  const live = g.live ? g.live(k) : '';
  const related = (g.related ?? []).map((s) => guides.find((x) => x.slug === s)).filter(Boolean);
  const more = guides.filter((x) => x !== g && !related.includes(x)).slice(0, Math.max(0, 4 - related.length));
  const links = [...related, ...more];
  const dateLine = g.updated !== g.published ? `Updated ${fmtDate(g.updated)}` : `Published ${fmtDate(g.published)}`;
  const h2 = (s) => `<h2${s.id ? ` id="${esc(s.id)}"` : ''}>${esc(s.h)}</h2>\n${s.html}`;
  const body = `
<h1>${esc(g.h1)}</h1>
<p class="lede">${esc(g.lede)}</p>
<p class="small muted">By the <a href="${href('/about/')}">Tide &amp; Bite team</a> · ${esc(dateLine)}${live ? ` · live data for ${esc(longDate(k.day))}` : ''}</p>
${live ? `<section class="card">${live}</section>` : ''}
${sections.slice(0, 2).map(h2).join('\n')}
${adSlot('place1')}
${sections.slice(2).map(h2).join('\n')}
<h2>Questions</h2>
${faqHtml(faq)}
${links.length ? `<h2>More guides</h2><ul class="guides">${links.map((x) => `<li><a href="${href(x.path)}">${esc(x.nav)}</a> <span class="muted small">${esc(x.dek)}</span></li>`).join('')}</ul>` : ''}
<h2>Sources</h2>
<ul class="list small">${g.sources.map(([l, u]) => `<li><a href="${esc(u)}" rel="noopener">${esc(l)}</a></li>`).join('')}</ul>
<p class="note"><b>Not for navigation.</b> Tide times here are NOAA's astronomical predictions. Wind, river flow and storms move real water levels.</p>`;
  return layout({
    title: g.title, description: g.description, path: g.path, body, built: ctx.built, modified: `${g.updated}T08:00:00Z`,
    crumbs: [['Home', '/'], ['Guides', '/guides/'], [g.nav, g.path]],
    jsonld: [
      {
        '@type': 'Article', headline: g.h1, description: g.description,
        datePublished: `${g.published}T08:00:00Z`, dateModified: `${g.updated}T08:00:00Z`, mainEntityOfPage: abs(g.path),
        image: abs('/assets/og.png'),
        author: { '@type': 'Organization', name: SITE.name, url: abs('/about/') },
        publisher: { '@type': 'Organization', name: SITE.name, logo: { '@type': 'ImageObject', url: abs('/assets/icon-180.png') } },
      },
      faqLd(faq),
    ],
  });
}

export function guidesIndexPage({ guides, built }) {
  const groups = KINDS.map(([kind, h]) => {
    const list = guides.filter((g) => g.kind === kind);
    return list.length ? `<h2>${esc(h)}</h2><ul class="guides">${list.map((g) => `<li><a href="${href(g.path)}">${esc(g.nav)}</a> <span class="muted small">${esc(g.dek)}</span></li>`).join('')}</ul>` : '';
  }).join('');
  const body = `
<h1>Tide and fishing guides</h1>
<p class="lede">Plain answers about tides, king tides, tide pooling and fishing by the tide, each with today's numbers from the same NOAA predictions as our place pages.</p>
${groups}`;
  return layout({
    title: 'Tide & Fishing Guides | Tide & Bite',
    description: 'Guides to reading tide charts, king tides, tide pooling and the best tides for fishing, with live NOAA tide data for US beaches, updated every night.',
    path: '/guides/', body, built, modified: `${newest(guides)}T08:00:00Z`,
    crumbs: [['Home', '/'], ['Guides', '/guides/']],
    jsonld: [{ '@type': 'ItemList', name: 'Tide and fishing guides', itemListElement: guides.map((g, i) => ({ '@type': 'ListItem', position: i + 1, url: abs(g.path), name: g.nav })) }],
  });
}

/** Guides a place page should link to: the ones that name it, else the two newest. */
export const guidesFor = (p, guides) => {
  const mine = guides.filter((g) => typeof g.places === 'function' && g.places(p));
  return mine.length ? mine.slice(0, 4) : guides.filter((g) => typeof g.places !== 'function').slice(0, 2);
};

function fmtDate(ymd) {
  return new Date(`${ymd}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' });
}
