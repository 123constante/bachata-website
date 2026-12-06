<!-- Mockup reference for BRIEF-nav-c4-website.md. Worker: write INVENTORY.md first (every field, state, option, file:line, GAPs) and end it with a coverage count before building. -->
<title>Bottom Bar Mockup</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* Layout: two phone-width bars stacked, Before then After, values copied from NavV3Bar.tsx. Single dark look, same as the live site. */
:root{--bg:#000;--fg:#f3ead2;--muted:#9a9a9a;--panel:#161616;--line:#2c2c2c;--accent:#f97316;--wa:#25D366;color-scheme:dark}
body{background:var(--bg);color:var(--fg);margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px));padding-block:20px}
.wrap{max-width:420px;margin:0 auto;display:flex;flex-direction:column;gap:22px}
h1{font-size:18px;margin:0;line-height:1.25;text-wrap:balance}
h2{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin:0 0 8px}
p{font-size:14px;line-height:1.45;margin:0;color:var(--fg)}
.phone{background:#000;border:1px solid var(--line);border-radius:10px;overflow:hidden}
.logo{display:flex;align-items:center;justify-content:center;height:48px;font-weight:800;color:#f3ead2;font-size:17px;letter-spacing:.01em}
.line{height:2px;background:linear-gradient(90deg,transparent,var(--accent),transparent)}
nav{display:flex;align-items:center;justify-content:space-between;height:66px;padding:0 10px 6px}
.nv3-btn{width:54px;height:58px;flex:none;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:8px;color:var(--fg);text-decoration:none;background:none;border:0;padding:0}
.nv3-btn b{font-size:11px;font-weight:700;letter-spacing:.01em;color:var(--fg);line-height:1}
.nv3-btn i{font-style:normal;font-size:24px;line-height:1;display:block;animation:nv3-bob 1.1s ease-in-out infinite}
.nv3-btn.nv3-d1 i{animation-delay:.18s}.nv3-btn.nv3-d2 i{animation-delay:.36s}.nv3-btn.nv3-d3 i{animation-delay:.54s}
.nv3-btn.nv3-st i{animation:none;height:24px;display:grid;place-items:center}
.nv3-btn.nv3-st svg{width:23px;height:23px;stroke-width:2;stroke-linecap:round;fill:none;stroke:currentColor}
.nv3-btn.nv3-st,.nv3-btn.nv3-st b{color:var(--muted)}
.nv3-btn.nv3-wa i{height:24px;display:grid;place-items:center}
.nv3-btn.nv3-wa svg{width:24px;height:24px;fill:var(--wa)}
@keyframes nv3-bob{0%,100%{transform:translateY(0)}35%{transform:translateY(-5px)}60%{transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){.nv3-btn i{animation:none}}
.toprow{justify-content:space-between;padding:0 6px}
.nv3-top{width:44px;height:44px;display:grid;place-items:center;color:var(--muted)}
.nv3-top svg{width:23px;height:23px;stroke-width:2;stroke-linecap:round;fill:none;stroke:currentColor}
nav.four{padding:0 24px 6px}
/* C4: layout pass. Logo row 44px so header = 44+66+2+2 = 114px (C2 was 118). Four equal columns so "Community" (about 58px wide at 11px bold) fits; C2 slot was 54px. */
.logo.r44{height:44px}
.logo.cream .nv3-top{color:var(--fg)}
nav.eq{padding:0 12px 6px;gap:0}
nav.eq .nv3-btn{flex:1 1 0;width:auto;min-width:0}
.nv3-btn.nv3-wa svg use{fill:var(--wa)}
.optgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.opt{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:8px 0;display:flex;flex-direction:column;align-items:center;gap:4px}.opt .nv3-btn{width:auto}.opt em{font-style:normal;font-size:12px;color:var(--muted)}
.note{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;display:flex;flex-direction:column;gap:6px}
.note li{font-size:14px;line-height:1.45}
ul{margin:0;padding-left:18px}
</style>

<svg width="0" height="0" style="position:absolute" aria-hidden="true"><symbol id="wa" viewBox="0 0 24 24"><path d="M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 0 1 8.413 3.488 11.824 11.824 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 0 0 1.51 5.26l-.999 3.648 3.978-1.207zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z" fill="#25D366"/></symbol></svg>
<div class="wrap">
<h1>Bottom bar: Raffles and Community replace Tickets and Map</h1>

<section>
<h2>Now</h2>
<div class="phone">
<div class="logo">Bachata Calendar</div>
<nav>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></i><b>Search</b></span>
<span class="nv3-btn"><i>&#x1F39F;&#xFE0F;</i><b>Tickets</b></span>
<span class="nv3-btn nv3-d1"><i>&#x1F5FA;&#xFE0F;</i><b>Map</b></span>
<span class="nv3-btn nv3-d2"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></i><b>Profile</b></span>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></i><b>Menu</b></span>
</nav>
<div class="line"></div>
</div>
</section>

<section>
<h2>After</h2>
<div class="phone">
<div class="logo">Bachata Calendar</div>
<nav>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></i><b>Search</b></span>
<span class="nv3-btn"><i>&#x1F381;</i><b>Raffles</b></span>
<span class="nv3-btn nv3-wa nv3-d1"><i><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M.057 24l1.687-6.163a11.867 11.867 0 0 1-1.587-5.946C.16 5.335 5.495 0 12.05 0a11.817 11.817 0 0 1 8.413 3.488 11.824 11.824 0 0 1 3.48 8.414c-.003 6.557-5.338 11.892-11.893 11.892a11.9 11.9 0 0 1-5.688-1.448L.057 24zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884a9.86 9.86 0 0 0 1.51 5.26l-.999 3.648 3.978-1.207zm11.387-5.464c-.074-.124-.272-.198-.57-.347-.297-.149-1.758-.868-2.031-.967-.272-.099-.47-.149-.669.149-.198.297-.768.967-.941 1.165-.173.198-.347.223-.644.074-.297-.149-1.255-.462-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.297-.347.446-.521.151-.172.2-.296.3-.495.099-.198.05-.372-.025-.521-.075-.148-.669-1.612-.916-2.207-.242-.579-.487-.501-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.263.489 1.694.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.695.248-1.29.173-1.414z"/></svg></i><b>Community</b></span>
<span class="nv3-btn nv3-d2"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></i><b>Profile</b></span>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></i><b>Menu</b></span>
</nav>
<div class="line"></div>
</div>
</section>

<section>
<h2>After, version B (Search left, Menu right in the top row)</h2>
<div class="phone">
<div class="logo toprow">
<span class="nv3-top" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span>
<span>Bachata Calendar</span>
<span class="nv3-top" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span>
</div>
<nav class="four">
<span class="nv3-btn"><i>&#x1F381;</i><b>Raffles</b></span>
<span class="nv3-btn nv3-wa nv3-d1"><i><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#wa"/></svg></i><b>Community</b></span>
<span class="nv3-btn nv3-d2"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-st"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></i><b>Profile</b></span>
</nav>
<div class="line"></div>
</div>
</section>
<section>
<h2>After, version C1 (same as B, Profile emoji 🙋)</h2>
<div class="phone">
<div class="logo toprow">
<span class="nv3-top" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span>
<span>Bachata Calendar</span>
<span class="nv3-top" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span>
</div>
<nav class="four">
<span class="nv3-btn"><i>&#x1F381;</i><b>Raffles</b></span>
<span class="nv3-btn nv3-wa nv3-d1"><i><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#wa"/></svg></i><b>Community</b></span>
<span class="nv3-btn nv3-d2"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-d3"><i>🙋</i><b>Profile</b></span>
</nav>
<div class="line"></div>
</div>
</section>
<section>
<h2>After, version C2 (same as B, Profile emoji 😎)</h2>
<div class="phone">
<div class="logo toprow">
<span class="nv3-top" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span>
<span>Bachata Calendar</span>
<span class="nv3-top" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span>
</div>
<nav class="four">
<span class="nv3-btn"><i>&#x1F381;</i><b>Raffles</b></span>
<span class="nv3-btn nv3-wa nv3-d1"><i><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#wa"/></svg></i><b>Community</b></span>
<span class="nv3-btn nv3-d2"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-d3"><i>😎</i><b>Profile</b></span>
</nav>
<div class="line"></div>
</div>
</section>
<section>
<h2>After, version C4 (C2 after layout pass: sizes, order)</h2>
<div class="phone">
<div class="logo toprow r44 cream">
<span class="nv3-top" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span>
<span>Bachata Calendar</span>
<span class="nv3-top" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span>
</div>
<nav class="four eq">
<span class="nv3-btn"><i>&#x1F381;</i><b>Raffles</b></span>
<span class="nv3-btn nv3-d1"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-wa nv3-d2"><i><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#wa"/></svg></i><b>Community</b></span>
<span class="nv3-btn nv3-d3"><i>😎</i><b>Profile</b></span>
</nav>
<div class="line"></div>
</div>
</section>
<div class="note">
<h2 style="margin:0">C4 changes from C2</h2>
<ul>
<li>Size: each bottom button is now a quarter of the row (about 85 x 58px, was 54 x 58), so "Community" no longer overflows its slot and the tap area is bigger.</li>
<li>Size: top logo row 44px (was 48px), so the header is 114px as on the live site (C2 measured 118px).</li>
<li>Order: Raffles, Dancers, Community, Profile. The two pages on our site sit together, the outside link sits next to Profile, Profile stays far right where the thumb rests.</li>
<li>Position: Search left and Menu right stay in the top corners as you asked. They stay 44px tap boxes.</li>
<li>Colour: Search and Menu icons are now cream (#f3ead2, same as the labels), not grey, so they do not look switched off. Compare with C2 above.</li>
</ul>
</div>
<section>
<h2>After, version C3 (same as B, Profile emoji 🪪)</h2>
<div class="phone">
<div class="logo toprow">
<span class="nv3-top" aria-label="Search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg></span>
<span>Bachata Calendar</span>
<span class="nv3-top" aria-label="Menu"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></span>
</div>
<nav class="four">
<span class="nv3-btn"><i>&#x1F381;</i><b>Raffles</b></span>
<span class="nv3-btn nv3-wa nv3-d1"><i><svg viewBox="0 0 24 24" aria-hidden="true"><use href="#wa"/></svg></i><b>Community</b></span>
<span class="nv3-btn nv3-d2"><i>&#x1F483;</i><b>Dancers</b></span>
<span class="nv3-btn nv3-d3"><i>🪪</i><b>Profile</b></span>
</nav>
<div class="line"></div>
</div>
</section>

<section>
<h2>Profile emoji options (numbered)</h2>
<div class="optgrid"><div class="opt"><span class="nv3-btn nv3-d3"><i>🙋</i><b>Profile</b></span><em>1</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>😎</i><b>Profile</b></span><em>2</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🪪</i><b>Profile</b></span><em>3</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>😊</i><b>Profile</b></span><em>4</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🥳</i><b>Profile</b></span><em>5</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🕺</i><b>Profile</b></span><em>6</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🧑</i><b>Profile</b></span><em>7</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>👤</i><b>Profile</b></span><em>8</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>👾</i><b>Profile</b></span><em>9</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🌟</i><b>Profile</b></span><em>10</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🎭</i><b>Profile</b></span><em>11</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>👑</i><b>Profile</b></span><em>12</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🤗</i><b>Profile</b></span><em>13</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>😈</i><b>Profile</b></span><em>14</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🧡</i><b>Profile</b></span><em>15</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🎧</i><b>Profile</b></span><em>16</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🌹</i><b>Profile</b></span><em>17</em></div><div class="opt"><span class="nv3-btn nv3-d3"><i>🔥</i><b>Profile</b></span><em>18</em></div></div>
</section>
<div class="note">
<h2 style="margin:0">What each tap does</h2>
<ul>
<li>Raffles opens the Raffles page (/raffles).</li>
<li>Community opens the WhatsApp group in a new tab.</li>
<li>Map has no button in the bar. Its link stays on the landing page.</li>
<li>Tickets has no button in the bar. Your tickets stay in Profile.</li>
<li>Version B: Search and Menu move to the top row as icon-only 44px buttons (the word labels go, they keep their accessible names). The bottom row then has four buttons with more room, which also helps the long "Community" label.</li>
<li>Everything else, sizes and wiggle, is unchanged.</li>
</ul>
</div>
<p>"Community" is the longest label in the bar and is close to the 54px slot width. I will check it on a real phone before release.</p>
</div>
