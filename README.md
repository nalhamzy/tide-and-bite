# Tide & Bite

A fast US tide and fishing-times site. One page per beach town or fishing spot (292 today), each with today's tide curve, high and low times, the best fishing windows, sunrise, sunset, the moon and the next 7 days. Every page rebuilds each night from NOAA's free, public-domain predictions. "Tide & Bite" is a working name; no domain is bought.

The structure copies `aurorama-web`: plain Node 20+ ES modules, template strings, no framework, no npm dependencies.

## Build

```
node --test                         # offline tests (saved NOAA data in test/fixtures)
node src/build.mjs                  # writes dist/ (about 3 minutes: it fetches fresh NOAA data)
TB_CACHE=1 node src/build.mjs       # local work: keeps NOAA answers in .cache/ so rebuilds take seconds
python -m http.server 8141 --directory dist   # preview (or the "tide-and-bite" entry in .claude/launch.json)
```

What the build does:
- For every place, asks NOAA for high/low predictions from yesterday to 61 days ahead (one request), plus NOAA's 30-minute curve for today and tomorrow where the station has one (181 of 292; most subordinate stations only publish highs and lows, and those curves are drawn with the standard half-cosine between NOAA's own turning points; the page says which).
- At most 4 requests in flight, one request start every 350 ms, retries with backoff. NOAA's gateway answers 403 when a client goes too fast (seen at ~3.8 requests a second on 2026-12-10); the client then pauses 70 s and carries on.
- Computes sunrise, sunset, moonrise, moonset, moon phase and moon overhead/underfoot itself (`src/astro.mjs`).
- Writes every page, `sitemap.xml` (honest `<lastmod>` dates, see `src/lastmod.mjs`: tide pages carry the day they show, guides their `updated` date, static pages the date in `EDITED`; **change it when you edit a static page, and set `updated` when you edit a guide**), `robots.txt`, the IndexNow key file and the search data (`/data/places.json`, `/data/zips.json`).
- **Fails** if NOAA fails, if a page has `undefined` / `NaN` / `Infinity` / `[object Object]`, if a title is over 60 characters or a description over 155, if the inline CSS passes 15 KB, or if two place pages would carry identical tide data. A failed build on Render leaves the last good build live.

## Pages (325 + 404)

| Path | What it is |
|---|---|
| `/tides/<state>/<place>/` | The core page (292). Curve with a "now" marker, countdown to the next tide, today's table, fishing windows and 1–4 rating, sun and moon, 7-day table, 60-day highest tide, charter box, FAQ with this page's own numbers, station and distance, "not for navigation", nearby places |
| `/tides/<state>/` | State hub (25): every place with today's high tides and fishing rating |
| `/` | Search (town or ZIP, in the browser), "tides near me", today's coast facts, popular places, states |
| `/tides-near-me/` | The location tool on its own page |
| `/king-tides/` | Highest predicted tides in the next 60 days, ranked by height above each place's usual daily high |
| `/fishing-times/` | Today's best window for every place, by region |
| `/how-tides-work/`, `/how-we-rate-fishing-times/`, `/about/`, `/privacy/` | Short hand-written pages |

JavaScript only adds the "now" marker, the countdown, search and near-me. Pages work without it. CSS is inline (about 7 KB), system fonts only, light and dark mode.

## Places

- `data/places-src.txt` is the hand-picked list (one line per place: `Name|ST|lat,lon|station|aliases|note`). Within a state the most-searched name comes first: when two places share a station, the first gets the page and the rest are listed as "also covers".
- `node tools/resolve-places.mjs <gazetteer folder>` turns it into `data/places.json` and `data/zips.json`. It needs the 2024 Census Gazetteer files (public domain) `2024_Gaz_place_national.txt`, `2024_Gaz_cousubs_national.txt` and `2024_Gaz_zcta_national.txt` from https://www.census.gov/geographies/reference-files/time-series/geo/gazetteer-files.html.
- The nearest station is often wrong for a beach town: it lands on a creek or the Intracoastal Waterway behind the beach, where the tide runs hours later. About 60 stations are pinned by hand to the ocean pier or inlet (for example Myrtle Beach → Springmaid Pier, not "Combination Bridge"). `node tools/station-candidates.mjs "Town"` lists the choices. Pages whose station is far from the town say so in a note.
- `node tools/check-partner-links.mjs` (about 10 minutes, one request a second) records which FishingBooker and Getmyboat town pages exist, so the site never links to a 404. Run it after changing the list.
- `node tools/refresh-stations.mjs` refreshes the cached NOAA station list (`data/stations.json`) and warns if a page's station disappeared. Weekly is plenty.
- **Scaled-content rule:** every page must carry numbers no other page has. Grow toward NOAA's ~3,000 stations only after Search Console shows most of these pages indexed.

## Accuracy

- `node tools/accuracy-check.mjs 10`: for 10 random places, compares the next high and low that the built page shows with a fresh NOAA answer in UTC. On 2026-12-10: 10 of 10 matched to the minute, heights to 0.1 ft.
- `node tools/check-astro.mjs`: our sun and moon times against timeanddate.com for 5 towns on 2 dates (read 2026-12-10). Sun within 1 minute, moon within 4 minutes.
- Tide times and heights are NOAA's predictions, not measurements. Every page says "not for navigation".

