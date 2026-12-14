# SPEC raffle-win-fixes2: exact mockup source (script-extracted from the frozen mockup; images replaced by data:X)
Cases: ticket, scanned, noflyer, fail, claimed. Frame 390x844. The .top/.nav/.friend/.qr stand-ins are not changes.

```html
<title>Raffle ticket flyers</title>
<meta name="claude:search" content="Mockup of the fixed raffle winner screens on a phone: ticket with event flyer, scanned at the door, no flyer, load failed, and the already claimed prize page. Tap a screen name to switch.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@400;600;800&family=Fraunces:wght@700&display=swap">
<style>
/* one phone, two switches: option and flyer shape */
:root{--page:#f1eadb;--ink:#161210;--soft:#6c6258;--card:#272020;--cream:#f6efe2;--muted:#b9ada0;--coral:#ff6f5e;--gold:#f2b441;--nav:#fdf9ee;--red:#dc3a26;--text:'Bricolage Grotesque',system-ui,sans-serif;--title:'Fraunces',Georgia,serif}
body{background:var(--page);color:var(--ink);font:16px/1.4 var(--text)}
main{max-width:420px;margin:0 auto;padding-block:16px 40px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
h1{font:800 22px/1.2 var(--text);margin:0 0 6px}
p{margin:0 0 12px;color:var(--soft)}
.row{flex-wrap:wrap;display:flex;gap:6px;margin-bottom:8px}
.row button{flex:1 1 28%;font:600 14px var(--text);padding:11px 4px;border:2px solid var(--ink);border-radius:10px;background:transparent;color:var(--ink);cursor:pointer}
.row button[aria-pressed=true]{background:var(--ink);color:var(--cream)}
button:focus-visible{outline:3px solid var(--red);outline-offset:2px}
#why{color:var(--ink);min-height:4.2em;margin-top:4px}
#fit{position:relative;overflow:hidden}
#phone{position:absolute;left:0;top:0;width:390px;height:844px;background:var(--page);border:2px solid var(--ink);border-radius:28px;overflow:hidden;transform-origin:0 0;box-sizing:border-box}
.top{height:50px;border-bottom:3px solid var(--ink);display:flex;align-items:center;justify-content:flex-end;padding:0 14px;font-weight:800;font-size:13px}
.hi{margin:14px 12px 4px;font:600 14px var(--text);color:var(--soft)}
.head{margin:0 12px 18px;font:700 26px/1.2 var(--title)}
.tk{margin:0 12px;border-radius:22px;overflow:hidden;background:var(--card);color:var(--cream);box-shadow:0 10px 26px #0004}
.pic{position:relative;overflow:hidden;background:#000}
.blur{position:absolute;inset:-20px;width:calc(100% + 40px);height:calc(100% + 40px);object-fit:cover;filter:blur(18px) brightness(.6);max-width:none}
.fly{position:relative;display:block;width:100%;height:100%;object-fit:contain}
.chip{position:absolute;left:12px;top:12px;background:var(--gold);color:#3a2503;font-weight:800;font-size:12px;border-radius:12px;padding:8px 10px}
.info{padding:14px 17px 12px}
.info b{display:block;font:700 22px var(--title)}
.info span{display:block;color:var(--muted);font-size:14px;margin-top:4px}
.cut{border-top:2px dashed #ffffff22;margin:0 12px}
.qr{display:flex;gap:14px;padding:16px}
.code{width:92px;height:92px;border-radius:6px;background:#fff;padding:8px;box-sizing:border-box}
.code i{display:block;width:100%;height:100%;background:repeating-conic-gradient(#000 0 25%,#fff 0 50%) 0 0/12px 12px}
.qr strong{display:block;font-size:17px}
.qr small{display:block;color:var(--muted);font-size:13px}
.big{display:inline-block;margin-top:10px;background:var(--coral);color:#2b0b05;font-weight:800;font-size:13px;border-radius:14px;padding:10px 14px}
.friend{margin:12px 12px 0;background:var(--card);color:var(--cream);text-align:center;border-radius:14px;padding:16px;font-weight:800}
.nav{position:absolute;left:0;right:0;bottom:0;height:86px;background:var(--nav);border-top:3px solid var(--ink);display:flex;align-items:center;justify-content:space-around;font:800 24px var(--text);color:var(--soft)}
.nav em{font-style:normal;color:var(--red);border:3px solid var(--red);border-radius:6px;padding:2px 20px}
.stamp{position:absolute;inset:0;display:grid;place-items:center;background:rgba(20,60,40,.55)}
.stamp em{font:700 32px var(--title);font-style:normal;color:#fff;border:4px solid #fff;border-radius:14px;padding:4px 18px;rotate:-8deg}
.grad{position:absolute;inset:0;display:grid;place-items:center;background:linear-gradient(160deg,#5b1535,#dc3a32 55%,#f2b441);color:#fff;font:700 24px var(--title)}
.tick{width:92px;height:92px;border-radius:50%;background:#173526;color:#62d39d;display:grid;place-items:center;font-size:46px;flex:none}
.fail{margin:18px 12px;border:2px solid var(--ink);border-radius:14px;padding:14px;background:var(--nav);font-weight:600}
.fail button{display:block;width:100%;margin-top:12px;min-height:44px;font:800 15px var(--text);border:0;border-radius:12px;background:var(--coral);color:#2b0b05}
.hist{margin:18px 28px;font-weight:800;font-size:34px;line-height:1}
.hist small{display:block;font-size:12px;color:var(--red);margin-bottom:8px}
.dead{position:absolute;inset:0;background:#150a1c;color:#f7ecd9;display:flex;flex-direction:column;text-align:center;padding:0 20px 24px}
.dead .bar{margin:0 -20px;height:114px;background:#030201;border-bottom:2px solid #c8860a;display:grid;place-items:center;font-weight:800}
.dead .mid{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px}
.dead .ico{width:104px;height:104px;border-radius:50%;border:1px solid #fff3;background:#ffffff14;display:grid;place-items:center;font-size:44px}
.dead h2{margin:0;font:800 34px/1.05 var(--text)}
.dead p{margin:0;max-width:300px;color:#f7ecd9b3;font-size:16px}
.dead .go{height:56px;border-radius:18px;background:#25d366;color:#0b2e17;display:grid;place-items:center;font-weight:800;font-size:17px;flex:none}
.dead .quiet{height:44px;display:grid;place-items:center;text-decoration:underline;font-weight:600;flex:none}
</style>
<main>
<h1>Raffle winner fixes</h1>
<div class="row" id="screens"><button data-v="ticket" aria-pressed="true">Ticket</button><button data-v="scanned" aria-pressed="false">Scanned</button><button data-v="noflyer" aria-pressed="false">No flyer</button><button data-v="fail" aria-pressed="false">Didn't load</button><button data-v="claimed" aria-pressed="false">Prize page</button></div>
<div class="row" id="shapes"><button data-s="usual" aria-pressed="true">Usual flyer</button><button data-s="tall" aria-pressed="false">Very tall</button><button data-s="wide" aria-pressed="false">Wide</button></div>
<p id="why" aria-live="polite"></p>
<div id="fit"><div id="phone"></div></div>
<p style="margin-top:12px">The flyer and night name are not matched. The square code is a stand-in. All of this goes behind a switch.</p>
</main>
<script>
const F={"usual":{"src":"data:X","r":0.8},"tall":{"src":"data:X","r":0.56},"wide":{"src":"data:X","r":0}};
const WHY={
ticket:'Your pick C: the whole flyer in the same height as before. The greeting and headline are now dark, so you can read them. The "You won" headline gets the same colour.',
scanned:'After the door scans the winner. No name hiding behind the stamp.',
noflyer:'A night with no flyer keeps the colour block. Once scanned, the name leaves the block so the stamp does not cover it.',
fail:'If the free night does not load, the winner now sees why and can try again. Today it vanishes. A dancer with no win can see this too, so it does not promise a ticket.',
claimed:'Buttons stay on the first screen. The words now say "us", because the button messages us. The cancelled and ended pages change the same way.'};
let v='ticket',s='usual';
const $=id=>document.getElementById(id);
const chrome=x=>'<div class="top">Dancer</div>'+x+'<div class="nav"><em>Home</em><span>Nights</span><span>Me</span></div>';
function ticket(scanned,noflyer){
  const pic=(noflyer?'<div class="grad">'+(scanned?'':'El Grande')+'</div>':'<img class="blur" alt="" src="'+F[s].src+'"><img class="fly" alt="Event flyer" src="'+F[s].src+'">')+(scanned?'<div class="stamp"><em>YOU\u2019RE IN</em></div>':'<div class="chip">FREE ENTRY</div>');
  const stub=scanned?'<div class="tick">\u2713</div><div style="align-self:center"><strong>The door has scanned you</strong><small>Nothing more to show. Go and dance.</small></div>':'<div class="code"><i></i></div><div><strong>Tap to show at the door</strong><small>Opens big and bright</small><span class="big">Make it big</span></div>';
  return chrome('<div class="hi">Good evening, Walk</div><div class="head">'+(scanned?'You\u2019re in. Enjoy the night!':'Your free night is in 4 days')+'</div><div class="tk"><div class="pic" style="height:170px">'+pic+'</div><div class="info"><b>El Grande</b><span>Friday 18 Dec, 10:30 pm</span><span>Scala</span></div><div class="cut"></div><div class="qr">'+stub+'</div></div><div class="friend">Tell a friend</div>');
}
const SCREEN={
 ticket:()=>ticket(false,false),
 scanned:()=>ticket(true,false),
 noflyer:()=>ticket(false,true),
 fail:()=>chrome('<div class="fail" role="alert">Your free night didn\u2019t load, if you have one. Check your connection.<button type="button">Retry</button></div><div class="hist"><small>YOUR DANCE HISTORY</small>0 nights out</div>'),
 claimed:()=>'<div class="dead"><div class="bar">Bachata Calendar</div><div class="mid"><div class="ico">\uD83D\uDD12</div><h2>Already claimed</h2><p>This prize was claimed by a different account. Message us if that was not you.</p></div><div class="go">Message us on WhatsApp</div><div class="quiet">See what is on</div></div>'
};
function draw(){$('phone').innerHTML=SCREEN[v]();$('why').textContent=WHY[v];$('shapes').hidden=!(v==='ticket'||v==='scanned');fit();}
function fit(){const k=Math.min(1,$('fit').clientWidth/390);$('phone').style.transform='scale('+k+')';$('fit').style.height=844*k+'px';}
for(const [row,key] of [['screens','v'],['shapes','s']]) $(row).addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
  for(const x of $(row).children)x.setAttribute('aria-pressed',x===b);
  if(key==='v')v=b.dataset.v;else s=b.dataset.s;draw();});
addEventListener('resize',fit);
draw();
</script>
```
