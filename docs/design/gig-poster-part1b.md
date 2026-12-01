# Gig Poster part 1b: plain Home, Nights, Me in the poster look (design spec for workers)

Approved round-2 design (owner, 2026-11-30, r2 v3) and owner click 2026-12-01 "Paper look everywhere":
every dancer-app screen under the poster shell (flag `GIG_POSTER_ENABLED`) must use the paper look, not dark
cards. S1 (shell, `src/modules/dancer-app/theme/gigPoster.css`) already defines the tokens (`--b-bg`, `--b-ink`,
`--b-mute`, `--b-red`, `--b-stub`, `--b-tint`, `--b-dim`, `--b-ok`) and the fonts. S2/S3 own the stubs and the
after-pay Home. This doc covers the three screens still dark.

## How to port
- Mockup root is `.B`. In the app, scope EVERY rule under `.dancer-app[data-look="poster"]` (the attribute S1 sets),
  never global, never `.B`.
- CSS below is verbatim from the mockup. Copy the rules you use exactly (sizes, weights, colours). px only.
- Poster stays LIGHT in dark mode (owner decision). No dark-mode override.
- Tap targets at least 44px tall in px (phone html font-size is ~13.5px; rem renders small).
- JSX copy: HTML entities (`&mdash;`, `&rsquo;`, `&hellip;`), never raw Unicode punctuation.
- Owner rules kept: NO search on Home; NO "Find a night" button on empty Nights; NO start times on Home;
  calendar link lives only in the top bar (S1).

## What is NOT built in part 1b (no data source today; owner told)
- "Your organisers" list with "Your score" (03): the nights read has no organiser field. Omit the block.
- "Coming up" other-plans titles beyond what Home already reads: use the existing "N more plans" row only.

## Screen map (mockup section -> app)
| Mockup | App screen / state |
|---|---|
| 02 | Home, no `?o=`, an upcoming ticket or Going night |
| 03 | Home, no `?o=`, nothing planned, has history (went > 0) |
| 03B | Home, no `?o=`, nothing planned, no history |
| 05A | Nights tab with nights |
| 05B | Nights tab empty |
| 06 | Me tab |

