// Short hand-written pages.
import { layout, href } from './html.mjs';
import { RULES } from './fishing.mjs';

const page = (path, crumb, title, description, body, built) => layout({ title, description, path, body, built, crumbs: [['Home', '/'], [crumb, path]] });
const H = 36e5;

export function howTidesWorkPage({ built }) {
  return page('/how-tides-work/', 'How tides work', 'How Tides Work & How to Read a Tide Chart',
    'How to read a tide chart: high and low tides, heights above MLLW, minus tides, spring, neap and king tides, and why tides differ from town to town.', `
<h1>How tides work and how to read a tide chart</h1>
<p>In short: the moon pulls on the ocean a little harder on the side of the Earth that faces it, and a little less on the far side. That makes two bulges of water. As the Earth turns, most coasts pass through both bulges each day, so they get two high tides and two low tides, about 12 hours and 25 minutes apart. The extra 25 minutes is why high tide comes about 50 minutes later each day. The full explanation, with this month’s numbers from 292 US places, is in <a href="${href('/guides/what-causes-tides/')}">what causes tides</a>.</p>
<h2>Why tides differ from town to town</h2>
<p>The open ocean bulge is only a couple of feet high. What you see at the beach depends on the shape of the coast and the sea floor. A long bay can funnel the water into a big range (Eastport, Maine sees around 18 feet), while parts of the Gulf of Mexico see only one high and one low a day and a range of a foot or two. Inside a sound or up a river, the tide also arrives later than on the open beach: up to several hours later on the Intracoastal Waterway (see <a href="${href('/guides/beach-vs-bay-tides/')}">beach vs bay tides</a>). That is why each page here names the NOAA station it uses and how far it is from the town.</p>
<h2>Spring, neap and king tides</h2>
<p>When the sun and moon line up, at new and full moon, their pulls add up: <b>spring tides</b>, with higher highs and lower lows. (Nothing to do with the season.) At the quarter moons they work against each other: <b>neap tides</b>, with a smaller range. A <b>king tide</b> is the informal name for the very highest spring tides, when the moon is also at its closest to Earth. Our <a href="${href('/king-tides/')}">king tides page</a> lists the next 60 days, and <a href="${href('/guides/spring-tide-vs-neap-tide/')}">spring tide vs neap tide</a> gives this month's dates and how much the range really changes.</p>
<h2>How to read our tide chart</h2>
<p>The curve shows the predicted water height through the day, in feet above <b>MLLW</b> (mean lower low water, the average of each day's lower low tide). That is why a very low tide can show as a negative number: the water is below that average. The real water can run above or below the predicted tide level; <a href="${href('/guides/tide-level/')}">tide level</a> shows by how much at 22 NOAA gauges this week. To estimate the height between a high and a low without a chart, sailors use the <a href="${href('/guides/rule-of-twelfths/')}">rule of twelfths</a>. The rising stretches are the flood and the falling ones the ebb (<a href="${href('/guides/ebb-and-flood-tide/')}">ebb and flood tide</a>, on a labelled chart); the current at an inlet turns at slack water, which is not always at high or low tide (<a href="${href('/guides/slack-tide/')}">slack tide</a>). The orange line marks the time now. Shaded parts are night. The bars along the bottom are the fishing windows.</p>
<h2>Predictions, not measurements</h2>
<p>All our numbers are NOAA's astronomical predictions. Wind, air pressure, river flow and storms can move the real water level by a foot or more. For boating, use official charts and NOAA's live water levels. Not for navigation.</p>`, built);
}

