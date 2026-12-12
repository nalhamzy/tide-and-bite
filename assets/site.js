// Tide & Bite page script. Pages work without it; it only adds the "now" marker, the countdown,
// town/ZIP search and "tides near me". This script sets no cookies; location never leaves the browser.
(function () {
  'use strict';
  var root = document.querySelector('.brand') ? document.querySelector('.brand').getAttribute('href') : '/';
  var el = document.getElementById('page-data');
  var data = el ? JSON.parse(el.textContent) : {};

  // ---- place pages: now marker + countdown
  if (data.kind === 'place') {
    var g = data.geom, next = document.getElementById('next'), now = document.getElementById('now');
    var tick = function () {
      var t = Date.now();
      if (now && t >= g.start && t <= g.end) {
        var x = g.x0 + (t - g.start) / (g.end - g.start) * (g.x1 - g.x0);
        var p = g.pts, v = p[0][1];
        for (var i = 1; i < p.length; i++) {
          if (p[i][0] >= t) { var f = (t - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); v = p[i - 1][1] + f * (p[i][1] - p[i - 1][1]); break; }
        }
        var y = g.bot - (v - g.lo) / (g.hi - g.lo) * (g.bot - g.top);
        var line = now.querySelector('line'), dot = now.querySelector('circle');
        line.setAttribute('x1', x); line.setAttribute('x2', x);
        dot.setAttribute('cx', x); dot.setAttribute('cy', y);
        now.setAttribute('visibility', 'visible');
      } else if (now) now.setAttribute('visibility', 'hidden');

      if (!next) return;
      var up = null;
      for (var k = 0; k < data.ext.length; k++) if (data.ext[k][0] > t) { up = data.ext[k]; break; }
      if (t > g.end + 2 * 3600e3) {
        next.innerHTML = '<span>This page was built for <b>' + data.day + '</b>. A newer one is on its way; the 7-day table below still applies.</span>';
        return;
      }
      if (!up) return;
      var m = Math.round((up[0] - t) / 60000), h = Math.floor(m / 60);
      var wait = (h ? h + ' h ' : '') + (m % 60) + ' min';
      var after = null;
      for (var j = k + 1; j < data.ext.length; j++) { after = data.ext[j]; break; }
      next.innerHTML = '<span>' + (up[1] === 'H' ? 'High' : 'Low') + ' tide in <b>' + wait + '</b></span>' +
        '<span>' + up[3] + (up[4] !== data.day ? ' ' + up[4] : '') + ' · ' + up[2] + ' ft · ' + data.tz + '</span>' +
        (after ? '<span class="muted small">then ' + (after[1] === 'H' ? 'high' : 'low') + ' at ' + after[3] + '</span>' : '') +
        '<span class="muted small">Water is ' + (up[1] === 'H' ? 'rising' : 'falling') + ' now.</span>';
    };
    tick();
    setInterval(tick, 30000);
  }

  // ---- search + near me
  var input = document.querySelector('[data-search]'), out = document.querySelector('[data-results]'), nearBtn = document.querySelector('[data-near]');
  if (!out) return;
  var places = null, zips = null;
  var load = function (file) { return fetch(root.replace(/\/$/, '') + '/data/' + file).then(function (r) { return r.json(); }); };
  var getPlaces = function () { return places ? Promise.resolve(places) : load('places.json').then(function (j) { places = j; return j; }); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var miles = function (a, b, c, d) {
    var r = Math.PI / 180, h = Math.pow(Math.sin((c - a) * r / 2), 2) + Math.cos(a * r) * Math.cos(c * r) * Math.pow(Math.sin((d - b) * r / 2), 2);
    return 2 * 3958.8 * Math.asin(Math.sqrt(h));
  };
  var show = function (rows, empty) {
    out.innerHTML = rows.length ? rows.map(function (r) {
      return '<li><a href="' + esc(root.replace(/\/$/, '') + r.p[2]) + '">' + esc(r.p[0]) + ', ' + esc(r.p[1]) + '</a>' + (r.mi != null ? ' <span class="muted small">' + Math.round(r.mi) + ' mi</span>' : '') + (r.p[5] ? '<br><span class="muted small">also ' + esc(r.p[5]) + '</span>' : '') + '</li>';
    }).join('') : '<li class="muted">' + esc(empty) + '</li>';
  };
  var nearestTo = function (lat, lon) {
    return places.map(function (p) { return { p: p, mi: miles(lat, lon, p[3], p[4]) }; }).sort(function (a, b) { return a.mi - b.mi; }).slice(0, 6);
  };

  if (input) {
    var run = function () {
      var q = input.value.trim().toLowerCase();
      if (!q) { out.innerHTML = ''; return; }
      if (/^\d{5}$/.test(q)) {
        Promise.all([getPlaces(), zips ? zips : load('zips.json')]).then(function (r) {
          zips = r[1];
          var i = zips[q];
          if (i == null) return show([], 'That ZIP code is more than 40 miles from the places we cover.');
          var p = places[i];
          show(nearestTo(p[3], p[4]), '');
        });
        return;
      }
      if (q.length < 2) return;
      getPlaces().then(function (ps) {
        var hits = ps.filter(function (p) { return (p[0] + ' ' + p[5] + ' ' + p[1] + ' ' + p[6]).toLowerCase().indexOf(q) >= 0; })
          .sort(function (a, b) { return (b[0].toLowerCase().indexOf(q) === 0) - (a[0].toLowerCase().indexOf(q) === 0); }).slice(0, 8);
        show(hits.map(function (p) { return { p: p }; }), 'No match. Try a nearby town or a ZIP code.');
      });
    };
    input.addEventListener('input', run);
    input.addEventListener('focus', getPlaces, { once: true });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { var a = out.querySelector('a'); if (a) location.href = a.href; }
    });
  }
  if (nearBtn) {
    nearBtn.addEventListener('click', function () {
      if (!navigator.geolocation) return show([], 'Your browser cannot share a location. Type a town or ZIP code instead.');
      out.innerHTML = '<li class="muted">Finding you…</li>';
      navigator.geolocation.getCurrentPosition(function (pos) {
        getPlaces().then(function () { show(nearestTo(pos.coords.latitude, pos.coords.longitude), ''); });
      }, function () { show([], 'Location was not shared. Type a town or ZIP code instead.'); }, { timeout: 10000, maximumAge: 600000 });
    });
  }
})();