## CSS (verbatim, mockup lines: nudge, plans rows, empty, dance history, nights, me)
```css
/* nudge */
.B .nudge{margin:16px 16px 0;border-top:3px solid var(--b-ink);border-bottom:3px solid var(--b-ink);padding:12px 0;display:flex;gap:12px;align-items:flex-start}
.B .pct{font-size:38px;font-weight:800;letter-spacing:-.04em;line-height:.9;color:var(--b-red);flex:none}
.B .pct small{display:block;font-size:10.5px;letter-spacing:.08em;color:var(--b-ink);margin-top:4px;text-transform:uppercase}
.B .nudge p{font-size:14.5px;line-height:1.33;font-weight:500}
.B .btn{display:inline-flex;height:46px;align-items:center;justify-content:center;gap:6px;padding:0 18px;background:var(--b-red);color:#fff;font-weight:800;font-size:15px;border-radius:23px;border:2px solid var(--b-red)}
.B .btn.ink{background:var(--b-ink);border-color:var(--b-ink);color:var(--b-bg)}
.B .btn.ghost{background:transparent;color:var(--b-ink);border-color:var(--b-ink)}
.B .btn svg{width:18px;height:18px}
.B .nudge .btn{margin-top:8px}
.B .nudge.slim{align-items:center;padding:8px 0}
.B .nudge.slim .pct{font-size:28px}
.B .nudge.slim p{flex:1;font-size:14px}
.B .nudge.slim a{font-weight:800;font-size:14px;color:var(--b-red);height:44px;display:flex;align-items:center;gap:2px}

/* plans rows */
.B .plans{padding:14px 16px 8px}
.B h3{font-family:Fraunces,serif;font-style:italic;font-weight:500;font-size:19px;margin-bottom:2px}
.B .row{display:flex;align-items:center;gap:10px;min-height:54px;border-bottom:1.5px solid var(--b-ink);width:100%;text-align:left}
.B .row .k{flex:1;font-size:15.5px;font-weight:700;line-height:1.2;min-width:0}
.B .row .k small{display:block;font-size:13px;font-weight:500;color:var(--b-mute)}
.B .row .v{font-size:30px;font-weight:800;letter-spacing:-.04em}
.B .row .ar{width:20px;height:20px}
.B .stars{display:flex}
.B .stars button{width:32px;height:44px;display:grid;place-items:center}
.B .stars svg{width:23px;height:23px;fill:none;stroke:var(--b-ink);stroke-width:2}
.B .stars .on svg{fill:var(--b-red);stroke:var(--b-red)}

/* empty home */
.B .empty{padding:20px 16px 4px}
.B .empty .big{font-size:52px;line-height:.9;font-weight:800;letter-spacing:-.045em}
.B .empty .big span{color:var(--b-red)}
.B .empty p{font-size:15px;font-weight:500;margin-top:10px;max-width:320px}
.B .empty .btn{margin-top:14px;height:52px;font-size:17px;padding:0 22px}
.B .tear{margin:18px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:10px 12px;display:flex;gap:10px;align-items:center;background:rgba(255,250,240,.6)}
.B .tear b{font:800 13px/1.2 "JetBrains Mono",monospace;letter-spacing:.04em;text-transform:uppercase}
.B .tear span{font-size:13.5px;color:var(--b-mute)}

/* dance history */
.B .hist{padding:14px 16px 0}
.B .last{margin-top:8px;border:3px solid var(--b-ink);background:var(--b-stub);box-shadow:5px 5px 0 var(--b-ink);padding:10px 12px}
.B .last small{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--b-mute)}
.B .last .nn{font-size:24px;font-weight:800;letter-spacing:-.03em;line-height:1;margin-top:4px}
.B .last .ww{font-family:Fraunces,serif;font-style:italic;font-weight:700;font-size:16px;margin-top:4px}
.B .last .vv{font-size:13.5px;color:var(--b-mute)}
.B .last .rt{display:flex;align-items:center;gap:6px;margin-top:4px;border-top:2px dashed var(--b-ink);padding-top:2px;font-weight:800;font-size:14px}
.B .tally{display:flex;align-items:flex-end;gap:10px;margin-top:16px;border-bottom:3px solid var(--b-ink);padding-bottom:8px}
.B .tally .bn{font-size:64px;font-weight:800;letter-spacing:-.06em;line-height:.82;color:var(--b-red)}
.B .tally .bl{font-size:24px;font-weight:800;letter-spacing:-.03em;line-height:1}
.B .tally .yr{margin-left:auto;font-family:Fraunces,serif;font-style:italic;font-size:15px;color:var(--b-mute);text-align:right;line-height:1.2}
.B .tally .yr b{font-family:"Bricolage Grotesque";font-style:normal;font-size:22px;color:var(--b-ink);display:block}
.B .orgs{margin-top:12px}
.B .org{display:flex;align-items:center;gap:10px;min-height:52px;border-bottom:1.5px solid var(--b-ink)}
.B .org .oa{width:38px;height:38px;border:2px solid var(--b-ink);border-radius:50%;display:grid;place-items:center;font-weight:800;font-size:12px;background:var(--b-tint);flex:none}
.B .org .k{flex:1;min-width:0;font-size:15px;font-weight:800;line-height:1.15}
.B .org .k small{display:block;font-size:12.5px;font-weight:500;color:var(--b-mute)}
.B .org .x{font:800 13px/1 "JetBrains Mono",monospace;color:var(--b-red)}
.B .wall{margin-top:14px;border:2px solid var(--b-ink);background:var(--b-stub);padding:10px 8px 8px;position:relative}
.B .wall .wh{display:flex;justify-content:space-between;align-items:baseline;padding:0 4px 6px}
.B .wall .wh b{font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase}
.B .wall .wh a{font-size:13px;font-weight:800;color:var(--b-red);height:28px;display:flex;align-items:center}
.B .stmps{display:grid;grid-template-columns:repeat(7,1fr);gap:4px 2px}
.B .sm{aspect-ratio:1;border:2px solid var(--b-red);border-radius:50%;display:grid;place-items:center;align-content:center;color:var(--b-red);text-align:center;line-height:1;font-weight:800;opacity:.88}
.B .sm b{font-size:13px;letter-spacing:-.02em}
.B .sm i{font-style:normal;font-size:7.5px;letter-spacing:.06em;text-transform:uppercase}
.B .sm.ink{border-color:var(--b-ink);color:var(--b-ink);border-radius:4px}
.B .sm.sq{border-radius:4px}
.B .sm.more{border-style:dashed;border-color:var(--b-mute);color:var(--b-mute);opacity:1}
.B .sm.void{border:2px dashed var(--b-dim);opacity:.7}
.B .wall.empty-w p{font-size:14px;font-weight:600;text-align:center;padding:8px 6px 2px}
.B .spot{margin:16px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;display:flex;align-items:center;gap:12px;padding:12px;background:rgba(255,250,240,.5)}
.B .spot .ph{width:54px;height:54px;border:2px dashed var(--b-dim);display:grid;place-items:center;color:var(--b-dim);flex:none}
.B .spot b{font-size:17px;font-weight:800;letter-spacing:-.02em;display:block}
.B .spot span{font-size:13px;color:var(--b-mute)}

/* nights */
.B .ptitle{font-size:44px;font-weight:800;letter-spacing:-.045em;line-height:1;padding:14px 16px 0}
.B .sec{padding:12px 16px 0}
.B .sec h3{display:flex;align-items:baseline;gap:8px;border-bottom:3px solid var(--b-ink);padding-bottom:4px}
.B .sec h3 em{font:800 12px/1 "JetBrains Mono",monospace;font-style:normal;color:var(--b-mute)}
.B .nrow{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1.5px solid var(--b-ink);min-height:68px}
.B .db{width:50px;flex:none;text-align:center;border:2px solid var(--b-ink);border-radius:3px;background:var(--b-stub);line-height:1}
.B .db small{display:block;background:var(--b-ink);color:var(--b-bg);font:800 10px/16px "JetBrains Mono",monospace;letter-spacing:.06em}
.B .db b{display:block;font-size:24px;font-weight:800;letter-spacing:-.03em;padding:3px 0 1px}
.B .db i{display:block;font-style:normal;font-size:10px;font-weight:800;letter-spacing:.06em;padding-bottom:3px;text-transform:uppercase}
.B .past .db{opacity:.7}
.B .nm{flex:1;min-width:0}
.B .nm b{display:block;font-size:15.5px;font-weight:800;line-height:1.15;letter-spacing:-.01em}
.B .nm span{display:block;font-size:13px;color:var(--b-mute);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.B .nm span.tbc{font-style:italic}
.B .st{display:inline-block;font:800 10.5px/1 "JetBrains Mono",monospace;letter-spacing:.06em;text-transform:uppercase;padding:3px 5px;border:2px solid currentColor;border-radius:3px;margin-top:4px;transform:rotate(-1.5deg)}
.B .st.tk{color:var(--b-red)}
.B .st.go{color:var(--b-ink)}
.B .org .ys{color:var(--b-red);font-weight:800}
.B .st.go .gt{width:13px;height:13px;fill:none;stroke:var(--b-red);stroke-width:4;vertical-align:-2px;margin-right:3px}
.B .st.went{color:var(--b-mute)}
.B .qrb{width:52px;height:52px;flex:none;border:2px solid var(--b-ink);border-radius:4px;display:grid;place-items:center;background:var(--b-stub);font:800 10px/1 "JetBrains Mono",monospace;gap:2px;align-content:center}
.B .qrb svg{width:24px;height:24px}
.B .rate{padding:2px 0 6px 60px;border-bottom:1.5px solid var(--b-ink);display:flex;align-items:center;gap:6px;font-size:13px;font-weight:700}
.B .more{height:44px;display:flex;align-items:center;font-weight:800;font-size:14px;gap:4px}

/* me */
.B .card{margin:14px 16px 0;border:3px solid var(--b-ink);background:var(--b-stub);box-shadow:5px 5px 0 var(--b-ink);padding:12px}
.B .card .top{display:flex;gap:12px;align-items:center}
.B .photo{width:72px;height:72px;border:2px solid var(--b-ink);border-radius:4px;flex:none;background:repeating-linear-gradient(135deg,var(--b-tint) 0 6px,var(--b-bg) 6px 12px);display:grid;place-items:center;color:var(--b-mute)}
.B .photo svg{width:30px;height:30px}
.B .card .nmx{font-size:26px;font-weight:800;letter-spacing:-.03em;line-height:1}
.B .card .rc{font-family:Fraunces,serif;font-style:italic;font-size:15px;color:var(--b-mute);margin-top:4px}
.B .meter{margin-top:12px}
.B .meter .l{display:flex;justify-content:space-between;font-size:12px;font-weight:800;letter-spacing:.08em;text-transform:uppercase}
.B .meter .l b{color:var(--b-red);font-size:14px}
.B .bar{height:12px;border:2px solid var(--b-ink);margin-top:4px;background:var(--b-bg)}
.B .bar i{display:block;height:100%;background:var(--b-red)}
.B .card p{font-size:14px;font-weight:500;margin:8px 0 10px}
.B .card .btn{width:100%}
.B .list{padding:6px 16px 0}
.B .list .row{min-height:50px}
.B .row.dis{color:var(--b-dim)}
.B .row.dis small{color:var(--b-mute)}
.B .why{font-size:12.5px;color:var(--b-mute);font-weight:600;display:flex;gap:4px;align-items:center;margin-top:2px}
.B .lock{width:14px;height:14px}
.B .row .ri{width:22px;height:22px;color:var(--b-mute)}
.B .backsite{margin:16px 16px 0;height:48px;border:2px solid var(--b-ink);border-radius:24px;display:flex;align-items:center;justify-content:center;gap:6px;font-weight:800;font-size:15px}
.B .backsite svg{width:16px;height:16px}

```

