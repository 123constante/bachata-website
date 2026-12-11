<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Organiser photo header</title>
<style>
:root{--ground:#0C0A0D;--card:#17131A;--ink:#F6F1EA;--gold:#E7BE6E;--muted:#C9BFB2;--border:#ffffff26}
*{box-sizing:border-box}
body{margin:0;background:#0a0a0f;color:#ECECF1;font-family:Inter,system-ui,sans-serif}
.ctl{display:flex;flex-wrap:wrap;gap:6px;padding:10px;justify-content:center}
.ctl button{font:700 13px Inter,sans-serif;min-height:44px;padding:0 12px;border-radius:999px;border:1px solid #3A3A44;background:#0F0F12;color:#ECECF1}
.ctl button small{font-weight:500;opacity:.7;font-size:11px}
.ctl button[aria-pressed=true]{background:#B79CFB;color:#1E0A4D;border-color:#B79CFB}
.ctl p{width:100%;text-align:center;margin:0;font-size:12px;color:#9a9aa8}
.phone{width:390px;height:844px;margin:8px auto;border:1px solid #3A3A44;border-radius:28px;overflow:hidden;position:relative;background:var(--ground)}
.scr{position:absolute;inset:0;overflow-y:auto;scrollbar-width:none;z-index:1}.scr::-webkit-scrollbar{display:none}
.pbg{position:absolute;left:0;right:0;top:0;height:390px;overflow:hidden;z-index:0;pointer-events:none;will-change:transform,opacity;-webkit-mask-image:radial-gradient(110% 96% at 50% 0%,#000 55%,transparent 100%);mask-image:radial-gradient(110% 96% at 50% 0%,#000 55%,transparent 100%)}
.bgi{position:absolute;inset:0;background-size:cover;background-position:center}
.bgi.none{background:linear-gradient(160deg,#5a4320,#0C0A0D 80%)}
.bgi.none{display:flex;align-items:center;justify-content:center;padding-bottom:90px;font:700 96px Fraunces,Georgia,serif;color:#E7BE6E}
.bgi.blur{inset:-40px;filter:blur(30px) brightness(.5) saturate(1.2)}
.fg{position:absolute;left:24px;right:24px;top:70px;height:200px;background-size:contain;background-repeat:no-repeat;background-position:center;filter:drop-shadow(0 8px 24px #0009)}
.scrim{position:absolute;inset:0;background:linear-gradient(transparent 50%,var(--gd,rgba(12,10,13,.9)) 100%)}
.pen{position:absolute;z-index:3;width:44px;height:44px;border-radius:50%;border:1px solid #ffffff55;background:rgba(0,0,0,.55);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:#fff;font-size:18px;display:none;align-items:center;justify-content:center}
.mgr .pen{display:flex}
.top{position:relative}.pen.ph{right:12px;bottom:12px}
.row{display:flex;align-items:center;justify-content:center;gap:4px;max-width:100%}
.chips{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center}
.chip{font-size:11px;font-weight:700;color:var(--ink);padding:2px 8px;border-radius:100px;background:rgba(231,190,110,.16);border:1px solid rgba(231,190,110,.35);white-space:nowrap}
.chip.m{font-size:12px;color:var(--gold);background:none;border-color:rgba(231,190,110,.5)}
.who h1{overflow-wrap:anywhere;text-wrap:balance;min-width:0}
.who h1.long{font-size:34px;line-height:1.02}
.bio{margin:0;font-size:13px;line-height:1.4;color:rgba(246,241,234,.78);font-weight:500}
.bio.clamp{display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.more{background:none;border:0;color:var(--gold);font:700 13px Inter,sans-serif;min-height:44px;padding:0 12px}
.pen.ab{position:static;margin:4px auto 0}
.eq{display:flex;align-items:flex-end;gap:3px;height:44px;padding:0 4px;opacity:.16;margin-top:14px}.eq i{flex:1;min-width:2px;border-radius:2px 2px 0 0;background:linear-gradient(180deg,#FBEFC4,#E7BE6E 55%,#FF6A2C)}
.stats{display:flex;justify-content:space-around;margin:0 12px;padding:12px 4px;border-top:1px solid #ffffff1f;border-bottom:1px solid #ffffff1f}.stats div{text-align:center}.stats b{display:block;font:600 24px Fraunces,Georgia,serif;color:var(--gold)}.stats small{font-size:11px;color:var(--muted);letter-spacing:.08em;text-transform:uppercase}
.bar{position:absolute;top:0;left:0;right:0;z-index:6;height:56px;display:flex;align-items:center;justify-content:space-between;padding:0 10px;pointer-events:none}
.bar a{pointer-events:auto;min-height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;padding:0 14px;border-radius:999px;background:rgba(0,0,0,.45);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);border:1px solid #ffffff40;font-weight:700;font-size:14px;color:#fff;text-decoration:none}
.top{height:290px}
.who{position:relative;z-index:2;text-align:center;padding:0 16px}
.who .meta{font-size:11px;font-weight:700;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
.who h1{margin:6px 0 8px;font:600 40px/1 Fraunces,Georgia,serif;color:var(--ink);text-shadow:0 2px 16px #000b}
.who p{margin:0;font-size:14px;color:var(--muted)}
.body{padding:18px 12px 40px;display:flex;flex-direction:column;gap:12px}
.sec{background:var(--card);border:1px solid var(--border);border-radius:18px;padding:14px 12px}
.sec h2{margin:0 0 8px;font:600 22px/1.15 Fraunces,Georgia,serif}
.ev{display:flex;gap:12px;align-items:center;min-height:60px;padding:8px 12px;border-radius:14px;background:#ffffff12;border-left:4px solid var(--gold);margin-bottom:6px}
.ev b{font-size:15px;display:block}.ev small{font-size:13px;color:var(--muted)}
.ev .d{font:700 20px Fraunces,Georgia,serif;color:var(--gold);min-width:44px}
.sec p{margin:0;font-size:14px;line-height:1.5;color:var(--muted)}
.note{text-align:center;font-size:12px;color:#9a9aa8;margin:4px 0 20px}
</style></head><body>
<div class="ctl" id="ctl">
<p>Square logos fill the picture, wide ones sit whole on a blurred copy</p>
<button data-g="logo" data-v="0" aria-pressed="true">Bachata Playground <small>1409x1409</small></button><button data-g="logo" data-v="1" aria-pressed="false">Strength Flow <small>1566x305</small></button><button data-g="logo" data-v="2" aria-pressed="false">Salsateca <small>131x73</small></button><button data-g="logo" data-v="3" aria-pressed="false">La Fabrica <small>498x303</small></button><button data-g="logo" data-v="4" aria-pressed="false">Sensual UK <small>278x247</small></button><button data-g="logo" data-v="5" aria-pressed="false">Bachazouk UK <small>350x124</small></button>
<p>Other cases</p>
<button data-g="logo" data-v="none" aria-pressed="false">No logo</button>
<p>Who is looking</p>
<button data-g="who" data-v="v" aria-pressed="true">Visitor</button><button data-g="who" data-v="m" aria-pressed="false">Owner / manager (pencils)</button>
<p>Name</p>
<button data-g="nm" data-v="s" aria-pressed="true">Normal name</button><button data-g="nm" data-v="l" aria-pressed="false">Very long name</button>
<p>Marks on the page</p>
<button data-g="bd" data-v="0" aria-pressed="true">None</button><button data-g="bd" data-v="m" aria-pressed="false">Managed</button><button data-g="bd" data-v="fm" aria-pressed="false">Full profile + Managed</button>
<p>Bio</p>
<button data-g="bio" data-v="s" aria-pressed="true">Short</button><button data-g="bio" data-v="l" aria-pressed="false">Long (3 lines, then more)</button><button data-g="bio" data-v="0" aria-pressed="false">No bio</button>
<button id="sc" data-f="scrolled">Show scrolled</button>
</div>
<div class="phone">
 <div class="pbg" id="pbg"><div class="bgi" id="bg"></div><div class="fg" id="fg" hidden></div><div class="scrim"></div></div>
 <div class="scr" id="scr">
  <div class="top"><button class="pen ph" aria-label="Change photo">&#9998;</button></div>
  <div class="who">
   <div class="chips"><span class="meta">Organiser &middot; London</span><button class="pen" style="position:static" aria-label="Change city">&#9998;</button><span class="chip" id="cfp" hidden>Full profile</span><span class="chip m" id="cmg" hidden>&#10003; Managed</span></div>
   <div class="row" style="margin:6px 0 8px"><h1 id="name" style="margin:0">Bachata Playground</h1><button class="pen" style="position:static;flex:none" aria-label="Change name">&#9998;</button></div>
   <p class="bio" id="bio">Socials, classes and festivals across London</p><button class="more" id="more" hidden>more</button><button class="pen ab" aria-label="Change about">&#9998;</button>
  </div>
  <div class="stats" data-f="stats"><div><b>48</b><small>Nights</small></div><div><b>3</b><small>Upcoming</small></div><div><b>2019</b><small>Since</small></div></div>
  <div class="body">
   <section class="sec" data-f="events"><h2>Next events</h2>
    <div class="ev"><span class="d">19 Dec</span><span><b>Friday Social</b><small>Doors 20:00 &middot; Sala Equis</small></span></div>
    <div class="ev"><span class="d">27 Dec</span><span><b>Christmas Bachata Night</b><small>Doors 21:00 &middot; The Loft</small></span></div></section>
   <section class="sec" data-f="about"><h2>About</h2><p>Example text. Weekly bachata socials with a beginners class first, friendly crowd, good floor.</p></section>
   <section class="sec" data-f="links"><h2>Find them</h2><p>instagram.com/example &middot; example.co.uk</p></section>
   <div style="height:520px"></div>
  </div>
  <p class="note">Example text. Logos are real organiser logos from the site.</p>
 </div>
</div>
<script>
var LOGOS=[{"n": "Bachata Playground", "u": "data:IMG", "w": 1409, "h": 1409}, {"n": "Strength Flow", "u": "data:IMG", "w": 1566, "h": 305}, {"n": "Salsateca", "u": "data:IMG", "w": 131, "h": 73}, {"n": "La Fabrica", "u": "data:IMG", "w": 498, "h": 303}, {"n": "Sensual UK", "u": "data:IMG", "w": 278, "h": 247}, {"n": "Bachazouk UK", "u": "data:IMG", "w": 350, "h": 124}];
var S={logo:'0',who:'v',nm:'s',bd:'0',bio:'s'};var open=false;var LN='The Original Bachata Sensual Dance Company of London & Surrounding Areas';var LB='Weekly bachata socials with a beginners class first, friendly crowd and a good floor. We run Friday nights in Shoreditch, monthly weekenders in Brighton and a yearly festival. Everyone is welcome, with or without a partner, and our team teaches every level from first step to advanced musicality.';

LOGOS.forEach(function(L){var im=new Image();im.onload=function(){var c=document.createElement('canvas');c.width=c.height=8;var x=c.getContext('2d');x.drawImage(im,0,0,8,8);var d=x.getImageData(0,0,8,8).data,r=0,g=0,b=0,n=0;for(var i=0;i<d.length;i+=4){if(d[i+3]>40){r+=d[i];g+=d[i+1];b+=d[i+2];n++}}n=n||1;L.t=[Math.round(r/n*.2+4),Math.round(g/n*.2+4),Math.round(b/n*.2+4)];render()};im.src=L.u});
function render(){
 var bg=document.getElementById('bg'),nm=document.getElementById('name');
 if(S.logo==='none'){document.getElementById('fg').hidden=true;bg.className='bgi none';bg.style.backgroundImage='none';bg.textContent='BP';nm.textContent='Bachata Playground';}
 else{var L=LOGOS[+S.logo];var fg=document.getElementById('fg'),r=L.w/L.h,sq=r>0.85&&r<1.2;bg.textContent='';bg.style.backgroundImage='url('+L.u+')';
  if(sq){bg.className='bgi';fg.hidden=true}else{bg.className='bgi blur';fg.hidden=false;fg.style.backgroundImage='url('+L.u+')'}nm.textContent=L.n;}
 var ph=document.querySelector('.phone');ph.classList.toggle('mgr',S.who==='m');
 if(S.nm==='l'){nm.textContent=LN;nm.classList.add('long')}else nm.classList.remove('long');
 document.getElementById('cfp').hidden=S.bd!=='fm';document.getElementById('cmg').hidden=S.bd==='0';
 var bio=document.getElementById('bio'),mo=document.getElementById('more'),ab=document.querySelector('.pen.ab');
 bio.hidden=S.bio==='0';mo.hidden=true;bio.classList.remove('clamp');
 if(S.bio==='s')bio.textContent='Socials, classes and festivals across London';
 if(S.bio==='l'){bio.textContent=LB;if(!open){bio.classList.add('clamp');mo.hidden=false}}
 ab.style.display=S.who==='m'?'flex':'none';
 document.getElementById('scr').scrollTop=0;sync();
}
function sync(){var y=document.getElementById('scr').scrollTop,p=document.getElementById('pbg');p.style.transform='translateY('+(-y*0.5)+'px)';p.style.opacity=Math.max(0,1-y/420)}
document.getElementById('scr').addEventListener('scroll',sync);
document.getElementById('ctl').addEventListener('click',function(e){var b=e.target.closest('button');if(!b||!b.dataset.g)return;S[b.dataset.g]=b.dataset.v;
 document.querySelectorAll('[data-g="'+b.dataset.g+'"]').forEach(function(x){x.setAttribute('aria-pressed',x===b)});render()});
document.getElementById('more').onclick=function(){open=true;render()};
document.getElementById('sc').onclick=function(){document.getElementById('scr').scrollTop=260;sync()};
render();
</script></body></html>