## Fishing rating

`src/fishing.mjs`, explained in plain words on `/how-we-rate-fishing-times/` (keep the two in step). Major = moon overhead or underfoot ±1 h; minor = moonrise or moonset ±30 min; a window gains a dot when its middle falls in a strongly moving tide or within an hour of sunrise or sunset. Day rating = 1 + major on a moving tide + a window at sunrise/sunset + within 2 days of new or full moon. The page says plainly that solunar theory has weak scientific support.

## Settings (environment variables on the Render service)

| Variable | Use |
|---|---|
| `SITE_URL` | Canonical URL. Default `https://tide-and-bite.onrender.com` |
| `GSC_TOKEN` | Google Search Console verification token |
| `CURVE_SOURCE` | `noaa` (default) or `cosine`. `cosine` skips the 181 curve requests and roughly halves the build time; high/low times stay NOAA's |
| `NOAA_GAP_MS` | Minimum gap between NOAA request starts. Default 350 |
| `ADSENSE_CLIENT`, `ADSENSE_SLOT_1`, `ADSENSE_SLOT_2` | Turn on at most 2 ad slots a page, each with a reserved 280 px height so nothing shifts. Empty = no ad code at all. Update `/privacy/` first: it says "no ad trackers" |
| `AFF_FISHINGBOOKER` | The query string FishingBooker gives affiliates (the parameter name was not public on 2026-12-10) |
| `AFF_GETMYBOAT` | The same for Getmyboat |

Switched off today: ads, both affiliate IDs. The charter and boat links already go to the right pages; they earn nothing until an ID is set. When an ID is set, links become `rel="sponsored"` and a disclosure line appears. No Amazon links.

## Hosting and the nightly rebuild

Live since 2026-12-10 at https://tide-and-bite.onrender.com: a free Render static site, service `srv-dcdckoou01pc73ci2hk0`. Its settings:
- build command `node --test && node src/build.mjs`;
- publish folder `dist`;
- environment: `NODE_VERSION` 22, `CURVE_SOURCE=cosine`, `SITE_URL`.

Every push to `main` deploys; the first deploy took 2 minutes.

The pages only change when the site rebuilds, so something must trigger a deploy once a night, about 03:00 US Eastern (12:00 Oman). `IdealIntelligenceMobileApps/ops/growth/tide-and-bite/rebuild.ps1` does that through the Render deploy API with the key in `studio-secrets/render-api.env` (never printed or committed), like aurorama-web's hourly script. The Windows task "Tide and Bite nightly rebuild" runs it daily at 12:00 Oman time. On Sundays it also refreshes the station list and logs a warning if a station vanished; it never commits or pushes.

**The Windows scheduled task only runs while the PC is on.** If the PC is off, the site keeps yesterday's pages, and the page script tells visitors the page was built for an earlier day. A server-side trigger is the better later option: a Render cron job calling the deploy hook (paid), a GitHub Actions schedule calling the deploy hook (free; needs the hook URL as a repo secret), or building in GitHub Actions and serving from GitHub Pages, which needs no Render build minutes at all.

**Build minutes:** a full build without the cache took 168 s on 2026-12-10 (473 NOAA requests, no throttling). Add clone and tests and that is about 3–3.5 billed minutes a night, so about 100 minutes a month. Render's free workspace has 500 build minutes a month, and aurorama-web already uses about 400 of them with its hourly builds. Together they would be at or just over the limit. So production runs with `CURVE_SOURCE=cosine`: 292 requests and a 2-minute deploy, so about 60 minutes a month. If minutes run short anyway, the options are:
- build aurorama-web less often;
- build in GitHub Actions and serve from GitHub Pages, which uses no Render minutes and doesn't need the PC.

## Launch steps

Done 2026-12-10:
- the public repo `nalhamzy/tide-and-bite`;
- the Render site;
- the nightly task;
- Search Console (`GSC_TOKEN` on Render), with the sitemap submitted;
- IndexNow pinged.

Later, and only by the owner: buy a domain, join FishingBooker / Getmyboat (check they pay out to Oman), apply for AdSense.

## Keep/stop line

Keep working on the site if, **by day 120 after launch**, Search Console shows **at least 5,000 impressions in the last 28 days** and **at least half of the submitted pages indexed**. Otherwise freeze it: leave it live and stop work. **At month 12, under $100 a month means freeze.** The month-12 income estimate is $80–950 a month, and it is only an estimate (research: `IdealIntelligenceMobileApps/research/market-scans/2026-12-10-web-idea-hunt.md`, Idea A).

## Credits

Tide predictions: NOAA National Ocean Service, CO-OPS (public domain; attribution on every page). Sun and moon formulas: ported from SunCalc by Vladimir Agafonkin (BSD-2-Clause), with the moon from the Astronomical Almanac's low-precision series. Town and ZIP locations: US Census Bureau Gazetteer.