## Markup (verbatim mockup sections 02, 03, 03B, 05A, 05B, 06)
`data-stars="N"` = the existing rate stars component; `data-qr` = existing QR; `data-tb`/`data-bb` = S1 bars (already built).
```html
<section class="cell">
  <div class="cap"><span class="no">02</span><h2>Home &mdash; normal day, ticket this Friday</h2><p>No stamp; &ldquo;This Friday&rdquo; poster head and the single stub sit on top.</p></div>
  <div class="stage"><div class="scaler"><div class="phone"><div class="B">
    <div data-sb></div><div data-tb="1"></div>
    <div class="scroll">
      <div class="hero">
        <div class="kick">This Friday &middot; in 4 days</div>
        <div class="ename">Sensual Fridays at Salsa Soho</div>
        <div class="when">Friday 4 December</div>
        <div class="where">Salsa Soho, Charing Cross Road, London W1</div>
      </div>
      <div class="stubs">
        <div class="stub"><div class="q"><i data-qr="H3V-9KA"></i></div><div class="t"><div><small>Admit one</small><div class="n">1<span>/</span>1</div><div class="for">for you</div></div><div><small>Door code</small><div class="code">H3V-9KA</div></div></div></div>
      </div>
      <div class="nudge slim"><div class="pct">85%</div><p>Add your dance styles so partners know what you dance.</p><a href="#">Add<svg class="ico" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
      <div class="plans">
        <h3>Coming up</h3>
        <a class="row" href="#"><div class="k">Bachata Sensual Social &amp; Workshop Weekend - Day 2 Party<small>Saturday 5 December &middot; 3 tickets</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="row" href="#"><div class="k">2 more plans<small>See them in Nights</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <div class="row"><div class="k">Rate last night<small>Sensual Fridays &middot; Friday 27 November</small></div><div data-stars="4"></div></div>
        <a class="row" href="#"><div class="v">12</div><div class="k">nights attended</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="row" href="#"><div class="k">Share my page<small>Send dancers your profile link</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5"/></svg></a>
      </div>
    </div>
    <div data-bb="home"></div>
  </div></div></div></div>
</section>

<!-- 3 -->
<section class="cell">
  <div class="cap"><span class="no">03</span><h2>Home &mdash; nothing planned (has history)</h2><p>No search on Home: the top becomes your dance history, then an empty ticket spot. Calendar only via the top-bar link.</p></div>
  <div class="stage"><div class="scaler"><div class="phone"><div class="B">
    <div data-sb></div><div data-tb="1"></div>
    <div class="scroll">
      <div class="hist">
        <div class="kick">Your dance history</div>
        <div class="last">
          <small>Last night you went</small>
          <div class="nn">Sensual Fridays at Salsa Soho</div>
          <div class="ww">Friday 27 November</div>
          <div class="vv">Salsa Soho, London W1</div>
          <div class="rt">Rate it<span class="sp"></span><div data-stars="0"></div></div>
        </div>
        <div class="tally"><div class="bn">14</div><div class="bl">nights<br>out</div><div class="yr"><b>9</b>this year</div></div>
        <div class="orgs">
          <h3>Your organisers</h3>
          <a class="org" href="#"><span class="oa">SS</span><span class="k">Salsa Soho Sensual Fridays<small>Organiser page &middot; <b class="ys">Your score 4.6</b></small></span><span class="x">6&times;</span><svg class="ico ar" viewBox="0 0 24 24" style="width:20px;height:20px"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
          <a class="org" href="#"><span class="oa">BL</span><span class="k">Bachata Lab London<small>Organiser page &middot; <b class="ys">Your score 4.2</b></small></span><span class="x">4&times;</span><svg class="ico ar" viewBox="0 0 24 24" style="width:20px;height:20px"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
          <a class="org" href="#"><span class="oa">RS</span><span class="k">Rooftop Socials<small>Organiser page &middot; <b class="ys">Your score 5.0</b></small></span><span class="x">2&times;</span><svg class="ico ar" viewBox="0 0 24 24" style="width:20px;height:20px"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        </div>
        <div class="wall" aria-label="Stamps: one per night attended">
          <div class="wh"><b>Stamps</b><a href="#">See all 14</a></div>
          <div class="stmps">
            <span class="sm" style="transform:rotate(-8deg)"><b>27</b><i>Nov</i></span>
            <span class="sm ink" style="transform:rotate(5deg)"><b>21</b><i>Nov</i></span>
            <span class="sm" style="transform:rotate(-3deg)"><b>13</b><i>Nov</i></span>
            <span class="sm sq" style="transform:rotate(7deg)"><b>7</b><i>Nov</i></span>
            <span class="sm" style="transform:rotate(-6deg)"><b>31</b><i>Oct</i></span>
            <span class="sm ink" style="transform:rotate(2deg)"><b>24</b><i>Oct</i></span>
            <span class="sm" style="transform:rotate(-10deg)"><b>17</b><i>Oct</i></span>
            <span class="sm sq" style="transform:rotate(4deg)"><b>3</b><i>Oct</i></span>
            <span class="sm" style="transform:rotate(-4deg)"><b>19</b><i>Sep</i></span>
            <span class="sm ink" style="transform:rotate(9deg)"><b>5</b><i>Sep</i></span>
            <span class="sm" style="transform:rotate(-7deg)"><b>22</b><i>Aug</i></span>
            <span class="sm sq" style="transform:rotate(3deg)"><b>12</b><i>Jul</i></span>
            <span class="sm" style="transform:rotate(-5deg)"><b>14</b><i>Jun</i></span>
            <span class="sm more"><b>+1</b><i>more</i></span>
          </div>
        </div>
      </div>
      <div class="spot"><div class="ph"><svg class="ico" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div><div><b>Your next ticket lands here</b><span>Buy one on the calendar and its QR shows up on this spot.</span></div></div>
      <div class="nudge slim"><div class="pct">85%</div><p>Add your dance styles so partners know what you dance.</p><a href="#">Add<svg class="ico" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a></div>
      <div class="plans">
        <a class="row" href="#"><div class="k">Share my page<small>Send dancers your profile link</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5"/></svg></a>
      </div>
    </div>
    <div data-bb="home"></div>
  </div></div></div></div>
</section>

<!-- 3B -->
<section class="cell">
  <div class="cap"><span class="no">03B</span><h2>Home &mdash; brand new dancer</h2><p>No history, nothing planned: empty stamp outlines and an empty ticket spot. No search.</p></div>
  <div class="stage"><div class="scaler"><div class="phone"><div class="B">
    <div data-sb></div><div data-tb="0"></div>
    <div class="scroll">
      <div class="hist">
        <div class="kick">Your dance history</div>
        <div class="tally" style="margin-top:8px"><div class="bn" style="color:var(--b-dim)">0</div><div class="bl">nights<br>out</div><div class="yr"><b>0</b>this year</div></div>
        <div class="wall empty-w" aria-label="No stamps yet">
          <div class="wh"><b>Stamps</b></div>
          <div class="stmps">
            <span class="sm void" style="transform:rotate(-6deg)"></span><span class="sm void sq" style="transform:rotate(4deg)"></span><span class="sm void" style="transform:rotate(-2deg)"></span><span class="sm void" style="transform:rotate(7deg)"></span><span class="sm void sq" style="transform:rotate(-5deg)"></span><span class="sm void" style="transform:rotate(3deg)"></span><span class="sm void" style="transform:rotate(-8deg)"></span>
          </div>
          <p>Your first night out will show here.</p>
        </div>
      </div>
      <div class="spot"><div class="ph"><svg class="ico" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg></div><div><b>Your next ticket lands here</b><span>Buy one on the calendar and its QR shows up on this spot.</span></div></div>
      <div class="nudge"><div class="pct">20%<small>Profile</small></div><div><p>This is your Home &mdash; your tickets stay here. Finish your profile so dancers know who you are.</p><a class="btn" href="#">Finish profile</a></div></div>
      <div class="plans">
        <a class="row" href="#"><div class="k">Preview my page<small>How dancers see you</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
      </div>
    </div>
    <div data-bb="home"></div>
  </div></div></div></div>
</section>

<!-- 4A -->
<section class="cell">
  <div class="cap"><span class="no">05A</span><h2>Nights tab</h2><p>Upcoming and Past on one list; QR button only on ticketed upcoming nights; rate the latest past night.</p></div>
  <div class="stage"><div class="scaler"><div class="phone"><div class="B">
    <div data-sb></div><div data-tb="1"></div>
    <div class="scroll">
      <div class="ptitle">Nights</div>
      <div class="sec">
        <h3>Upcoming nights <em>4</em></h3>
        <div class="nrow"><div class="db"><small>FRI</small><b>4</b><i>Dec</i></div><div class="nm"><b>Sensual Fridays at Salsa Soho</b><span>Salsa Soho, London W1</span><em class="st tk">Ticket</em></div><button class="qrb" aria-label="Show ticket QR"><svg class="ico" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/></svg>QR</button></div>
        <div class="nrow"><div class="db"><small>SAT</small><b>5</b><i>Dec</i></div><div class="nm"><b>Bachata Sensual Social &amp; Workshop Weekend - Day 2 Party</b><span>Bar Salsa! Temple, London WC2</span><em class="st tk">3 tickets</em></div><button class="qrb" aria-label="Show 3 ticket QRs"><svg class="ico" viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/></svg>QR</button></div>
        <div class="nrow"><div class="db"><small>THU</small><b>10</b><i>Dec</i></div><div class="nm"><b>Bachata Lab Social</b><span class="tbc">Place to be confirmed</span><em class="st go"><svg class="gt" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6"/></svg>Going</em></div></div>
        <div class="nrow"><div class="db"><small>SAT</small><b>19</b><i>Dec</i></div><div class="nm"><b>Christmas Kizomba &amp; Bachata Ball</b><span>The Grand Hall, Manchester</span><em class="st go"><svg class="gt" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6"/></svg>Going</em></div></div>
      </div>
      <div class="sec past">
        <h3>Past nights <em>12</em></h3>
        <div class="nrow" style="border-bottom:0"><div class="db"><small>FRI</small><b>27</b><i>Nov</i></div><div class="nm"><b>Sensual Fridays at Salsa Soho</b><span>Salsa Soho, London W1</span><em class="st went">Went</em></div></div>
        <div class="rate">How was it?<div data-stars="4"></div></div>
        <div class="nrow"><div class="db"><small>SAT</small><b>21</b><i>Nov</i></div><div class="nm"><b>Bachata Rooftop Social</b><span>Skylight, London E1</span><em class="st went">Went</em></div></div>
        <div class="nrow"><div class="db"><small>FRI</small><b>13</b><i>Nov</i></div><div class="nm"><b>Sensual Fridays at Salsa Soho</b><span>Salsa Soho, London W1</span><em class="st went">Went</em></div></div>
        <a class="more" href="#">Show 9 older nights <svg class="ico" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="m6 9 6 6 6-6"/></svg></a>
      </div>
    </div>
    <div data-bb="nights"></div>
  </div></div></div></div>
</section>

<!-- 5B -->
<section class="cell">
  <div class="cap"><span class="no">05B</span><h2>Nights tab &mdash; empty</h2><p>Says what the list is for and how to fill it.</p></div>
  <div class="stage"><div class="scaler"><div class="phone short"><div class="B">
    <div data-sb></div><div data-tb="0"></div>
    <div class="scroll">
      <div class="ptitle">Nights</div>
      <div class="empty" style="padding-top:12px">
        <div class="big" style="font-size:40px">No nights <span>yet.</span></div>
        <p>Buy a ticket or tap &ldquo;Going&rdquo; on any night on the calendar and it shows up here &mdash; upcoming at the top, past ones below.</p>
      </div>
    </div>
    <div data-bb="nights"></div>
  </div></div></div></div>
</section>

<!-- 6 -->
<section class="cell">
  <div class="cap"><span class="no">06</span><h2>Me tab</h2><p>Profile card with strength bar and one next step; hidden page is disabled with its reason.</p></div>
  <div class="stage"><div class="scaler"><div class="phone"><div class="B">
    <div data-sb></div><div data-tb="1"></div>
    <div class="scroll">
      <div class="card">
        <div class="top">
          <div class="photo" aria-label="No photo yet"><svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg></div>
          <div><div class="nmx">Sofia Reyes</div><div class="rc">Dancer &middot; London</div></div>
        </div>
        <div class="meter"><div class="l"><span>Profile strength</span><b>60%</b></div><div class="bar"><i style="width:60%"></i></div></div>
        <p>Next step: add a photo so people recognise you at socials.</p>
        <a class="btn" href="#">Add a photo</a>
      </div>
      <div class="list">
        <a class="row" href="#"><div class="k">Edit my profile</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <button class="row dis" disabled aria-disabled="true"><div class="k">See my public page<div class="why"><svg class="ico lock" viewBox="0 0 24 24"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>Your page is hidden. Turn it on in Account.</div></div></button>
      </div>
      <div class="list" style="padding-top:12px">
        <h3>Settings</h3>
        <a class="row" href="#"><div class="k">Account<small>Email, password, page visibility</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="row" href="#"><div class="k">Areas<small>London, Manchester</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="row" href="#"><div class="k">Switch to organiser</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg></a>
        <a class="row" href="#"><div class="k">Feedback</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="row" href="#"><div class="k">Help</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg></a>
        <a class="row" href="#"><div class="k">Add to my phone&rsquo;s home screen<small>Open your tickets in one tap</small></div><svg class="ico ar" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg></a>
        <a class="row" href="#"><div class="k">Terms</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg></a>
        <a class="row" href="#"><div class="k">Privacy</div><svg class="ico ar" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg></a>
      </div>
      <a class="backsite" href="#">Back to the Bachata Calendar website <svg class="ico" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg></a>
    </div>
    <div data-bb="me"></div>
  </div></div></div></div>
</section>

<!-- 7A -->
```
