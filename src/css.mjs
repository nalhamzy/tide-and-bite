// The whole stylesheet, inlined in every page (kept under ~15 KB). System fonts only.
export const CSS = `
:root{--bg:#f6f9fb;--card:#fff;--ink:#0d2235;--muted:#56687a;--line:#dbe4eb;--sea:#0a6a94;--sea-soft:#d7eef7;--fill:#9fd4ea;--night:#0d22350d;--good:#1b7f53;--warm:#a85a0c;--major:#0a6a94;--minor:#5fa7c4;--focus:#f0a500;color-scheme:light dark}
@media (prefers-color-scheme:dark){:root{--bg:#08141f;--card:#0e1f2e;--ink:#e4edf4;--muted:#93a7b8;--line:#1d3346;--sea:#52c3ea;--sea-soft:#12354a;--fill:#1d5e7c;--night:#ffffff0a;--good:#4fd08f;--warm:#f0a75a;--major:#52c3ea;--minor:#2f7e9f}}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
a{color:var(--sea)}
a:focus-visible,button:focus-visible,input:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
.wrap{max-width:780px;margin:0 auto;padding:0 16px}
.skip{position:absolute;left:-999px}.skip:focus{left:8px;top:8px;background:var(--card);padding:8px;z-index:9}
.top{border-bottom:1px solid var(--line);background:var(--card)}
.top-in{display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:52px;flex-wrap:wrap}
.brand{font-weight:800;text-decoration:none;color:var(--ink);display:flex;align-items:center;gap:8px;letter-spacing:-.01em}
.brand svg{width:26px;height:26px}
.nav{display:flex;gap:14px;font-size:15px;flex-wrap:wrap}.nav a{text-decoration:none}
main{padding:12px 0 32px}
h1{font-size:1.55rem;line-height:1.2;margin:.4em 0 .15em;letter-spacing:-.015em}
h2{font-size:1.15rem;margin:1.6em 0 .5em}
h3{font-size:1rem;margin:1.2em 0 .3em}
p{margin:.5em 0}
.muted{color:var(--muted)}.small{font-size:.875rem}
.crumbs{font-size:.85rem;color:var(--muted);margin-top:8px}.crumbs a{color:var(--muted)}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:14px 16px;margin:12px 0}
.next{display:flex;flex-wrap:wrap;gap:4px 14px;align-items:baseline;min-height:3.2em}
.next b{font-size:1.25rem}
.chart{margin:10px 0 0;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:6px 4px 4px}
.chart svg{display:block;width:100%;height:auto;aspect-ratio:720/250}
.chart .grid line{stroke:var(--line)}
.chart text{fill:var(--muted);font-size:13px;font-family:inherit}
.chart .lbl{fill:var(--ink);font-size:13px;font-weight:600}
.chart .area{fill:var(--fill);opacity:.55}
.chart .line{fill:none;stroke:var(--sea);stroke-width:2.5}
.chart .night{fill:var(--night)}
.chart .ext{fill:var(--card);stroke:var(--sea);stroke-width:2.5}
.chart .w-major{fill:var(--major)}.chart .w-minor{fill:var(--minor)}
.chart .now{stroke:var(--warm);stroke-width:2}.chart .now-dot{fill:var(--warm)}
figcaption{font-size:.8rem;color:var(--muted);padding:4px 8px}
.key{display:inline-flex;align-items:center;gap:4px;margin-right:10px}.key i{display:inline-block;width:14px;height:6px;border-radius:2px}
table{width:100%;border-collapse:collapse;font-size:.95rem}
th,td{text-align:left;padding:7px 6px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:.8rem;color:var(--muted);font-weight:600;text-transform:uppercase;letter-spacing:.03em}
td.num,th.num{text-align:right;white-space:nowrap}
.hi{color:var(--sea);font-weight:600}.lo{color:var(--muted)}
.tag{display:inline-block;font-size:.75rem;font-weight:700;border-radius:999px;padding:1px 8px;border:1px solid var(--line);white-space:nowrap}
.tag.major{background:var(--sea-soft);color:var(--sea);border-color:transparent}
.rating{display:inline-flex;gap:3px;vertical-align:middle}.rating i{width:10px;height:10px;border-radius:50%;border:2px solid var(--good)}.rating i.on{background:var(--good)}
.wins{list-style:none;padding:0;margin:0}.wins li{padding:9px 0;border-bottom:1px solid var(--line)}.wins li:last-child{border:0}
.wins .t{font-weight:700;font-variant-numeric:tabular-nums}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:8px 16px}
.stat b{display:block;font-size:1.05rem;font-variant-numeric:tabular-nums}.stat span{font-size:.8rem;color:var(--muted)}
.week td{font-variant-numeric:tabular-nums}.week .d{white-space:nowrap;font-weight:600}
.list{list-style:none;padding:0;margin:0;columns:2;column-gap:20px}.list li{break-inside:avoid;padding:4px 0}
.guides{list-style:none;padding:0;margin:0}.guides li{padding:6px 0}.guides a{font-weight:600}.lede{font-size:1.08rem}
.places{list-style:none;padding:0;margin:0}.places li{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid var(--line)}
.places .r{color:var(--muted);font-size:.9rem;text-align:right;font-variant-numeric:tabular-nums}
.charter{background:var(--sea-soft);border-radius:12px;padding:14px 16px;margin:18px 0}
.charter h2{margin:0 0 .3em}.charter a{font-weight:600}
.note{border-left:4px solid var(--warm);padding:8px 12px;background:var(--card);border-radius:0 8px 8px 0;font-size:.9rem}
.faq dt{font-weight:700;margin-top:12px}.faq dd{margin:4px 0 0}
.search{display:flex;gap:8px;flex-wrap:wrap}
.search input{flex:1 1 200px;font:inherit;padding:11px 12px;border:1px solid var(--line);border-radius:10px;background:var(--card);color:var(--ink);min-width:0}
.btn{font:inherit;font-weight:700;padding:11px 16px;border-radius:10px;border:0;background:var(--sea);color:var(--card);cursor:pointer;text-decoration:none;display:inline-block}
.results{list-style:none;padding:0;margin:8px 0 0;min-height:0}.results li{padding:8px 0;border-bottom:1px solid var(--line)}
.ad{min-height:280px;margin:18px 0}
details.month{margin:12px 0}details.month summary{cursor:pointer;font-weight:600;padding:8px 0;color:var(--sea)}
.foot{border-top:1px solid var(--line);padding:20px 0 28px;font-size:.875rem;color:var(--muted)}
.foot nav{display:flex;flex-wrap:wrap;gap:6px 16px;margin:8px 0}
@media (max-width:520px){h1{font-size:1.35rem}.chart text,.chart .lbl{font-size:25px}.list{columns:1}.week .ss{display:none}.grid2{grid-template-columns:1fr 1fr}}
@media print{.top,.foot,.charter,.ad,.search{display:none}}
`.replace(/\n/g, '');