export function howWeRatePage({ built }) {
  return page('/how-we-rate-fishing-times/', 'How we rate fishing times', 'How We Rate Fishing Times (and Why the Science Is Thin)',
    'Exactly how we pick fishing windows and the 1 to 4 day rating: solunar periods, moving tides, sunrise and sunset. And what the evidence does and does not say.', `
<h1>How we rate fishing times</h1>
<p>Every number on our fishing lines comes from a rule you can check yourself. There is no secret "fish activity" score.</p>
<h2>The windows</h2>
<ul>
<li><b>Major period:</b> the moon is overhead or directly underfoot (on the far side of the Earth), plus or minus ${RULES.majorHalf / H} hour. There are usually two a day.</li>
<li><b>Minor period:</b> moonrise or moonset, plus or minus ${RULES.minorHalf / H * 60} minutes.</li>
</ul>
<p>This is the "solunar" idea, published by John Alden Knight in the 1920s and used by most fishing calendars.</p>
<h2>The dots on each window (1 to 4)</h2>
<ul>
<li>Major period: 2 dots. Minor period: 1 dot.</li>
<li>+1 if the middle of the window falls in a strongly moving tide: the middle third of the time between a low and the next high (rising) or a high and the next low (falling). That is when the current is usually strongest.</li>
<li>+1 if the middle of the window is within ${RULES.lightHalf / H} hour of sunrise or sunset.</li>
</ul>
<h2>The day rating (1 to 4)</h2>
<p>Every day starts at 1. Add 1 if the middle of a major period falls in a moving tide. Add 1 if the middle of any window is within an hour of sunrise or sunset. Add 1 if the moon is within ${RULES.moonDays} days of new or full. Words: 1 Fair, 2 Good, 3 Better, 4 Best.</p>
<p>We tuned these rules so the top rating stays rare. Across all our places, most days rate 2, about one in five rates 3, and a 4 mostly shows up in the days around a new or full moon.</p>
<h2>What the evidence says</h2>
<p>Honestly: not much. Solunar theory has weak scientific support. Studies that tested catch rates against moon phase or moon position have found small effects, no effect, or effects that differ by species and place. Many anglers do report better fishing on a moving tide and at dawn and dusk, and those are the parts of our rating we would lean on first. Water temperature, weather, wind, bait and where you stand matter more than any table.</p>
<p>So treat our windows as a tie-breaker: if you can only go out for two hours, pick the window with more dots. Don't cancel a trip over a "Fair" day.</p>
<h2>Where the numbers come from</h2>
<p>Tide times and heights are NOAA's predictions. Sun and moon times are computed for the town's center with standard astronomy formulas (ported from the open-source SunCalc library), accurate to a few minutes, and we spot-check them against published tables.</p>`, built);
}

export function aboutPage({ built, count }) {
  return page('/about/', 'About', 'About Tide & Bite',
    'Tide & Bite shows NOAA tide predictions and fishing windows for US beach towns on fast, light pages. Who makes it, where the data comes from, and how to reach us.', `
<h1>About Tide & Bite</h1>
<p>Tide & Bite is a small site with one job: show the tide and the best fishing times for a US beach town on one fast screen, without a wall of ads. It covers ${count} beach towns and fishing spots and rebuilds every page each night.</p>
<h2>Data</h2>
<p>Tide predictions come from the NOAA National Ocean Service, Center for Operational Oceanographic Products and Services (CO-OPS), through its public data API. NOAA's data is in the public domain; we credit NOAA on every page as it asks. Sun and moon times are computed by us. Town locations come from the US Census Bureau Gazetteer.</p>
<p>Each page names its NOAA station and how far that station is from the town. When there is no station in a town, we say so on the page.</p>
<h2>Accuracy</h2>
<p>We check our high and low times against NOAA's own answers before each release; they match to the minute. They are still predictions: weather moves real water. Not for navigation.</p>
<h2>Who we are</h2>
<p>Tide & Bite is made by Ideal Intelligence, a small software studio. Found a wrong place name, a missing town, or a bug? We'd like to hear it.</p>`, built);
}

export function privacyPage({ built }) {
  return page('/privacy/', 'Privacy', 'Privacy Policy | Tide & Bite',
    'Tide & Bite counts visits with Google Analytics but runs no ads. Your location, if you share it for "tides near me", never leaves your browser.', `
<h1>Privacy</h1>
<p>Last updated December 12, 2026.</p>
<ul>
<li>We use Google Analytics to count visits: which pages are viewed, the rough country and the type of device. We don't run ads or sell data. In the EU, UK and Switzerland it runs without analytics cookies. Elsewhere Google Analytics may set its own cookies. We set no other cookies and run no ad trackers.</li>
<li>"Tides near me" asks your browser for your location only when you press the button. The nearest place is worked out on your device. Your location is never sent to us or anyone else.</li>
<li>Searches by town or ZIP code also run in your browser.</li>
<li>Our host keeps standard server logs (such as IP address and the page requested) for security and to keep the site running.</li>
<li>Links to charter and boat-rental sites take you to those sites, which have their own privacy policies.</li>
</ul>
<p>If we ever add ads, we will update this page first.</p>`, built);
}

export function notFoundPage({ built }) {
  return layout({ title: 'Page not found | Tide & Bite', description: 'This page does not exist. Search for a beach town or use tides near me.', path: '/404.html', built, noindex: true, data: { kind: 'home' }, body: `
<h1>Page not found</h1>
<p>That page does not exist. Search for a town below, or go to the <a href="${href('/')}">home page</a>.</p>
<form class="search" role="search" onsubmit="return false"><input id="q" type="search" placeholder="Town or ZIP code" data-search aria-label="Search a town or ZIP"><button class="btn" type="button" data-near>Tides near me</button></form>
<ul class="results" data-results aria-live="polite"></ul>` });
}
