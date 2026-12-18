// Layout and shared pieces. Plain template strings, no framework.
import { GA_SNIPPET } from './analytics.mjs';
import { SITE, ADS } from './config.mjs';
import { CSS } from './css.mjs';
import { EDITED } from './lastmod.mjs';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const abs = (path) => SITE.url.replace(/\/$/, '') + path;
const BASE = new URL(SITE.url).pathname.replace(/\/$/, ''); // '' at a domain root
export const href = (path) => BASE + path;

export const TITLE_MAX = 60, DESC_MAX = 155;
/** Trim a description to 155 characters at a word boundary. */
export function fitDescription(d) {
  if (d.length <= DESC_MAX) return d;
  return `${d.slice(0, DESC_MAX - 1).replace(/[\s,.;:–-]+\S*$/, '')}…`;
}

let JS_V = '1';
export const setAssetVersion = (v) => { JS_V = v; };

const LOGO = `<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#0a6a94"/><path d="M4 19c4 0 4-4 8-4s4 4 8 4 4-4 8-4" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M4 25c4 0 4-3 8-3s4 3 8 3 4-3 8-3" fill="none" stroke="#9fd4ea" stroke-width="2.2" stroke-linecap="round"/><circle cx="22" cy="9" r="3" fill="#f0a500"/></svg>`;

/**
 * jsonld: extra schema.org objects (WebPage is always added). crumbs: [[name, path], ...] incl. the page.
 * data: object embedded as JSON for the page script.
 * modified: schema.org dateModified, the same date as the page's <lastmod> in the sitemap.
 */
export function layout({ title, description, path, body, crumbs = [], jsonld = [], data = null, built, modified = EDITED[path] ?? new Date(built).toISOString(), noindex = false }) {
  if (title.length > TITLE_MAX) throw new Error(`title over ${TITLE_MAX} chars (${title.length}): ${title}`);
  description = fitDescription(description);
  const canonical = abs(path);
  const graph = [{ '@type': 'WebPage', '@id': canonical, url: canonical, name: title, description, isPartOf: { '@type': 'WebSite', name: SITE.name, url: abs('/') }, dateModified: modified }];
  if (crumbs.length > 1) graph.push({ '@type': 'BreadcrumbList', itemListElement: crumbs.map(([name, p], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(p) })) });
  graph.push(...jsonld);
  const ld = `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')}</script>`;
  const ads = ADS.adsenseClient ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${esc(ADS.adsenseClient)}" crossorigin="anonymous"></script>` : '';
  const crumbHtml = crumbs.length > 1
    ? `<nav class="crumbs" aria-label="Breadcrumb">${crumbs.map(([name, p], i) => (i === crumbs.length - 1 ? `<span aria-current="page">${esc(name)}</span>` : `<a href="${href(p)}">${esc(name)}</a>`)).join(' › ')}</nav>`
    : '';
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${GA_SNIPPET}<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<link rel="canonical" href="${esc(canonical)}">
${noindex ? '<meta name="robots" content="noindex">\n' : ''}${SITE.googleVerification ? `<meta name="google-site-verification" content="${esc(SITE.googleVerification)}">\n` : ''}<meta name="theme-color" content="#0a6a94">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:image" content="${esc(abs('/assets/og.png'))}">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${href('/favicon.svg')}" type="image/svg+xml">
<link rel="apple-touch-icon" href="${href('/assets/icon-180.png')}">
<style>${CSS}</style>
${ld}${ads}
</head>
<body>
<a class="skip" href="#main">Skip to content</a>
<header class="top"><div class="wrap top-in">
<a class="brand" href="${href('/')}">${LOGO}${esc(SITE.name)}</a>
<nav class="nav" aria-label="Main"><a href="${href('/tides-near-me/')}">Near me</a><a href="${href('/fishing-times/')}">Fishing times</a><a href="${href('/king-tides/')}">King tides</a><a href="${href('/guides/')}">Guides</a></nav>
</div></header>
<main id="main" class="wrap">
${crumbHtml}
${body}
</main>
<footer class="foot"><div class="wrap">
<nav aria-label="Footer"><a href="${href('/')}">All places</a><a href="${href('/tides-near-me/')}">Tides near me</a><a href="${href('/fishing-times/')}">Best fishing times today</a><a href="${href('/king-tides/')}">King tides</a><a href="${href('/guides/')}">Guides</a><a href="${href('/how-tides-work/')}">How tides work</a><a href="${href('/how-we-rate-fishing-times/')}">How we rate fishing times</a><a href="${href('/about/')}">About</a><a href="${href('/privacy/')}">Privacy</a></nav>
<p>Tide predictions: NOAA National Ocean Service, Center for Operational Oceanographic Products and Services (CO-OPS). Rebuilt every night. Not for navigation.</p>
<p>© ${new Date(built).getUTCFullYear()} Ideal Intelligence.</p>
</div></footer>
${data ? `<script type="application/json" id="page-data">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>\n` : ''}<script src="${href('/assets/site.js')}?v=${JS_V}" defer></script>
</body>
</html>`;
}

/** At most two per page. Fixed min-height (in CSS) so the page never shifts when the ad loads. */
export function adSlot(which) {
  const slot = ADS.slots[which];
  if (!ADS.adsenseClient || !slot) return '';
  return `<div class="ad" aria-label="Advertisement"><ins class="adsbygoogle" style="display:block;min-height:280px" data-ad-client="${esc(ADS.adsenseClient)}" data-ad-slot="${esc(slot)}" data-ad-format="auto" data-full-width-responsive="true"></ins><script>(adsbygoogle=window.adsbygoogle||[]).push({});</script></div>`;
}

export function rating(n) {
  return `<span class="rating" role="img" aria-label="${n} of 4">${[1, 2, 3, 4].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
}

export const faqLd = (qa) => ({ '@type': 'FAQPage', mainEntity: qa.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
export const faqHtml = (qa) => `<dl class="faq">${qa.map(([q, a]) => `<dt>${esc(q)}</dt><dd>${esc(a)}</dd>`).join('')}</dl>`;
