<title>Top Nav Mockup</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
/* Layout: phone-width frames stacked, each a header plus a slice of the real site. Dark single look, matches the site. */
:root{--page:#1c2430;--card:#141a22;--hdr:#0b0b0b;--gold:#ffa800;--fg:#f5f0fa;--mut:#a9b0bb;--line:#ffffff1f;--ink:#12101a;--note:#2b2133;--purple:#3a1a4d}
html{color-scheme:dark}
body{margin:0;background:var(--ink);color:var(--fg);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;padding-inline:max(16px,env(safe-area-inset-left,0px)) max(16px,env(safe-area-inset-right,0px));padding-block:20px 40px}
h1{font-size:20px;margin:0 0 4px}
.sub{color:var(--mut);margin:0 0 16px;max-width:46ch}
.frame-wrap{margin:0 0 28px;max-width:390px}
.tag{font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--gold);font-weight:700;margin:0 0 2px}
.cap{margin:0 0 8px;font-weight:600}
.why{margin:8px 0 0;color:var(--mut);font-size:13px}
.phone{position:relative;width:100%;height:400px;background:var(--page);border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.hdr{position:relative;background:var(--hdr);border-bottom:1px solid #ffa80026}
.hdr::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:2px;background:linear-gradient(90deg,transparent,var(--gold),transparent)}
.row{display:flex;align-items:center;height:48px;padding:0 6px}
.brand{display:flex;align-items:center;gap:6px;font-weight:800;color:var(--gold);font-size:15px}
.mark{width:28px;height:28px;border-radius:7px;background:#fff2;display:grid;place-items:center;font-size:16px;flex:none}
.btn{width:44px;height:44px;flex:none;display:grid;place-items:center;color:var(--fg);font-size:21px;border-radius:8px}
.btn svg{width:20px;height:20px;stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round}
.btn.mut{color:var(--mut)}
.btn.em{width:54px;height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px}
.btn.em b{font-size:11px;font-weight:700;letter-spacing:.01em;color:var(--fg);line-height:1}
.btn.em i{font-style:normal;font-size:24px;line-height:1;display:block;animation:bob 1.1s ease-in-out infinite}
.btn.em:nth-of-type(3) i{animation-delay:.18s}.btn.em:nth-of-type(4) i{animation-delay:.36s}
.btn.em.st i{animation:none;height:24px;display:grid;place-items:center}
.btn.em.st svg{width:23px;height:23px}
.btn.em.st{color:var(--mut)}.btn.em.st b{color:var(--mut)}
@keyframes bob{0%,100%{transform:translateY(0)}35%{transform:translateY(-5px)}60%{transform:translateY(0)}}
@media (prefers-reduced-motion:reduce){.btn.em i{animation:none}}
.pill{display:flex;align-items:center;gap:8px;height:36px;border:1px solid #ffa80055;border-radius:999px;background:#ffa8000a;box-shadow:0 0 0 3px #ffa80012;padding:0 12px;color:var(--mut);font-size:14px;flex:1;min-width:0;box-sizing:border-box;white-space:nowrap;overflow:hidden}
.pill svg{width:16px;height:16px;stroke:var(--gold);fill:none;stroke-width:2;flex:none}
.pill span{overflow:hidden;text-overflow:ellipsis}
.list{padding:10px 10px 0}
.day{font-weight:800;font-size:22px;color:var(--gold);letter-spacing:.02em;margin:2px 0 6px}
.day small{font-size:13px;color:var(--mut);font-weight:600;margin-left:6px}
.card{background:var(--purple);border-radius:12px;padding:8px;display:flex;gap:10px;margin-bottom:8px}
.pic{width:56px;height:62px;border-radius:7px;background:linear-gradient(135deg,#b3202f,#6d1b6e);flex:none}
.pic.b{background:linear-gradient(135deg,#1f6f8b,#7a2f8f)}
.card b{font-size:16px;display:block}
.card span{font-size:13px;color:var(--mut)}
.cls{color:#38b6d8;font-style:normal}.par{color:#ef4a62;font-style:normal}
/* full-screen search */
.full{position:absolute;inset:0;background:var(--page);display:flex;flex-direction:column}
.srow{display:flex;align-items:center;gap:6px;height:56px;padding:0 4px 0 6px;background:var(--hdr);flex:none}
.field{flex:1;display:flex;align-items:center;gap:8px;height:40px;border-radius:999px;background:#2a323e;padding:0 14px;min-width:0}
.field svg{width:17px;height:17px;stroke:var(--mut);fill:none;stroke-width:2;flex:none}
.field .t{font-size:15px;white-space:nowrap}
.field .t i{display:inline-block;width:1px;height:16px;background:var(--gold);vertical-align:-3px;margin-left:1px}
.chips{display:flex;gap:8px;padding:10px 10px 6px;overflow:hidden;flex:none;background:var(--hdr);border-bottom:1px solid #ffa80026}
.chip{border:1px solid #ffa80055;border-radius:999px;padding:7px 14px;font-size:14px;white-space:nowrap;flex:none}
.chip.on{background:var(--gold);color:#1a1200;font-weight:700;border-color:var(--gold)}
.chip.ic{padding:7px 10px}
.sec{font-size:15px;font-weight:700;padding:12px 12px 4px}
.sec small{color:var(--mut);font-weight:500}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;padding:0 10px}
.g{background:var(--card);border:1px solid #ffa80033;border-radius:12px;overflow:hidden}
.g .im{height:84px;background:linear-gradient(135deg,#2f5a1c,#101c0a)}
.g .im.r{background:linear-gradient(135deg,#a8252a,#4a1530)}
.g p{margin:0;padding:6px 8px;font-size:13px;font-weight:700;line-height:1.25}
.g p em{font-style:normal;color:var(--gold)}
.g p small{display:block;font-weight:500;color:var(--mut);font-size:11px}
.note{background:var(--note);border-left:3px solid var(--gold);border-radius:8px;padding:10px 12px;max-width:390px;font-size:13px;margin:0 0 24px}
.note b{color:var(--gold)}
</style>

<h1>Top Nav</h1>
<p class="sub">Mockup only, no app code touched. Step 1 of 2: the header. Search design is the next step. Emoji are placeholders: &#127903;&#65039; &#128506;&#65039; &#128131;.</p>

<div class="frame-wrap">
  <p class="tag">Now</p><p class="cap">One row, search pill cut off</p>
  <div class="phone" style="height:230px">
    <div class="hdr"><div class="row" style="height:58px;padding:0 4px 0 12px">
      <div class="brand"><span class="mark">&#128197;</span>Bachata Calendar</div>
      <div class="pill" style="margin-left:8px;flex:none;width:96px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg><span>Searc&hellip;</span></div>
      <div class="btn mut" style="margin-left:auto"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></div>
      <div class="btn"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></div>
    </div></div>
    <div class="list"><div class="day">TODAY<small>Saturday, 5 December</small></div>
      <div class="card"><div class="pic"></div><div><b>Party Pa ti</b><span><i class="cls">&#9679; Class</i> 7:30pm &ndash; 9:30pm</span></div></div></div>
  </div>
</div>

<div class="frame-wrap">
  <p class="tag">New</p><p class="cap">Top row: logo icon and name only, centred</p>
  <div class="phone">
    <div class="hdr">
      <div class="row" style="justify-content:center"><div class="brand"><span class="mark">&#128197;</span>Bachata Calendar</div></div>
      <div class="row" style="height:66px;padding:0 10px 6px;justify-content:space-between">
        <div class="btn em st"><i><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></i><b>Search</b></div>
        <div class="btn em"><i>&#127903;&#65039;</i><b>Tickets</b></div><div class="btn em"><i>&#128506;&#65039;</i><b>Map</b></div><div class="btn em"><i>&#128131;</i><b>Dancers</b></div>
        <div class="btn em st"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></i><b>Profile</b></div>
        <div class="btn em st"><i><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></i><b>Menu</b></div>
      </div>
    </div>
    <div class="list"><div class="day">TODAY<small>Saturday, 5 December</small></div>
      <div class="card"><div class="pic"></div><div><b>Party Pa ti</b><span><i class="cls">&#9679; Class</i> 7:30pm &ndash; 9:30pm<br><i class="par">&#9679; Party</i> 9:30pm &ndash; 2:00am</span></div></div>
      <div class="card"><div class="pic b"></div><div><b>Mambo City x LLB</b><span><i class="cls">&#9679; Class</i> 8:00pm &ndash; 9:00pm</span></div></div></div>
  </div>
  <p class="why">Bottom row: search (icon for now), 3 emoji, profile, menu. Each emoji bobs up and down (staggered, off when the phone has reduced motion on) with a name under it. Names are placeholders. Second row: 54px wide buttons with a gap between each, 24px icons, 11px names. Header is about 114px tall, 56px more than now.</p>
</div>
