// Everything an owner may need to change without touching templates.
// IndexNow key (public by design: it is served at /<key>.txt). tools/indexnow.mjs pings with it after a deploy.
export const INDEXNOW_KEY = '3974cda6d7d882cc8b2152bc177aa815';

export const SITE = {
  // Set to the real domain once bought. Every canonical URL, the sitemap and Open Graph tags use it.
  url: process.env.SITE_URL || 'https://tide-and-bite.onrender.com',
  name: 'Tide & Bite',
  tagline: 'US tide charts and fishing times',
  // Search Console meta-tag token (content="..."), once the property exists.
  googleVerification: process.env.GSC_TOKEN || '',
};

// Where the pages' curve comes from for stations that have NOAA 30-minute predictions.
// 'noaa' = one extra NOAA request per such station (170 of 300). 'cosine' = draw every curve from
// NOAA's high/low times, halving the requests and the build time. High/low times are NOAA's either way.
export const CURVE_SOURCE = process.env.CURVE_SOURCE || 'noaa';

// Display ads. Empty = no ad code at all on the site. At most 2 slots a page, each with a fixed
// reserved height so nothing shifts. If you set it, update /privacy/ first: it says "no ad trackers".
export const ADS = {
  adsenseClient: process.env.ADSENSE_CLIENT || '',
  slots: { place1: process.env.ADSENSE_SLOT_1 || '', place2: process.env.ADSENSE_SLOT_2 || '' },
};

// Affiliate IDs. Empty = the links still go to the right page, they just earn nothing.
// Fill these in once the owner joins the programs. Both take the raw query string the program gives,
// e.g. AFF_FISHINGBOOKER="aff_id=12345" (the exact parameter name was not public on 2026-12-10).
export const AFF = {
  fishingbooker: process.env.AFF_FISHINGBOOKER || '',
  getmyboat: process.env.AFF_GETMYBOAT || '',
};
const withQuery = (url, q) => (q ? `${url}${url.includes('?') ? '&' : '?'}${q}` : url);
export const fishingbookerUrl = (url) => withQuery(url, AFF.fishingbooker);
export const getmyboatUrl = (url) => withQuery(url, AFF.getmyboat);
export const affiliateOn = () => Boolean(AFF.fishingbooker || AFF.getmyboat);
