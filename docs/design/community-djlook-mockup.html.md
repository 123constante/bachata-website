<!-- Reference mockup for docs/briefs/build-community-page.md. Worker: write INVENTORY.md first (every field, state and option, file:line cited, GAPs listed) BEFORE building, and end with a coverage count. -->


<title>Community DJ Look</title>
<meta name="claude:viewport-fit-sides" content="cover">
<!--
  community-r4d.html - MOCKUP ONLY. No app code reads this file.
  Round 4, pill idea D: Footer Browse-all pills. Built on R3-A (ONE grid, 4 columns,
  everyone mixed, role label on each card). Only additions: an "Explore more" block
  after the grid with three wide gold-outlined pills, and a small "Jump to browse"
  link under the two buttons that scrolls to it.
  Look copied from /raffles (src/pages/Raffles.css): near-black, gold glow, gold buttons.
  Self-contained: inline CSS and JS, system fonts, no external scripts. ASCII only.
-->
<style>
  :root {
    --gold: #FFA600;
    --gold-lt: #f7e08a;
    --gold-dk: #b38a4e;
    --ink: #0a0a0b;
    --ink-2: #141417;
    --line: rgba(245, 213, 99, 0.16);
    --ring: rgba(245, 213, 99, 0.35);
    --cream: #e9dfc6;
    --muted: #9a917c;
  }
  * { box-sizing: border-box; }
  html, body { margin: 0; height: 100%; }
  body {
    background: #2b2c30;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    font-size: 14px;
    color: var(--cream);
    display: flex;
    align-items: center;
    justify-content: center;
    overflow-x: hidden;
    -webkit-text-size-adjust: 100%;
  }
  a { color: inherit; text-decoration: none; }
  button, select { font-family: inherit; }

  /* ---------- phone frame: 390 x 844 ---------- */
  .frame {
    position: relative;
    width: 390px;
    max-width: 100%;
    height: 844px;
    max-height: 100%;
    overflow-x: hidden;
    overflow-y: auto;
    -webkit-overflow-scrolling: touch;
    /* a scroll box paints its background on the box, so the glow stays put */
    background:
      #0A080B;
    border-radius: 22px;
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.08), 0 24px 60px rgba(0, 0, 0, 0.55);
  }
  @media (max-width: 430px) {
    body { background: #0a0a0b; display: block; }
    .frame { width: 100%; height: 100%; border-radius: 0; box-shadow: none; }
  }

  /* ---------- site header ---------- */
  .hdr {
    position: sticky;
    top: 0;
    z-index: 5;
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 48px;
    padding: 0 6px 0 12px;
    background: rgba(10, 10, 11, 0.92);
    border-bottom: 1px solid var(--line);
  }
  .logo { display: flex; align-items: center; gap: 8px; min-height: 44px; }
  .logo-mark {
    width: 26px; height: 26px; border-radius: 7px;
    display: grid; place-items: center;
    font-size: 13px; font-weight: 800; color: var(--ink);
    background: linear-gradient(180deg, var(--gold-lt), var(--gold) 55%, var(--gold-dk));
  }
  .logo-text { font-size: 15px; font-weight: 800; color: var(--gold); letter-spacing: 0.01em; }
  .hdr-btns { display: flex; }
  .icon-btn {
    width: 44px; height: 44px;
    display: grid; place-items: center;
    background: none; border: 0; padding: 0; border-radius: 10px;
    color: var(--gold); cursor: pointer;
  }
  .icon-btn:active { background: rgba(245, 213, 99, 0.12); }

  /* ---------- title block ---------- */
  .wrap { padding: 12px 12px 40px; }
  .kicker {
    font-size: 11px; letter-spacing: 0.26em; text-transform: uppercase;
    color: var(--gold); text-align: center; margin: 0 0 4px;
  }
  h1 {
    margin: 0 0 12px; text-align: center;
    font-size: 26px; line-height: 1.15; font-weight: 800; color: var(--gold);
  }


  /* ---------- DJ-page hero (PageHero, gradientPalette dj): emoji, white + orange title ---------- */
  .hero { position: relative; text-align: center; padding: 14px 0 14px; overflow: hidden; }
  .hero .ic { position: absolute; color: rgba(255,166,0,.2); font-size: 34px; pointer-events: none; }
  .hero .emoji { font-size: 72px; line-height: 1.1; display: block; margin: 0 0 6px; position: relative; filter: grayscale(.15); }
  .hero h1.dj { font-size: 40px; font-weight: 900; letter-spacing: -.02em; line-height: 1.05; margin: 0 0 14px; color: #fff; position: relative; }
  .hero h1.dj b { color: #FFA600; font-weight: 900; }


  /* ---------- drawn disco ball, three motion options (mockup picker) ---------- */
  .ballwrap { position: relative; height: 112px; display: grid; place-items: start center; margin: 0 0 4px; }
  .string { position: absolute; top: -14px; left: 50%; width: 1px; height: 26px; background: rgba(255,255,255,.35); display: none; }
  .ball { position: relative; width: 84px; height: 84px; border-radius: 50%; margin-top: 12px; overflow: hidden;
    box-shadow: 0 0 28px rgba(255,255,255,.18), inset -10px -12px 22px rgba(0,0,0,.55);
    background:
      radial-gradient(circle at 30% 26%, rgba(255,255,255,.95) 0, rgba(255,255,255,0) 22%),
      linear-gradient(100deg, transparent 32%, rgba(255,255,255,.5) 46%, transparent 60%),
      repeating-linear-gradient(90deg, rgba(10,8,11,.55) 0 1px, transparent 1px 12px),
      repeating-linear-gradient(0deg, rgba(10,8,11,.55) 0 1px, transparent 1px 12px),
      radial-gradient(circle at 40% 36%, #f1f4f8, #9aa3b3 55%, #4b5363 100%);
    background-size: auto, 220% 100%, 12px 12px, 12px 12px, auto; }
  .tw { position: absolute; color: #FFD58A; font-size: 12px; opacity: .0; }
  .mpick { display: flex; gap: 6px; justify-content: center; margin: 0 0 6px; }
  .mpick button { font: inherit; font-size: 11px; font-weight: 700; color: #FFA600; background: transparent;
    border: 1px solid rgba(255,166,0,.5); border-radius: 999px; padding: 6px 10px; min-height: 30px; cursor: pointer; }
  .mpick button[aria-pressed="true"] { background: #FFA600; color: #150B00; }
  @media (prefers-reduced-motion: no-preference) {
    .ball { animation: ball-shine 2.6s linear infinite, ball-tiles 4s linear infinite; }
    .tw { animation: tw 2.2s ease-in-out infinite; }
    .tw:nth-of-type(2) { animation-delay: -.7s; } .tw:nth-of-type(3) { animation-delay: -1.4s; } .tw:nth-of-type(4) { animation-delay: -1.9s; }
    [data-m="bounce"] .ballwrap { animation: ball-bounce 2.8s ease-in-out infinite; }
    [data-m="swing"] .string { display: block; }
    [data-m="swing"] .ballwrap { transform-origin: 50% -14px; animation: ball-swing 3.2s ease-in-out infinite; }
    [data-m="swing"] .ball { animation-duration: 2.6s, 6s; }
  }
  @keyframes ball-shine { to { background-position: 0 0, -220% 0, 0 0, 0 0, 0 0; } }
  @keyframes ball-tiles { from { background-position: 0 0, 0 0, 0 0, 0 0, 0 0; } to { background-position: 0 0, 0 0, -24px 0, 0 0, 0 0; } }
  @keyframes tw { 0%,100% { opacity: 0; transform: scale(.4); } 50% { opacity: 1; transform: scale(1.1); } }
  @keyframes ball-bounce { 0%,100% { transform: translateY(0); } 50% { transform: scale(1.04) translateY(-8px); } }
  @keyframes ball-swing { 0%,100% { transform: rotate(-13deg); } 50% { transform: rotate(13deg); } }

  /* ---------- two buttons ---------- */
  .ctas { display: grid; grid-template-columns: 1fr; gap: 8px; margin-bottom: 10px; }
  .btn-or { color: #150B00; background: #FFA600; min-height: 52px; font-size: 16px; box-shadow: 0 0 22px rgba(255,166,0,.3); }
  .hero h1.dj { margin-bottom: 6px; }
  .subt { margin: 0 0 14px; font-size: 14px; line-height: 1.35; color: #A99C88; }
  .btn {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    min-height: 48px; padding: 0 6px; border-radius: 10px;
    font-size: 14px; font-weight: 800; text-align: center; line-height: 1.15;
  }
  .btn-gold {
    color: var(--ink);
    background: linear-gradient(180deg, var(--gold-lt), var(--gold) 55%, var(--gold-dk));
  }
  .btn-line { color: var(--gold); border: 1px solid var(--gold); background: transparent; }
  .btn:active { box-shadow: 0 0 0 2px rgba(245, 213, 99, 0.3), 0 0 18px rgba(245, 213, 99, 0.45); }

  /* ---------- R4-D: small link under the buttons, scrolls to the footer pills ---------- */
  .jump-row { display: flex; justify-content: center; margin: -6px 0 4px; }
  .jump {
    display: inline-flex; align-items: center; gap: 5px;
    min-height: 36px; padding: 0 12px;
    font-size: 13px; font-weight: 700; color: var(--gold);
    text-decoration: underline; text-underline-offset: 3px;
    background: none; border: 0; border-radius: 8px; cursor: pointer;
  }
  .jump:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }

  /* ---------- filters ---------- */
  .filters { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .sel { position: relative; }
  .sel select {
    width: 100%; height: 44px; padding: 0 30px 0 12px;
    font-size: 14px; font-weight: 600; color: var(--cream);
    background: var(--ink-2); border: 1px solid var(--ring); border-radius: 10px;
    -webkit-appearance: none; appearance: none; cursor: pointer;
  }
  .sel select:focus-visible { outline: 2px solid var(--gold); outline-offset: 1px; }
  .sel svg { position: absolute; right: 10px; top: 16px; color: var(--gold); pointer-events: none; }
  .count-row {
    display: flex; align-items: center; justify-content: space-between;
    min-height: 32px; margin: 2px 2px 4px; font-size: 12px; color: var(--muted);
  }
  .count-row b { color: var(--gold); font-weight: 800; }
  .clear {
    background: none; border: 0; padding: 8px 0 8px 12px;
    font-size: 12px; font-weight: 700; color: var(--gold);
    text-decoration: underline; text-underline-offset: 3px; cursor: pointer;
  }
  [hidden] { display: none !important; }

  /* ---------- the one grid: 4 columns ---------- */
  .grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  .card {
    display: flex; flex-direction: column; align-items: center;
    padding: 8px 3px 8px; min-width: 0;
    background: none; border: 0; border-radius: 10px;
    text-align: center;
  }
  .card:focus-visible { outline: 2px solid #FFA600; outline-offset: 2px; }
  .ph {
    position: relative; width: 68px; height: 68px; border-radius: 50%;
    display: grid; place-items: center; flex: none;
    background: radial-gradient(circle at 50% 30%, #2a1f08, #0d0a06);
    box-shadow: 0 0 16px rgba(255, 166, 0, .22);
    font-size: 26px; font-weight: 800; color: var(--gold);
    margin-bottom: 7px;
  }
  .ph img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; border-radius: 50%; }
  /* ring = /raffles .rd-orb::before: amber conic, 3px, 5s linear spin, staggered */
  .ph::after {
    content: ""; position: absolute; inset: -4px; border-radius: 50%; pointer-events: none;
    background: conic-gradient(#FFA600, transparent 28%, transparent 48%, #FFD58A 62%, transparent 80%, #FFA600);
    -webkit-mask: radial-gradient(farthest-side, #0000 calc(100% - 3.5px), #000 calc(100% - 3px));
    mask: radial-gradient(farthest-side, #0000 calc(100% - 3.5px), #000 calc(100% - 3px));
  }
  @media (prefers-reduced-motion: no-preference) {
    .ph::after { animation: rd-spin 8s linear infinite; }
    .card:nth-child(4n+2) .ph::after { animation-delay: -1.2s; }
    .card:nth-child(4n+3) .ph::after { animation-delay: -2.5s; }
    .card:nth-child(4n) .ph::after { animation-delay: -3.7s; }
  }
  .faces .ph::after { display: none; }
  @keyframes rd-spin { to { rotate: 360deg; } }
  .nm {
    width: 100%; font-size: 12px; line-height: 1.2; font-weight: 600; color: var(--cream);
    display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2;
    overflow: hidden; text-overflow: ellipsis; overflow-wrap: anywhere;
  }
  .rl {
    width: 100%; margin-top: 3px;
    font-size: 10px; line-height: 1.3; font-weight: 700;
    letter-spacing: 0.06em; text-transform: uppercase; color: #FFA600;
  }
  .ct { display: none; width: 100%; margin-top: 2px; font-size: 10px; line-height: 1.3; color: var(--muted); }

  /* ---------- empty state ---------- */
  .empty {
    margin-top: 6px; padding: 22px 16px; text-align: center;
    background: var(--ink-2); border: 1px solid var(--line); border-radius: 10px;
  }
  .empty p { margin: 0 0 12px; font-size: 14px; color: var(--cream); }
  .empty .btn { width: 100%; border: 0; cursor: pointer; }

  /* ---------- R4-D: "Explore more" footer block with browse-all pills ---------- */
  .more {
    margin-top: 18px; padding-top: 14px;
    border-top: 1px solid var(--line);
    scroll-margin-top: 56px;
  }
  .more:focus { outline: none; }
  .more h2 {
    margin: 0 0 10px; text-align: center;
    font-size: 11px; font-weight: 700; letter-spacing: 0.26em; text-transform: uppercase;
    color: var(--gold);
  }
  .pills { display: grid; gap: 8px; }
  .pill {
    display: flex; align-items: center; gap: 8px;
    height: 44px; padding: 0 12px 0 16px;
    border: 1px solid var(--gold); border-radius: 999px;
    background: rgba(245, 213, 99, 0.04);
    font-size: 14px; font-weight: 700; color: var(--gold);
    transition: box-shadow 0.12s ease, background 0.12s ease;
  }
  .pill:active, .pill:focus-visible {
    outline: none; background: rgba(245, 213, 99, 0.12);
    box-shadow: 0 0 0 2px rgba(245, 213, 99, 0.3), 0 0 18px rgba(245, 213, 99, 0.45);
  }
  .pill-t { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .pill-n {
    flex: none; min-width: 30px; padding: 3px 8px; border-radius: 999px;
    font-size: 12px; font-weight: 800; text-align: center;
    color: var(--ink); background: var(--gold);
  }
  .pill svg { flex: none; }

  /* ---------- mockup-only toast: says where a tap would go ---------- */
  .toast {
    position: sticky; bottom: 12px; z-index: 6;
    width: max-content; max-width: calc(100% - 24px); margin: 0 auto;
    padding: 8px 14px; border-radius: 999px;
    font-size: 12px; font-weight: 700; color: var(--ink); background: var(--gold);
    opacity: 0; transform: translateY(6px); pointer-events: none;
    transition: opacity 0.15s ease, transform 0.15s ease;
  }
  .toast.on { opacity: 1; transform: none; }

  /* ---------- R8: top strip between buttons and grid ---------- */
  .strip { margin: 0 0 10px; }
  .faces { display: flex; }
  .faces .ph { width: 30px; height: 30px; margin: 0 0 0 -8px; font-size: 12px; box-shadow: 0 0 0 2px var(--ink-2); }
  .faces .ph:first-child { margin-left: 0; }
  .car { display: flex; gap: 8px; overflow-x: auto; scroll-snap-type: x mandatory; scroll-padding-inline: 12px;
    scrollbar-width: none; -webkit-overflow-scrolling: touch; margin: 0 -12px; padding: 2px 12px 6px; }
  .car::-webkit-scrollbar { display: none; }
  .dc { flex: none; width: 252px; scroll-snap-align: start; display: block; min-height: 76px; padding: 10px 12px;
    background: var(--ink-2); border: 1px solid var(--ring); border-radius: 12px; }
  .dc.t { border-color: var(--gold); background: linear-gradient(135deg, rgba(245,213,99,.16), rgba(245,213,99,.04)); }
  .dc:focus-visible, .tl:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
  .dc:active, .tl:active { box-shadow: 0 0 0 2px rgba(245,213,99,.3), 0 0 18px rgba(245,213,99,.45); }
  .dc-top { display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; }
  .dc-top b { font-size: 13px; font-weight: 800; color: var(--gold); }
  .dc-go { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; color: var(--ink);
    background: linear-gradient(180deg, var(--gold-lt), var(--gold) 55%, var(--gold-dk)); }
  .dc-bot { display: flex; align-items: center; gap: 10px; }
  .dc-bot span.n { font-size: 10.5px; color: var(--cream); }
  .dots { display: flex; justify-content: center; gap: 5px; margin-top: 2px; }
  .dots i { width: 6px; height: 6px; border-radius: 50%; background: var(--ring); transition: all .15s; }
  .dots i.on { width: 16px; border-radius: 3px; background: var(--gold); }
  .tiles { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .tl { display: flex; flex-direction: column; align-items: center; gap: 5px; min-height: 84px; padding: 10px 4px 8px;
    background: var(--ink-2); border: 1px solid var(--ring); border-radius: 12px; }
  .tl.t { border-color: var(--gold); background: linear-gradient(180deg, rgba(245,213,99,.16), rgba(245,213,99,.04)); }
  .tl b { font-size: 12px; font-weight: 800; color: var(--gold); line-height: 1.1; }
  .tl span.n { font-size: 10px; color: var(--muted); }

  .fc { flex: none; width: 150px; scroll-snap-align: start; display: block; padding: 12px; background: var(--ink-2); border: 1px solid var(--ring); border-radius: 14px; }
  .fc.t { border-color: rgba(255,166,0,.55); background: linear-gradient(135deg, rgba(255,166,0,.16), rgba(255,166,0,.04)); }
  .fc:focus-visible { outline: 2px solid var(--gold); outline-offset: 2px; }
  .fc:active { box-shadow: 0 0 0 2px rgba(245,213,99,.3), 0 0 18px rgba(245,213,99,.45); }
  .fx .ph { width: 34px; height: 34px; font-size: 13px; margin-left: -9px; }
  .fx .ph:first-child { margin-left: 0; }
  .fc h3 { margin: 9px 0 2px; font-size: 12px; line-height: 1.2; font-weight: 800; color: #fff; }
  .fc p { margin: 0 0 10px; font-size: 9.5px; line-height: 1.35; color: var(--muted); }
  .fbtn { display: flex; align-items: center; justify-content: center; min-height: 34px; border-radius: 9px; font-size: 11px; font-weight: 800; color: #FFA600; background: transparent; border: 1px solid rgba(255,166,0,.5); }

  @media (prefers-reduced-motion: no-preference) {
    .fc { animation: fcIn .5s cubic-bezier(.2,.8,.2,1) both; }
    .fc:nth-child(2) { animation-delay: .12s; }
    .fc:nth-child(3) { animation-delay: .24s; }
    .fx .ph { animation: phPop .45s cubic-bezier(.2,.9,.3,1.3) both; }
    .fx .ph:nth-child(2) { animation-delay: .08s; } .fx .ph:nth-child(3) { animation-delay: .16s; } .fx .ph:nth-child(4) { animation-delay: .24s; }
    .fc.t { animation: fcIn .5s cubic-bezier(.2,.8,.2,1) both, glow 3.2s ease-in-out 1s infinite; }
    .fbtn { position: relative; overflow: hidden; }
    .fc.t .fbtn:after { content: ''; position: absolute; top: 0; bottom: 0; width: 40%; left: -60%; background: linear-gradient(100deg, transparent, rgba(255,255,255,.55), transparent); animation: shine 3.2s ease-in-out 1.4s infinite; }
  }
  @keyframes fcIn { from { opacity: 0; transform: translateX(26px); } to { opacity: 1; transform: none; } }
  @keyframes phPop { from { opacity: 0; transform: scale(.5); } to { opacity: 1; transform: none; } }
  @keyframes glow { 0%,100% { box-shadow: 0 0 0 0 rgba(245,213,99,0); } 50% { box-shadow: 0 0 16px 1px rgba(245,213,99,.38); } }
  @keyframes shine { 0%,55% { left: -60%; } 100% { left: 130%; } }
</style>


<div class="frame" id="frame">

  <header class="hdr">
    <a class="logo" href="#" data-goes="home page" aria-label="Bachata Calendar home">
      <span class="logo-mark" aria-hidden="true">B</span>
      <span class="logo-text">Bachata Calendar</span>
    </a>
    <div class="hdr-btns">
      <button class="icon-btn" type="button" data-goes="search" aria-label="Search">
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/></svg>
      </button>
      <button class="icon-btn" type="button" data-goes="menu" aria-label="Menu">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>
      </button>
    </div>
  </header>

  <main class="wrap">
    <div class="hero" id="hero" data-m="bounce">
      <span class="ic" style="left:8%;top:12%">&#10022;</span><span class="ic" style="left:20%;top:46%">&#9734;</span>
      <span class="ic" style="left:74%;top:18%">&#9835;</span><span class="ic" style="left:86%;top:56%">&#10022;</span>
      <div class="ballwrap"><i class="string"></i><div class="ball"></div><span class="tw" style="left:24%;top:18px">&#10022;</span><span class="tw" style="left:70%;top:10px">&#10022;</span><span class="tw" style="left:16%;top:70px">&#10023;</span><span class="tw" style="left:78%;top:64px">&#10023;</span></div>
      <h1 class="dj">Meet the <b>Community</b></h1>
      <p class="subt">Bachata dancers, DJs, teachers and organisers</p>
    </div>

    <div class="ctas"><a class="btn btn-or" href="#" data-goes="create a profile">Create your free profile</a></div>

    <div class="strip"><div class="car" id="car"><a class="fc t" href="#" data-goes="Teachers page" aria-label="Open the Teachers directory, 32 people"><span class="faces fx" data-role="Teacher"></span><h3>Teachers</h3><p>Find a class or a private lesson &middot; 32 people</p><span class="fbtn">Open directory</span></a><a class="fc " href="#" data-goes="DJs page" aria-label="Open the DJs directory, 27 people"><span class="faces fx" data-role="DJ"></span><h3>DJs</h3><p>Who plays where, and their sets &middot; 27 people</p><span class="fbtn">Open directory</span></a><a class="fc " href="#" data-goes="Organisers page" aria-label="Open the Organisers directory, 53 people"><span class="faces fx" data-role="Organiser"></span><h3>Organisers</h3><p>Every night and festival host &middot; 53 people</p><span class="fbtn">Open directory</span></a></div><div class="dots" id="dots"><i class="on"></i><i></i><i></i></div></div>
    <div class="grid" id="grid"></div>

    <!-- R4-D: footer browse-all pills. Counts are real prod counts (2026-12-04). -->
    </main>

  <div class="toast" id="toast" role="status"></div>
</div>

<script>
/* Real people only: read-only prod snapshot 2026-12-04.
   One row per (person, role) exactly as the snapshot lists them. Nothing invented:
   a missing city stays null and is simply not drawn. */
var M = 'https://media.bachatacalendar.co.uk/';
var communityData = [
  { role: 'Dancer', name: 'Idaira', city: 'Madrid', photo: M + 'images/persons/2026/05/1779417518791-cy4kk3plnce.png' },
  { role: 'Dancer', name: 'Enoch', city: 'Madrid', photo: M + 'images/persons/2026/05/1779417566808-8h1ocp9v0j9.png' },
  { role: 'Dancer', name: 'Malva Marina', city: 'Madrid', photo: M + 'images/persons/2026/05/1779417704698-6hku35udtor.png' },
  { role: 'Dancer', name: 'Gatica', city: 'Madrid', photo: M + 'images/persons/2026/05/1779311907512-fgonlt54xu.webp' },
  { role: 'Dancer', name: 'Thayna', city: 'Madrid', photo: M + 'images/persons/2026/05/1779312085297-0thxkqo3bqnk.png' },
  { role: 'Dancer', name: 'Lucas', city: 'Madrid', photo: M + 'images/persons/2026/05/1779312163443-5r1zqokdrxd.png' },
  { role: 'Dancer', name: 'Ricky', city: 'London', photo: M + 'images/persons/2026/04/1777539458735-6lnbv0s9um8.webp' },
  { role: 'Dancer', name: 'Aurora', city: 'London', photo: M + 'images/people/avatars/2026/09/f063ffaa-124b-42b6-a053-3900050122f3.webp' },
  { role: 'Dancer', name: 'Pierre', city: 'London', photo: M + 'images/people/avatars/2026/11/18e6fd59-f6fa-49e7-b4cd-200ca8e593eb.webp' },
  { role: 'Dancer', name: 'Perreira', city: 'London', photo: M + 'images/people/avatars/2026/09/dbc6bcfd-ebdc-4ad0-ace6-aaa46ad7d934.webp' },
  { role: 'Dancer', name: 'Carlos', city: 'London', photo: M + 'images/people/avatars/2026/07/a75da6c6-9fb1-40a5-af2d-43a3a3c1de08.webp' },
  { role: 'Dancer', name: 'Daniel', city: 'London', photo: M + 'images/people/avatars/2026/05/d65f6b2a-0b5a-4174-9d8d-c88b5c2c0cf0.webp' },
  { role: 'Dancer', name: 'Yenny', city: 'London', photo: M + 'images/persons/2026/05/1778752152451-10jzagc2rw2k.png' },
  { role: 'Dancer', name: 'Ronald & Alba', city: 'Madrid', photo: M + 'images/people/avatars/2026/06/01af44d2-6ada-4d11-bf70-ee991032a05b.webp' },
  { role: 'Dancer', name: 'Masa & Polina', city: 'Madrid', photo: M + 'images/people/avatars/2026/06/ae10596b-fa5c-4fe5-8a54-6d36ec20a159.webp' },

  { role: 'DJ', name: 'Daniel Carbonero', city: 'London', photo: M + 'images/people/avatars/2026/09/2d199620-97e7-4346-a44c-c5bf0b38e938.webp' },
  { role: 'DJ', name: 'Dj O', city: 'London', photo: M + 'images/people/avatars/2026/09/8dc774f2-a11f-49f2-a4ca-a74eddfb7ff9.webp' },
  { role: 'DJ', name: 'Fadi Kassem', city: 'London', photo: M + 'images/people/avatars/2026/09/fe730d2c-f824-48c6-821c-a547cfdb254f.webp' },
  { role: 'DJ', name: 'Joey Brooks', city: 'London', photo: M + 'images/persons/2026/04/1777290897758-g4jagmvodof.png' },
  { role: 'DJ', name: 'Joseph Davids', city: 'London', photo: M + 'images/people/avatars/2026/09/71dfc7bf-55c2-4af8-a864-acba8e589021.webp' },
  { role: 'DJ', name: 'Soto', city: 'London', photo: M + 'images/people/avatars/2026/09/c332e596-7a38-43cd-ad0a-e122af811268.webp' },
  { role: 'DJ', name: 'Mr M', city: 'London', photo: M + 'images/people/avatars/2026/09/1a1c60f7-00a3-4bee-b4b4-acab50853bdb.webp' },
  { role: 'DJ', name: 'Melita Somos', city: 'London', photo: M + 'images/people/avatars/2026/09/21c148a2-f12c-48b4-89dd-1af22339a9b9.webp' },

  { role: 'Teacher', name: 'Chloe Poyiatz', city: 'London', photo: M + 'images/people/avatars/2026/09/7a55893c-3dfe-4d7e-99f4-1c3c272eba42.webp' },
  { role: 'Teacher', name: 'Daniel Carbonero', city: 'London', photo: M + 'images/people/avatars/2026/09/2d199620-97e7-4346-a44c-c5bf0b38e938.webp' },
  { role: 'Teacher', name: 'Denisa Cremenea', city: 'Birmingham', photo: M + 'avatars/u/639de4b6-6805-40a2-8fd9-8cee14d95da8/2026/11/a91c3513-21a3-4163-b91f-4fd81b591705.png' },
  { role: 'Teacher', name: 'Fadi Kassem', city: 'London', photo: M + 'images/people/avatars/2026/09/fe730d2c-f824-48c6-821c-a547cfdb254f.webp' },
  { role: 'Teacher', name: 'Gatica', city: 'Madrid', photo: M + 'images/persons/2026/05/1779311907512-fgonlt54xu.webp' },
  { role: 'Teacher', name: 'Joseph Davids', city: 'London', photo: M + 'images/people/avatars/2026/09/71dfc7bf-55c2-4af8-a864-acba8e589021.webp' },
  { role: 'Teacher', name: 'Juan Soto', city: 'London', photo: M + 'images/people/avatars/2026/09/c332e596-7a38-43cd-ad0a-e122af811268.webp' },
  { role: 'Teacher', name: 'Julian Mr M', city: 'London', photo: M + 'images/people/avatars/2026/09/1a1c60f7-00a3-4bee-b4b4-acab50853bdb.webp' },

  { role: 'Organiser', name: 'a2b Dance Academy', city: 'London', photo: M + 'images/organisers/logos/2026/10/9240dc35-4621-40db-be8d-fad4fd4070d1.webp' },
  { role: 'Organiser', name: 'Alex Boneva Teachings', city: 'London', photo: M + 'images/organisers/logos/2026/09/3050f44f-d133-4ed6-9c9a-d9dc61584246.webp' },
  { role: 'Organiser', name: 'Alexander Gogoladze', city: 'London', photo: M + 'images/organisers/logos/2026/10/dcde39ed-ee35-44b1-94c0-a8ad8ab46eb8.webp' },
  { role: 'Organiser', name: 'All Stars Events', city: 'London', photo: M + 'images/organisers/logos/2026/07/7eb3fee2-3d95-4e29-b003-2cf83e7a40bd.webp' },
  { role: 'Organiser', name: 'Anna Galenda', city: 'London', photo: M + 'images/organisers/logos/2026/06/3da47aa9-160e-47b1-bb99-c41262520506.webp' },
  { role: 'Organiser', name: 'Aurora Teachings', city: 'London', photo: M + 'images/organisers/logos/2026/09/b57b0acc-8aa2-44d1-a112-5a361fa435fc.webp' },
  { role: 'Organiser', name: 'Bachata Community', city: 'London', photo: M + 'images/organisers/logos/2026/06/9d64d5af-b372-412e-bb9d-78acc604e887.webp' },
  { role: 'Organiser', name: 'Bachata Connect', city: 'London', photo: M + 'images/2026/05/1778769995639-ssb28btsq2.png' }
];

(function () {
  var ROLE_ORDER = ['Dancer', 'DJ', 'Teacher', 'Organiser'];

  /* One card per person. Two rows are the same person when they share a photo
     (or, with no photo, a name). The roles join up: "DJ . Teacher". Where the two
     rows spell the name differently (Soto / Juan Soto) the fuller one is shown. */
  function mergePeople(rows) {
    var byKey = {}, out = [];
    rows.forEach(function (r) {
      var key = r.photo || ('name:' + r.name);
      var p = byKey[key];
      if (!p) {
        p = byKey[key] = { name: r.name, city: r.city || null, photo: r.photo || null, roles: [] };
        out.push(p);
      }
      if (p.roles.indexOf(r.role) < 0) p.roles.push(r.role);
      if (r.name.length > p.name.length) p.name = r.name;
      if (!p.city && r.city) p.city = r.city;
    });
    out.forEach(function (p) {
      p.roles.sort(function (a, b) { return ROLE_ORDER.indexOf(a) - ROLE_ORDER.indexOf(b); });
    });
    /* Dancers first, then DJs, Teachers, Organisers; snapshot order inside a group. */
    return out.map(function (p, i) { return { p: p, i: i }; }).sort(function (a, b) {
      return (ROLE_ORDER.indexOf(a.p.roles[0]) - ROLE_ORDER.indexOf(b.p.roles[0])) || (a.i - b.i);
    }).map(function (x) { return x.p; });
  }

  var people = mergePeople(communityData);
  var $ = function (id) { return document.getElementById(id); };
  var grid = $('grid'), fRole = {value:''}, fCity = {value:''};

  /* City options come from the data, A to Z. */
  var cities = [];
  people.forEach(function (p) { if (p.city && cities.indexOf(p.city) < 0) cities.push(p.city); });
  cities.sort().forEach(function (c) {
    var o = document.createElement('option');
    o.value = c; o.textContent = c; void o;
  });

  function card(p) {
    var a = document.createElement('a');
    a.className = 'card';
    a.href = '#';
    a.setAttribute('data-goes', 'profile page');

    var ph = document.createElement('span');
    ph.className = 'ph';
    ph.textContent = (p.name.trim().charAt(0) || '?').toUpperCase();
    if (p.photo) {
      var img = new Image();
      img.alt = '';
      img.loading = 'lazy';
      img.decoding = 'async';
      /* photo fails -> take it away, the gold initial underneath shows */
      img.onerror = function () { if (img.parentNode) img.parentNode.removeChild(img); };
      img.src = p.photo;
      ph.appendChild(img);
    }
    a.appendChild(ph);

    var nm = document.createElement('span');
    nm.className = 'nm'; nm.textContent = p.name; a.appendChild(nm);

    var shown = p.roles.filter(function (x) { return x !== 'Dancer'; });
    if (shown.length) {
      var rl = document.createElement('span');
      if (shown.length) { rl.className = 'rl'; rl.textContent = shown.join(' · '); a.appendChild(rl); }
    }
    if (p.city) {
      var ct = document.createElement('span');
      ct.className = 'ct'; ct.textContent = p.city; a.appendChild(ct);
    }
    a.setAttribute('aria-label', p.name + (shown.length ? ', ' + shown.join(' and ') : ''));
    return a;
  }

  function render() {
    var role = fRole.value, city = fCity.value;
    var list = people.filter(function (p) {
      /* "Any" keeps everyone, including a person with no city */
      return (!role || p.roles.indexOf(role) >= 0) && (!city || p.city === city);
    });
    grid.textContent = '';
    list.forEach(function (p) { grid.appendChild(card(p)); });
  }

  /* Mockup only: every tap that would leave the page says where it goes. */
  var toast = $('toast'), timer;
  $('frame').addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-goes]') : null;
    if (!el) return;
    e.preventDefault();
    toast.textContent = 'Goes to: ' + el.getAttribute('data-goes');
    toast.classList.add('on');
    clearTimeout(timer);
    timer = setTimeout(function () { toast.classList.remove('on'); }, 1400);
  });

  render();
})();
</script>
<script>
(function(){
  var seen={};
  [].forEach.call(document.querySelectorAll('.faces'),function(f){
    var r=f.getAttribute('data-role');
    communityData.filter(function(p){return p.role===r&&p.photo}).slice(0,4).forEach(function(p){
      var ph=document.createElement('span');ph.className='ph';ph.textContent=p.name.charAt(0);
      var im=new Image();im.alt='';im.src=p.photo;im.onerror=function(){im.remove()};ph.appendChild(im);f.appendChild(ph);
    });
  });
  var car=document.getElementById('car'),dots=document.getElementById('dots');
  var rm=window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches,stopped=false;
  if(car&&!rm){var st=function(){stopped=true};car.addEventListener('touchstart',st,{passive:true});car.addEventListener('pointerdown',st,{passive:true});
    setTimeout(function(){if(stopped)return;car.scrollTo({left:64,behavior:'smooth'});setTimeout(function(){if(!stopped)car.scrollTo({left:0,behavior:'smooth'})},750)},1400);}
  if(car&&dots){car.addEventListener('scroll',function(){
    var k=Math.round(car.scrollLeft/(car.scrollWidth-car.clientWidth)*2);
    [].forEach.call(dots.children,function(d,i){d.className=i===k?'on':''});
  },{passive:true});}
})();
</script>

