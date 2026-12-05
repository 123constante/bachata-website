<title>Search Prototype</title>
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{--page:#1c2430;--card:#141a22;--hdr:#0b0b0b;--gold:#ffa800;--fg:#f5f0fa;--mut:#b4bbc6;--line:#ffffff1f;--ink:#12101a;--field:#2a323e;--purple:#3a1a4d}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{color-scheme:dark}
body{margin:0;background:var(--ink);color:var(--fg);font:14px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
svg{stroke:currentColor;fill:none;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.app{position:relative;max-width:430px;margin:0 auto;height:100vh;height:100dvh;background:var(--page);overflow:hidden;display:flex;flex-direction:column}
@media(min-width:460px){body{padding:16px 0}.app{height:min(860px,calc(100dvh - 32px));border-radius:22px;border:1px solid var(--line)}}
/* header */
.hdr{position:relative;background:var(--hdr);flex:none;border-bottom:1px solid #ffa80026}
.hdr::after{content:"";position:absolute;left:0;right:0;bottom:-2px;height:2px;background:linear-gradient(90deg,transparent,var(--gold),transparent);z-index:1}
.r1{height:48px;display:flex;justify-content:center;align-items:center}
.brand{display:flex;align-items:center;gap:6px;font-weight:800;color:var(--gold);font-size:15px}
.mark{width:28px;height:28px;border-radius:7px;background:#ffffff22;display:grid;place-items:center;font-size:16px}
.r2{height:66px;padding:0 10px 6px;display:flex;justify-content:space-between;align-items:center}
.nb{width:54px;height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:10px}
.nb b{font-size:11px;font-weight:700;line-height:1}
.nb i{font-style:normal;font-size:24px;line-height:1;height:24px;display:grid;place-items:center}
.nb.em i{animation:bob 1.1s ease-in-out infinite}
.nb.em:nth-child(3) i{animation-delay:.18s}.nb.em:nth-child(4) i{animation-delay:.36s}
.nb.st{color:var(--mut)}.nb.st svg{width:23px;height:23px}
.nb:active{background:#ffffff14}
@keyframes bob{0%,100%{transform:translateY(0)}35%{transform:translateY(-5px)}60%{transform:translateY(0)}}
@media(prefers-reduced-motion:reduce){.nb.em i{animation:none}}
/* home */
.home{flex:1;overflow-y:auto;padding:12px 10px 20px}
.dayh{font-weight:800;font-size:22px;color:var(--gold);letter-spacing:.02em;margin:2px 0 6px}
.dayh small{font-size:13px;color:var(--mut);font-weight:600;margin-left:6px}
.hc{background:var(--purple);border-radius:12px;padding:8px;display:flex;gap:10px;margin-bottom:8px}
.hc .pic{width:56px;height:62px;border-radius:7px;flex:none}
.hc b{font-size:16px;display:block}.hc span{font-size:13px;color:var(--mut)}
/* explore overlay */
.ex{position:absolute;inset:0;background:var(--page);display:flex;flex-direction:column;z-index:20;transform:translateY(100%);visibility:hidden;transition:transform .38s cubic-bezier(.16,1,.3,1),visibility 0s .38s}
.ex.open{transform:none;visibility:visible;transition:transform .38s cubic-bezier(.16,1,.3,1)}
@media(prefers-reduced-motion:reduce){.ex,.ex.open{transition:none}}
.srow{display:flex;align-items:center;gap:4px;height:56px;padding:0 10px 0 2px;background:var(--hdr);flex:none;border-bottom:1px solid #ffa80026}
.back{width:44px;height:44px;display:grid;place-items:center}
.back svg{width:22px;height:22px}
.field{flex:1;display:flex;align-items:center;gap:8px;height:40px;border-radius:999px;background:var(--field);padding:0 8px 0 14px;min-width:0;border:1px solid transparent}
.field:focus-within{border-color:#ffa80099}
.field>svg{width:17px;height:17px;color:var(--mut)}
.field input{flex:1;min-width:0;background:none;border:0;outline:0;color:var(--fg);font:inherit;font-size:16px;caret-color:var(--gold);height:100%}
.field input::placeholder{color:var(--mut);opacity:1}
.clr{width:26px;height:26px;border-radius:50%;display:none;place-items:center}
.clr span{width:18px;height:18px;border-radius:50%;background:#ffffff2a;display:grid;place-items:center}
.clr svg{width:11px;height:11px;stroke-width:2.6}
.field.has .clr{display:grid}
.scroll{flex:1;overflow-y:auto;overscroll-behavior:contain;padding-bottom:30px}
h2{font-size:24px;margin:14px 12px 4px;font-weight:800;letter-spacing:-.01em;line-height:1.15;overflow-wrap:anywhere}
h2 em{font-style:normal;color:var(--gold)}
.chips{display:flex;gap:8px;padding:6px 12px;overflow-x:auto;scrollbar-width:none}
.chips::-webkit-scrollbar{display:none}
.chip{border:1px solid #ffa80055;border-radius:999px;height:34px;padding:0 13px;font-size:13px;display:inline-flex;align-items:center;gap:6px;white-space:nowrap;flex:none}
.chip svg{width:14px;height:14px}
.chip.on{background:var(--gold);color:#1a1200;font-weight:700;border-color:var(--gold)}
.chip i{font-style:normal;color:var(--mut);font-weight:600}.chip.on i{color:#1a1200cc}
.chips.lv .chip:not(.on){border-color:var(--line)}
.eh{display:flex;align-items:center;gap:8px;font-size:16px;font-weight:700;padding:12px 12px 4px}
.eh svg{width:18px;height:18px;color:var(--gold)}
.eh small{color:var(--mut);font-weight:500;font-size:13px}
.grid{display:grid;grid-template-columns:1fr 1fr;gap:10px 8px;padding:0 12px 8px}
.day{grid-column:1/-1;font-size:12px;font-weight:800;letter-spacing:.07em;color:var(--gold);padding:8px 2px 0;text-transform:uppercase}
.day span{color:var(--mut);font-weight:600;letter-spacing:.02em;text-transform:none;margin-left:6px}
.g{background:var(--card);border:1px solid #ffa80040;border-radius:12px;overflow:hidden;text-align:left;display:block;width:100%}
.g .im{aspect-ratio:4/3}
.g p{margin:0;padding:7px 9px 9px;font-size:14px;font-weight:700;line-height:1.25}
.g p mark,.row mark{background:none;color:var(--gold)}
.g p small{display:block;font-weight:500;color:var(--mut);font-size:12px;margin-top:2px}
.g:active,.row:active,.rec:active{opacity:.75}
.grid.in .g{animation:rise .42s cubic-bezier(.16,1,.3,1) both}
@keyframes rise{from{opacity:0;transform:translateY(14px)}to{opacity:1;transform:none}}
@media(prefers-reduced-motion:reduce){.grid.in .g{animation:none}}
.row{display:flex;align-items:center;gap:12px;padding:6px 12px;width:100%;text-align:left;min-height:56px}
.av{width:44px;height:44px;border-radius:50%;flex:none;display:grid;place-items:center;font-weight:800;color:#fff}
.row b{display:block;font-size:15px}.row small{color:var(--mut);font-size:12px}
.rhead{display:flex;justify-content:space-between;align-items:center;padding:12px 14px 2px;font-size:16px;font-weight:700}
.rhead button{font-size:13px;color:var(--gold);font-weight:600;height:44px;padding:0 4px}
.rec{display:flex;align-items:center;gap:12px;padding:0 4px 0 14px;height:52px;width:100%;text-align:left}
.rec .ic{width:34px;height:34px;border-radius:50%;background:var(--field);display:grid;place-items:center;color:var(--mut);flex:none}
.rec .ic svg{width:17px;height:17px}
.rec .tx{flex:1;font-size:15px}
.rec .x{width:44px;height:44px;display:grid;place-items:center;color:var(--mut)}
.rec .x svg{width:16px;height:16px}
.rw{display:flex;align-items:center;gap:10px;padding:5px 12px;min-height:56px;width:100%;text-align:left}
.rw .th{width:44px;height:44px;border-radius:8px;flex:none}
.rw b{display:block;font-size:15px;line-height:1.25}.rw small{color:var(--mut);font-size:12px}
.rw mark{background:none;color:var(--gold)}
.empty{padding:28px 20px;text-align:center;color:var(--mut)}
.empty b{display:block;color:var(--fg);font-size:16px;margin-bottom:4px}
.empty button{margin-top:12px;border:1px solid #ffa80088;color:var(--gold);border-radius:999px;height:40px;padding:0 18px;font-weight:700}
.toast{position:absolute;left:50%;bottom:22px;transform:translate(-50%,20px);background:#000d;border:1px solid var(--line);padding:9px 16px;border-radius:999px;font-size:13px;opacity:0;pointer-events:none;transition:.25s;z-index:50;white-space:nowrap;max-width:92%;overflow:hidden;text-overflow:ellipsis}
.toast.show{opacity:1;transform:translate(-50%,0)}
.hint{position:absolute;top:8px;right:10px;font-size:11px;color:var(--mut);z-index:60;background:#000a;border-radius:999px;padding:3px 10px}

.sh2{display:flex;justify-content:space-between;align-items:baseline;padding:18px 12px 8px}
.sh2 b{font-size:17px}.sh2 button{color:var(--gold);font-size:13px;font-weight:700;height:32px;padding:0 4px}
.rail{display:flex;gap:10px;padding:0 12px 2px;overflow-x:auto;scrollbar-width:none}.rail::-webkit-scrollbar{display:none}
.pc{width:150px;flex:none;background:var(--card);border:1px solid #ffa80040;border-radius:12px;overflow:hidden;text-align:left}
.pc .im{aspect-ratio:4/3;position:relative}.pc .im em{position:absolute;left:6px;top:6px;background:var(--gold);color:#1a1200;font-style:normal;font-size:10px;font-weight:800;border-radius:999px;padding:2px 8px}
.pc h4{margin:0;padding:6px 8px 0;font-size:13px;line-height:1.25}.pc small{display:block;padding:0 8px 8px;color:var(--mut);font-size:11.5px}
.av2{width:76px;flex:none;text-align:center;font-size:12px;font-weight:600;line-height:1.25}
.av2 s{display:grid;place-items:center;width:64px;height:64px;border-radius:50%;margin:0 auto 5px;font-weight:800;font-size:22px;color:#fff;text-decoration:none}
.stb{flex:none;height:68px;width:120px;border-radius:12px;padding:8px 10px;font-weight:800;font-size:14px;display:flex;align-items:flex-end;line-height:1.15;text-align:left;color:#fff}
.subh{display:flex;align-items:center;justify-content:space-between;padding:14px 12px 4px}.subh h2{margin:0;padding:0}
.sdim{position:absolute;inset:0;background:#000a;z-index:30;display:none}.sdim.open{display:block}
.sheet{position:absolute;left:0;right:0;bottom:0;max-height:88%;background:#1a2029;border-radius:20px 20px 0 0;border-top:1px solid #ffa80040;display:flex;flex-direction:column;z-index:31;transform:translateY(100%);visibility:hidden;transition:transform .32s cubic-bezier(.16,1,.3,1),visibility 0s .32s}
.sheet.open{transform:none;visibility:visible;transition:transform .32s cubic-bezier(.16,1,.3,1)}
@media(prefers-reduced-motion:reduce){.sheet,.sheet.open{transition:none}}
.grab{width:40px;height:4px;border-radius:2px;background:#ffffff40;margin:8px auto 2px}
.shh{display:flex;justify-content:space-between;align-items:center;padding:2px 16px 4px}.shh b{font-size:18px}.shh button{color:var(--gold);font-weight:700;height:44px;padding:0 4px}
.sbody{overflow-y:auto;padding:0 16px 8px}
.sec{margin:12px 0 6px;font-size:12px;font-weight:800;letter-spacing:.07em;text-transform:uppercase;color:var(--mut)}
.seg{display:flex;background:var(--card);border:1px solid var(--line);border-radius:999px;padding:3px}
.seg button{flex:1;text-align:center;font-size:13px;font-weight:700;padding:9px 0;border-radius:999px;color:var(--mut)}
.seg button.on{background:#ffffff1c;color:var(--fg)}
.rowc{display:flex;flex-wrap:wrap;gap:8px}
.pl{height:40px;padding:0 14px;border-radius:999px;border:1px solid var(--line);font-size:14px;font-weight:600}
.pl.on{background:var(--gold);border-color:var(--gold);color:#1a1200}
.tl{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.tl button{height:66px;border-radius:12px;background:var(--card);border:1px solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
.tl button i{font-style:normal;font-size:24px;line-height:1}.tl button b{font-size:11px}
.tl button.on{background:var(--gold);border-color:var(--gold);color:#1a1200}
.city{display:flex;justify-content:space-between;align-items:center;border:1px solid var(--line);border-radius:12px;padding:12px 14px;font-weight:600;width:100%}.city span{color:var(--gold);font-size:13px}
.sfoot{display:flex;gap:10px;padding:12px 16px 16px;border-top:1px solid var(--line)}
.sfoot .rs{flex:0 0 32%;height:48px;border:1px solid var(--line);border-radius:12px;font-size:14px}
.sfoot .go{flex:1;height:48px;background:var(--gold);color:#1a1200;border-radius:12px;font-weight:800;font-size:15px}
.fp{padding:0 16px 12px}.fp h2{padding:0}.brw{display:grid;grid-template-columns:repeat(5,1fr);gap:8px}.brw button{height:66px;border-radius:12px;background:var(--card);border:1px solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}.brw i{font-style:normal;font-size:22px;line-height:1}.brw b{font-size:10.5px}
.fbtn{border:1px solid #ffa80077;border-radius:999px;height:36px;padding:0 14px;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:var(--gold)}.fbtn svg{width:14px;height:14px}
.fbtn em{background:var(--gold);color:#1a1200;border-radius:999px;font-style:normal;font-size:10px;font-weight:800;min-width:16px;height:16px;display:none;place-items:center;padding:0 4px}.fbtn em.on{display:grid}
.jump{max-width:430px;margin:0 auto;padding:8px 10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;font-size:12px}.jump button{border:1px solid #ffa80088;color:var(--gold);border-radius:999px;height:32px;padding:0 10px;font-weight:700}
</style>

<div class="jump" id="jump"><b>Slice C states:</b><button data-s="1">1 Typing</button><button data-s="2">2 Enter results</button><button data-s="3">3 No match</button><button data-s="4">4 Empty box</button></div>
<div class="app" id="app">
  <div class="hdr">
    <div class="r1"><div class="brand"><span class="mark">&#128197;</span>Bachata Calendar</div></div>
    <div class="r2">
      <button class="nb st" id="openSearch" aria-label="Search"><i><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg></i><b>Search</b></button>
      <button class="nb em" data-t="Tickets page (placeholder)"><i>&#127903;&#65039;</i><b>Tickets</b></button>
      <button class="nb em" data-t="Map page (placeholder)"><i>&#128506;&#65039;</i><b>Map</b></button>
      <button class="nb em" data-t="Dancers page (placeholder)"><i>&#128131;</i><b>Dancers</b></button>
      <button class="nb st" data-t="Profile"><i><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/></svg></i><b>Profile</b></button>
      <button class="nb st" data-t="Menu"><i><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></i><b>Menu</b></button>
    </div>
  </div>
  <div class="home">
    <div class="dayh">TODAY<small>Saturday, 5 December</small></div>
    <div class="hc"><div class="pic" style="background:linear-gradient(135deg,#b3202f,#6d1b6e)"></div><div><b>Party Pa ti</b><span>Class 7:30pm &ndash; 9:30pm<br>Party 9:30pm &ndash; 2:00am</span></div></div>
    <div class="hc"><div class="pic" style="background:linear-gradient(135deg,#1f6f8b,#7a2f8f)"></div><div><b>Mambo City x LLB</b><span>Class 8:00pm &ndash; 9:00pm</span></div></div>
    <div class="hc"><div class="pic" style="background:linear-gradient(135deg,#8a5a1b,#2a1a08)"></div><div><b>Bachata Flow</b><span>Social 9:00pm &ndash; 1:00am</span></div></div>
  </div>

  <div class="ex" id="ex" role="dialog" aria-label="Search">
    <div class="srow">
      <button class="back" id="back" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <label class="field" id="field"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
        <input id="q" type="search" enterkeyhint="search" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Search events, venues, people&hellip;" aria-label="Search">
        <button class="clr" id="clr" aria-label="Clear" type="button"><span><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></span></button></label>
    </div>
    <div class="scroll" id="body"></div>
    <div class="sfoot" id="pfoot" style="display:none"><button class="rs" data-f="reset|">Reset</button><button class="go" id="pgo" data-f="go|">Show 12 events</button></div>
    <div class="sdim" id="sdim"></div>
    <div class="sheet" id="sheet" role="dialog" aria-label="Filters"><div class="grab"></div>
      <div class="shh"><b>Filters</b><button id="sclear">Clear all</button></div>
      <div class="sbody">
        <div class="sec">Level</div><div class="seg" data-single="1"><button class="on">Any</button><button>Beginner</button><button>Mixed</button><button>Strong</button></div>
        <div class="sec">Type</div><div class="tl"><button><i>&#127881;</i><b>Party</b></button><button><i>&#127891;</i><b>Class</b></button><button><i>&#128736;&#65039;</i><b>Workshop</b></button><button><i>&#127942;</i><b>Masterclass</b></button><button><i>&#127914;</i><b>Festival</b></button><button><i>&#128218;</i><b>Course</b></button></div>
        <div class="sec">Style</div><div class="rowc"><button class="pl">Bachata Sensual</button><button class="pl">Bachata Moderna</button><button class="pl">Bachata Tradicional</button><button class="pl">Salsa On1</button><button class="pl">Salsa On2</button><button class="pl">Kizomba</button><button class="pl">Zouk</button></div>
        <div class="sec">When</div><div class="rowc" data-single="1"><button class="pl on">Upcoming</button><button class="pl">This weekend</button><button class="pl">Next 7 days</button><button class="pl">This month</button><button class="pl" data-toast="Date picker opens">Pick dates&hellip;</button></div>
        <div class="sec">City</div><button class="city" data-toast="City list opens">London<span>Change</span></button>
      </div>
      <div class="sfoot"><button class="rs" id="sreset">Reset</button><button class="go" id="sgo">Show 12 events</button></div></div>
    </div>
  <div class="toast" id="toast"></div>
</div>

<script>
(function(){
var $=function(i){return document.getElementById(i)};
var ex=$('ex'),q=$('q'),body=$('body'),field=$('field'),toastEl=$('toast');
var G=['linear-gradient(135deg,#b3202f,#4a1530)','linear-gradient(135deg,#6b1b8a,#1c1030)','linear-gradient(135deg,#1f6f8b,#0e2a3a)','linear-gradient(135deg,#8a5a1b,#2a1a08)','linear-gradient(135deg,#2f5a1c,#101c0a)'];
var DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
// day 0 = Sat 5 Dec
var EV=[
 {t:'Party Pa ti',d:0,h:'9:30 PM',l:'Mixed'},{t:'Mambo City x LLB',d:0,h:'9:00 PM',l:'Mixed'},
 {t:'Bachazouk Bootcamp',d:1,h:'2:30 PM',l:'Mostly beginners'},{t:'Sunday Social',d:1,h:'6:00 PM',l:'Mostly beginners'},
 {t:'Bachata Flow',d:2,h:'7:00 PM',l:'Mixed'},{t:'Sensual Tuesday',d:3,h:'7:00 PM',l:'Strong'},
 {t:'Sensual Wednesday',d:4,h:'6:45 PM',l:'Mixed'},{t:'Ritmo Latino Social',d:5,h:'8:00 PM',l:'Mostly beginners'},
 {t:'Sensual Bachata Night',d:6,h:'8:00 PM',l:'Strong'},{t:'Salsa x Bachata Friday',d:6,h:'9:00 PM',l:'Mixed'},
 {t:'NYE Masquerade Ball',d:26,h:'9:30 PM',l:'Mixed'},{t:'Beginner Bachata Workshop',d:8,h:'1:00 PM',l:'Mostly beginners'}
].sort(function(a,b){return a.d-b.d});
var OR=[{n:'Sensual Dance London',s:'London · 14 events'},{n:'Ritmo Latino Studio',s:'London · 6 events'},{n:'Mambo City',s:'London · 9 events'}];
var PE=[{n:'Sensei Carlos',s:'Teacher · London'},{n:'Sensational Sara',s:'Dancer · London'},{n:'DJ Senor Ritmo',s:'DJ · London'},{n:'Elena Ruiz',s:'Teacher · Manchester'},{n:'Marco Vega',s:'Dancer · London'}];
var LV=['All levels','Mostly beginners','Mixed','Strong'];
var rec=['Sensual','Ritmo Latino Studio','Mambo City',"Guy's Bar"];
var tab='all',lvl='All levels',focused=false;

function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function hl(s,k){if(!k)return esc(s);var i=s.toLowerCase().indexOf(k.toLowerCase());if(i<0)return esc(s);return esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+k.length))+'</mark>'+esc(s.slice(i+k.length))}
function dlabel(d){var dt=new Date(2026,11,5+d);return DAYS[dt.getDay()]+' '+dt.getDate()+' '+MON[dt.getMonth()]}
function toast(m){toastEl.textContent=m;toastEl.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(function(){toastEl.classList.remove('show')},1600)}
function addRecent(s){s=s.trim();if(!s)return;rec=rec.filter(function(r){return r.toLowerCase()!==s.toLowerCase()});rec.unshift(s);rec=rec.slice(0,8)}
function matches(k){
  k=k.trim().toLowerCase();
  var e=EV.filter(function(x){return(!k||x.t.toLowerCase().indexOf(k)>=0)&&(k||lvl==='All levels'||x.l===lvl)});
  var o=OR.filter(function(x){return k&&x.n.toLowerCase().indexOf(k)>=0});
  var p=PE.filter(function(x){return k&&x.n.toLowerCase().indexOf(k)>=0});
  return{e:e,o:o,p:p};
}
var ICO={cal:'<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
 flt:'<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10M10 18h4"/></svg>',
 clk:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
 x:'<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'};
function chipsHtml(m,k){
  var n=m.e.length+m.o.length+m.p.length;
  if(k&&focused){tab='all';return''}
  var c=function(id,l,cnt){return'<button class="chip'+(tab===id?' on':'')+'" data-tab="'+id+'">'+l+' <i>'+cnt+'</i></button>'};
  return'<div class="chips"><button class="chip" data-act="filters">'+ICO.flt+'Filters</button>'+c('all','All',n)+c('events','Events',m.e.length)+c('orgs','Organisers',m.o.length)+c('people','People',m.p.length)+'</div>'+
  '<div class="chips lv">'+LV.map(function(l){return'<button class="chip'+(lvl===l?' on':'')+'" data-lvl="'+l+'">'+l+'</button>'}).join('')+'</div>';
}
function evGrid(list,k,days){
  var h='<div class="grid in">',last=-1;
  list.forEach(function(x,i){
    if(days&&x.d!==last){last=x.d;h+='<div class="day">'+(x.d===0?'Tonight':x.d===1?'Tomorrow':dlabel(x.d))+'<span>'+(x.d<2?dlabel(x.d):'')+'</span></div>'}
    h+='<button class="g" data-ev="'+esc(x.t)+'"><div class="im" style="background:'+G[(x.t.length+i)%5]+'"></div><p>'+hl(x.t,k)+'<small>'+dlabel(x.d)+', '+x.h+' · London</small></p></button>';
  });
  return h+'</div>';
}
function evRows(list,k){return list.map(function(x,i){return'<button class="rw" data-ev="'+esc(x.t)+'"><span class="th" style="background:'+G[(x.t.length+i)%5]+'"></span><span><b>'+hl(x.t,k)+'</b><small>'+dlabel(x.d)+', '+x.h+' · London</small></span></button>'}).join('')}
function personRows(list,k,round){return list.map(function(x,i){return'<button class="row" data-ev="'+esc(x.n)+'"><span class="av" style="background:'+G[(i+2)%5]+';border-radius:'+(round?'50%':'12px')+'">'+esc(x.n.charAt(0))+'</span><span><b>'+hl(x.n,k)+'</b><small>'+esc(x.s)+'</small></span></button>'}).join('')}

var STY=[['Bachata Sensual',0],['Bachata Moderna',1],['Bachata Tradicional',3],['Salsa On1',2],['Salsa On2',4],['Kizomba',0],['Zouk',1]];
var FEST=[{t:'London Sensual Weekender',m:'Feb 2027 · London',b:'3 days'},{t:'Bachata Spring Fest',m:'Mar 2027 · Manchester',b:'2 days'},{t:'Summer Bachata Congress',m:'Jun 2027 · Leeds',b:'4 days'}];
var CRS=[{t:'Beginner Bachata',m:'Starts Mon 7 Dec · London',b:'6 weeks'},{t:'Sensual Foundations',m:'Starts Wed 9 Dec · London',b:'8 weeks'},{t:'Partnerwork Lab',m:'Starts Tue 15 Dec · London',b:'4 weeks'}];
var TCH=['Sensei Carlos','Elena Ruiz','Marco Vega','Sara Lopez','Luis Mora'];
var ORG2=['Sensual Dance London','Ritmo Latino Studio','Mambo City','Bachata Flow'];
var sub=null,sheetOn=false;
function cards(list){return'<div class="rail">'+list.map(function(x,i){return'<button class="pc" data-ev="'+esc(x.t)+'"><div class="im" style="background:'+G[(x.t.length+i)%5]+'"><em>'+x.b+'</em></div><h4>'+esc(x.t)+'</h4><small>'+esc(x.m)+'</small></button>'}).join('')+'</div>'}
function avs(list,sq){return'<div class="rail">'+list.map(function(n,i){return'<button class="av2" data-ev="'+esc(n)+'"><s style="background:'+G[(i+2)%5]+';border-radius:'+(sq?'16px':'50%')+'">'+esc(n.charAt(0))+'</s>'+esc(n)+'</button>'}).join('')+'</div>'}
function shead(t,key){return'<div class="sh2"><b>'+t+'</b><button data-act="seeall" data-k="'+key+'">See all</button></div>'}
var F={lvl:'Any',ty:[],st:[],wh:'Upcoming'};
var TYS=[['Party','&#127881;'],['Class','&#127891;'],['Workshop','&#128736;&#65039;'],['Masterclass','&#127942;'],['Festival','&#127914;'],['Course','&#128218;']];
var WHS=['Upcoming','This weekend','Next 7 days','This month'];
EV.forEach(function(x,i){x.ty=['Party','Class','Workshop','Party','Festival','Class','Masterclass','Party','Course'][i%9];x.sty=STY[i%STY.length][0]});
var LVMAP={Any:null,Beginner:'Mostly beginners',Mixed:'Mixed',Strong:'Strong'};
function fEvents(){return EV.filter(function(x){
  if(LVMAP[F.lvl]&&x.l!==LVMAP[F.lvl])return false;
  if(F.ty.length&&F.ty.indexOf(x.ty)<0)return false;
  if(F.st.length&&F.st.indexOf(x.sty)<0)return false;
  return true})}
function fCount(){var n=fEvents().length;var b=$('pgo');if(b)b.textContent=n?'Show '+n+' event'+(n===1?'':'s'):'No events match';return n}
function fAct(a){
  var p=a.split('|'),c=p[0];
  if(c==='lvl')F.lvl=p[1];
  else if(c==='ty'||c==='st'){var i=F[c].indexOf(p[1]);if(i<0)F[c].push(p[1]);else F[c].splice(i,1)}
  else if(c==='wh')F.wh=p[1];
  else if(c==='reset'){F={lvl:'Any',ty:[],st:[],wh:'Upcoming'};sub=null}
  else if(c==='go'){if(!fCount())return;sub='results'}
  else if(c==='br'){if(p[1]==='Venues'||p[1]==='Cities'){toast(p[1]+' list opens');return}sub=p[1]}
  else if(c==='rm'){if(p[1]==='lvl')F.lvl='Any';else if(p[1]==='wh')F.wh='Upcoming';else F[p[1]].splice(F[p[1]].indexOf(p[2]),1)}
  if(c==='go'||c==='br')body.scrollTop=0;render();
}
function pills(){
  var h='';
  function pl(label,key){h+='<button class="chip on" data-f="rm|'+key+'">'+esc(label)+' &times;</button>'}
  if(F.lvl!=='Any')pl(F.lvl,'lvl');
  F.ty.forEach(function(t){pl(t,'ty|'+t)});F.st.forEach(function(t){pl(t,'st|'+t)});
  if(F.wh!=='Upcoming')pl(F.wh,'wh');
  return h?'<div class="chips">'+h+'</div>':'';
}
function exploreHtml(){
  if(sub==='results'){
    var l=fEvents();
    var h='<h2>'+l.length+' event'+(l.length===1?'':'s')+'</h2>'+pills();
    if(l.length)return h+evGrid(l,'',true);
    return h+'<div class="empty"><b>No events match</b>Try removing a filter.<br><button data-f="reset|">Reset filters</button></div>';
  }
  if(sub){
    var ppl=sub==='Teachers'?TCH.map(function(n){return{n:n,s:'Teacher · London'}}):sub==='DJs'?['DJ Senor Ritmo','DJ Luna','DJ Marco K'].map(function(n){return{n:n,s:'DJ · London'}}):ORG2.map(function(n){return{n:n,s:'Organiser · London'}});
    return '<h2>'+esc(sub)+'</h2>'+personRows(ppl,'',sub!=='Organisers');
  }
  var fp='<div class="fp"><h2 style="margin:14px 0 0">Explore</h2>';
  fp+='<div class="sec">Level</div><div class="seg">'+['Any','Beginner','Mixed','Strong'].map(function(v){return'<button class="'+(F.lvl===v?'on':'')+'" data-f="lvl|'+v+'">'+v+'</button>'}).join('')+'</div>';
  fp+='<div class="sec">Type</div><div class="tl">'+TYS.map(function(t){return'<button class="'+(F.ty.indexOf(t[0])>=0?'on':'')+'" data-f="ty|'+t[0]+'"><i>'+t[1]+'</i><b>'+t[0]+'</b></button>'}).join('')+'</div>';
  fp+='<div class="sec">Style</div><div class="rowc">'+STY.map(function(t){return'<button class="pl'+(F.st.indexOf(t[0])>=0?' on':'')+'" data-f="st|'+t[0]+'">'+t[0]+'</button>'}).join('')+'</div>';
  fp+='<div class="sec">When</div><div class="rowc">'+WHS.map(function(t){return'<button class="pl'+(F.wh===t?' on':'')+'" data-f="wh|'+t+'">'+t+'</button>'}).join('')+'<button class="pl" data-f="dates|">Pick dates&hellip;</button></div>';
  fp+='<div class="sec">City</div><button class="city" data-f="city|">London<span>Change</span></button>';
  fp+='<div class="sec">Browse</div><div class="brw">'+[['Teachers','&#127891;'],['DJs','&#127911;'],['Organisers','&#127970;'],['Venues','&#128205;'],['Cities','&#127961;&#65039;']].map(function(t){return'<button data-f="br|'+t[0]+'"><i>'+t[1]+'</i><b>'+t[0]+'</b></button>'}).join('')+'</div></div>';
  return fp;
}
function setSheet(o){sheetOn=o;$('sheet').classList.toggle('open',o);$('sdim').classList.toggle('open',o)}
function sheetCount(){var n=document.querySelectorAll('#sheet .pl.on:not([data-toast]),#sheet .tl .on,#sheet .seg .on').length;var extra=Math.max(0,n-2);$('sgo').textContent='Show '+Math.max(2,12-extra*3)+' events';var f=$('fcnt');if(f){f.textContent=extra;f.classList.toggle('on',extra>0)}}
$('sdim').onclick=function(){setSheet(false)};
$('sgo').onclick=function(){setSheet(false)};
function sreset(){document.querySelectorAll('#sheet .on').forEach(function(b){b.classList.remove('on')});document.querySelector('#sheet .seg button').classList.add('on');document.querySelector('#sheet [data-single] .pl').classList.add('on');sheetCount()}
$('sreset').onclick=sreset;$('sclear').onclick=sreset;
$('sheet').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||b.id)return;if(b.dataset.toast){toast(b.dataset.toast);return}
  var one=b.closest('[data-single]');if(one){one.querySelectorAll('.on').forEach(function(x){x.classList.remove('on')});b.classList.add('on')}else b.classList.toggle('on');sheetCount()});
function render(){
  var v=q.value,k=v.trim(),h='';
  $('pfoot').style.display=(!k&&!focused&&!sub)?'flex':'none';if(!k&&!focused&&!sub)fCount();
  field.classList.toggle('has',v.length>0);
  if(!k&&focused){
    // keyboard open, nothing typed: recent list
    h='<div class="rhead">Recent'+(rec.length?'<button data-act="clearall">Clear all</button>':'')+'</div>';
    if(!rec.length)h+='<div class="empty"><b>Your searches show up here</b>Type a name, venue or night to start.</div>';
    rec.forEach(function(r,i){h+='<div class="rec" data-r="'+i+'" role="button" tabindex="0"><span class="ic">'+ICO.clk+'</span><span class="tx">'+esc(r)+'</span><button class="x" data-rx="'+i+'" aria-label="Remove '+esc(r)+'">'+ICO.x+'</button></div>'});
    body.innerHTML=h;return;
  }
  if(!k){var st0=body.scrollTop;body.innerHTML=exploreHtml();body.scrollTop=st0;return}
  var m=matches(k);
  var rows=k&&focused;
  h=rows?'':k?'<h2>Results for &ldquo;<em>'+esc(k)+'</em>&rdquo;</h2>':'<h2>Explore</h2>';
  h+=chipsHtml(m,k);
  var total=m.e.length+m.o.length+m.p.length;
  var showE=tab==='all'||tab==='events',showO=tab==='all'||tab==='orgs',showP=tab==='all'||tab==='people';
  var any=0;
  if(k)if(showO&&m.o.length){any=1;h+='<div class="eh">Organisers <small>('+m.o.length+')</small></div>'+personRows(m.o,k,false)}
  if(showE&&m.e.length){any=1;h+='<div class="eh">'+(rows?'':ICO.cal)+'Events <small>'+(k?'('+m.e.length+')':'(soonest first)')+'</small></div>'+(rows?evRows(m.e,k):evGrid(m.e,k,!k))}
  if(!k)if(showO&&m.o.length){any=1;h+='<div class="eh">Organisers <small>('+m.o.length+')</small></div>'+personRows(m.o,k,false)}
  if(showP&&m.p.length){any=1;h+='<div class="eh">People <small>('+m.p.length+')</small></div>'+personRows(m.p,k,true)}
  if(!any){
    h+=k?'<div class="empty"><b>Nothing for &ldquo;'+esc(k)+'&rdquo;</b>Check the spelling, try fewer letters'+(lvl!=='All levels'?' or clear the level filter':'')+'.<br><button data-act="reset">'+(lvl!=='All levels'?'Show all levels':'Clear search')+'</button></div>'
       :'<div class="empty"><b>No events at this level yet</b>Try another level.<br><button data-act="reset">Show all levels</button></div>';
  }
  var st=body.scrollTop;body.innerHTML=h;body.scrollTop=st;
}
function openEx(){sub=null;setSheet(false);ex.classList.add('open');q.value='';focused=false;tab='all';lvl='All levels';body.scrollTop=0;render()}
function closeEx(){q.blur();focused=false;ex.classList.remove('open')}
function goBack(){
  if(sheetOn){setSheet(false);return}
  if(!q.value&&!focused&&sub){sub=null;body.scrollTop=0;render();return}
  if(focused||q.value){q.value='';q.blur();focused=false;tab='all';render()}else closeEx();
}
$('openSearch').onclick=openEx;
$('back').onclick=goBack;
$('clr').onclick=function(){q.value='';q.focus();render()};
q.addEventListener('focus',function(){focused=true;render()});
q.addEventListener('blur',function(){setTimeout(function(){if(document.activeElement!==q){focused=false;render()}},120)});
q.addEventListener('input',function(){tab='all';render()});
q.addEventListener('keydown',function(e){if(e.key==='Enter'){addRecent(q.value);q.blur();render()}});
body.addEventListener('pointerdown',function(e){if(e.target.closest('[data-r],[data-rx],[data-act="clearall"]'))e.preventDefault()});
$('pfoot').addEventListener('click',function(e){var t=e.target.closest('[data-f]');if(t)fAct(t.dataset.f)});
body.addEventListener('click',function(e){
  var t;
  if(t=e.target.closest('[data-f]')){var a0=t.dataset.f;if(a0==='dates|'){toast('Date picker opens');return}if(a0==='city|'){toast('City list opens');return}fAct(a0);return}
  if(t=e.target.closest('[data-rx]')){e.stopPropagation();rec.splice(+t.dataset.rx,1);render();return}
  if(t=e.target.closest('[data-r]')){q.value=rec[+t.dataset.r];addRecent(q.value);q.blur();focused=false;tab='all';render();return}
  if(t=e.target.closest('[data-act]')){var a=t.dataset.act;
    if(a==='clearall'){rec=[];render()}
    else if(a==='reset'){if(lvl!=='All levels')lvl='All levels';else q.value='';render()}
    else if(a==='filters'){setSheet(true);sheetCount()}
    else if(a==='seeall'){sub=t.dataset.k;body.scrollTop=0;render()}
    return}
  if(t=e.target.closest('[data-sty]')){sub='Styles: '+t.dataset.sty;body.scrollTop=0;render();return}
  if(t=e.target.closest('[data-tab]')){tab=t.dataset.tab;render();return}
  if(t=e.target.closest('[data-lvl]')){lvl=t.dataset.lvl;render();return}
  if(t=e.target.closest('[data-ev]')){if(q.value.trim())addRecent(q.value);toast('Opens: '+t.dataset.ev);return}
});
document.querySelectorAll('.nb[data-t]').forEach(function(b){b.onclick=function(){toast(b.dataset.t)}});
$('jump').addEventListener('click',function(e){var b=e.target.closest('[data-s]');if(!b)return;var n=b.dataset.s;sub=null;ex.classList.add('open');lvl='All levels';tab='all';
 if(n==='1'){q.value='sens';focused=true}
 if(n==='2'){q.value='sens';focused=false;addRecent('sens')}
 if(n==='3'){q.value='zzqx';focused=true}
 if(n==='4'){q.value='';focused=true}
 render()});
})();
</script>
