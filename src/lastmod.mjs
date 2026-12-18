// <lastmod> for sitemap.xml (and dateModified in the page's schema). Google only trusts the date if it is
// true, so a page's date moves when the page's own content moves, never just because the site was rebuilt.
//   - tide pages (home, states, places, regions, king tides, fishing times): the day whose tides they show;
//   - guides: the day the text was last edited (`updated`, else `published`);
//   - static pages: EDITED below. CHANGE THE DATE THERE WHEN YOU EDIT THE PAGE'S TEXT.
// All dates are YYYY-MM-DD, so a second rebuild on the same day writes the same sitemap.
export const EDITED = {
  '/tides-near-me/': '2026-12-10',
  '/how-tides-work/': '2026-12-15',
  '/how-we-rate-fishing-times/': '2026-12-10',
  '/about/': '2026-12-10',
  '/privacy/': '2026-12-12',
};

export const newest = (guides) => guides.reduce((m, g) => (g.updated > m ? g.updated : m), '');

/** Throws if a date is missing, badly written or in the future, or if every page claims the same date. */
export function checkLastmods(urls, today) {
  for (const u of urls) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(u.lastmod ?? '')) throw new Error(`${u.loc}: lastmod "${u.lastmod}" is not YYYY-MM-DD`);
    if (u.lastmod > today) throw new Error(`${u.loc}: lastmod ${u.lastmod} is in the future`);
  }
  if (urls.length > 1 && new Set(urls.map((u) => u.lastmod)).size === 1) throw new Error('every page has the same lastmod: it must follow the content, not the build');
}
