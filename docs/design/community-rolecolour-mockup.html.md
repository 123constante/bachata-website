<title>Community role colours</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root {
  --ink: #0A080B; --ink-2: #15110e; --cream: #E9DFC6; --muted: #A99C88; --line: rgba(255,166,0,.25);
  --dancer: #FFA600; --teal: #2EE6D0; --violet: #B48CFF; --pink: #FF6FA5; --white: #E9DFC6;
  color-scheme: dark;
}
/* single dark look on purpose: it mirrors the live Meet the Community page */
body { background: var(--ink); color: var(--cream); font-family: system-ui, -apple-system, "Segoe UI", sans-serif; }
.wrap { max-width: 430px; margin: 0 auto; padding-block: 18px 40px;
  padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); }
h1 { font-size: 22px; margin: 0 0 6px; color: #fff; }
.intro { font-size: 14px; color: var(--muted); margin: 0 0 18px; line-height: 1.45; }
.opt { margin: 0 0 28px; }
.opt h2 { font-size: 16px; margin: 0 0 4px; color: var(--dancer); }
.opt p { font-size: 13px; color: var(--muted); margin: 0 0 8px; line-height: 1.4; }
.tag { display: inline-block; font-size: 11px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase;
  border: 1px solid var(--dancer); color: var(--dancer); border-radius: 999px; padding: 2px 8px; margin-left: 6px; vertical-align: middle; }
.grid { display: grid; grid-template-columns: repeat(4, minmax(0,1fr)); gap: 6px; border-top: 1px solid var(--line); padding-top: 8px; }
.card { display: flex; flex-direction: column; align-items: center; padding: 8px 3px; min-width: 0; text-align: center; }
.ph { position: relative; width: 68px; height: 68px; border-radius: 50%; display: grid; place-items: center; flex: none;
  background: radial-gradient(circle at 50% 30%, #3a2a0c, #0d0a06); box-shadow: 0 0 16px rgba(255,166,0,.22);
  font-size: 26px; font-weight: 800; color: var(--dancer); margin-bottom: 7px; }
.ph::after { content: ""; position: absolute; inset: -4px; border-radius: 50%; pointer-events: none;
  background: conic-gradient(#FFA600, transparent 28%, transparent 48%, #FFD58A 62%, transparent 80%, #FFA600);
  -webkit-mask: radial-gradient(farthest-side, #0000 calc(100% - 3.5px), #000 calc(100% - 3px));
  mask: radial-gradient(farthest-side, #0000 calc(100% - 3.5px), #000 calc(100% - 3px)); }
.nm { width: 100%; font-size: 12px; line-height: 1.2; font-weight: 600; color: var(--cream); overflow-wrap: anywhere; }
.rl { width: 100%; margin-top: 3px; font-size: 10px; line-height: 1.3; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; }
.rl .d { color: var(--dancer); } .rl .t { color: var(--teal); } .rl .j { color: var(--violet); } .rl .o { color: var(--pink); }
.rl .x { color: var(--muted); }
/* variant B: every non-dancer role in teal */
.vb .t, .vb .j, .vb .o { color: var(--teal); }
/* variant C: every non-dancer role in cream */
.vc .t, .vc .j, .vc .o { color: var(--white); }
/* name shimmer on dancer-only cells: a soft light passes over the name now and then */
.dn .nm { background: linear-gradient(100deg, var(--cream) 40%, #fff 50%, var(--cream) 60%) 0 0 / 250% 100%;
  -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; color: transparent; }
@media (prefers-reduced-motion: no-preference) {
  .ph::after { animation: spin 8s linear infinite; }
  .dn .nm { animation: shim 5s ease-in-out infinite; }
  .card:nth-child(4n+2) .ph::after { animation-delay: -1.2s; } .card:nth-child(4n+3) .ph::after { animation-delay: -2.5s; } .card:nth-child(4n) .ph::after { animation-delay: -3.7s; }
  .card:nth-child(3n+2).dn .nm { animation-delay: -1.7s; } .card:nth-child(3n).dn .nm { animation-delay: -3.3s; }
}
@keyframes spin { to { rotate: 360deg; } }
@keyframes shim { 0%, 55% { background-position: 100% 0; } 100% { background-position: 0 0; } }
.note { font-size: 12px; color: var(--muted); border-left: 2px solid var(--line); padding-left: 10px; margin-top: 10px; line-height: 1.4; }
</style>
<div class="wrap">
  <h1>Role colours and dancer shine</h1>
  <p class="intro">Same 12 real names three ways. Photo circles are letters here only because the real photos stay exactly as they are. Dancers are orange with a soft light sweeping over the name.</p>

  <section class="opt">
    <h2>A. One colour per role <span class="tag">recommended</span></h2>
    <p>Dancer orange, Teacher teal, DJ violet, Organiser pink. A mixed person shows each word in its own colour.</p>
    <div class="grid" id="ga"></div>
  </section>
  <section class="opt vb">
    <h2>B. Dancer orange, all others teal</h2>
    <p>Two colours only. Calmer.</p>
    <div class="grid" id="gb"></div>
  </section>
  <section class="opt vc">
    <h2>C. Dancer orange, others cream</h2>
    <p>No new colour on the page. Safest, least playful.</p>
    <div class="grid" id="gc"></div>
  </section>
  <p class="note">Shimmer shows only on dancer-only names, a few seconds apart, never together. It is off when the phone has reduced motion on.</p>
</div>
<script>
var P = [
  ['Adie','d'],['Alex Boneva','t'],['Alexander Gogoladze','t'],['Alfredo & Andrea','t'],
  ['Ana Hernando','d'],['Ana Galenda','jt'],['Anika','d'],['Daniel Carbonero','jt'],
  ['Ben','d'],['DJ Lolo','j'],['Tropicana','o'],['Cheri','d']
];
var L = { d: ['Dancer','d'], t: ['Teacher','t'], j: ['DJ','j'], o: ['Organiser','o'] };
function cell(p) {
  var name = p[0], k = p[1], only = k === 'd';
  var line = k.split('').map(function (c) { return '<span class="' + L[c][1] + '">' + L[c][0] + '</span>'; }).join('<span class="x"> &middot; </span>');
  return '<div class="card' + (only ? ' dn' : '') + '"><div class="ph">' + name.charAt(0) + '</div><div class="nm">' + name.replace('&', '&amp;') + '</div><div class="rl">' + line + '</div></div>';
}
['ga', 'gb', 'gc'].forEach(function (id) { document.getElementById(id).innerHTML = P.map(cell).join(''); });
</script>
