# Approved mockup v7 (images stripped)

Reference only, not the brief. Inventory first: follow brief.md (write INVENTORY.md with file:line cited and GAPs before building, end with a coverage count).
```html
<title>Event page new look</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Libre+Franklin:wght@400;500;600;700;800;900&display=swap">
<style>
:root{--card:#1a2e2a;--line:rgba(179,138,78,.22);--brass:#b38a4e;--fg:#d8ccb0;--mut:#a59474}
*{box-sizing:border-box}
html{color-scheme:dark}
body{margin:0;background:#000;color:var(--fg);font:15px/1.4 "Libre Franklin",Roboto,system-ui,sans-serif}
main{width:390px;max-width:100%;margin:0 auto;padding-bottom:110px;position:relative}
button{font-family:inherit;cursor:pointer}
img{display:block;width:100%}
.states{display:flex;overflow-x:auto;gap:6px;padding:8px 8px 4px;background:#fff}
.states button{flex:0 0 auto;min-height:44px;padding:0 12px;border-radius:10px;border:1px solid #999;background:#fff;color:#000;font-size:12px;font-weight:600}
.states button.on{background:#000;color:#fff;border-color:#000}
.states.ppl{padding-top:0;padding-bottom:8px}
.top{position:relative}
.share{position:absolute;right:6px;top:114px;width:44px;height:44px;display:grid;place-items:center;background:none;border:0;color:#e8d5ab}
.area{background:linear-gradient(#1c2021,#161b1f);padding:0 8px 10px;line-height:1.35}
.row{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:8px}
.col{display:flex;flex-direction:column;gap:8px;min-width:0;height:362px}
.fly{height:362px;border-radius:18px;background:url(data:STRIPPED) no-repeat -8px 0/196px auto}
.tile{background:#1a2e2a;border:1px solid #2b3f3a;border-radius:18px}
.dc{display:grid;grid-template-columns:1fr 1fr;gap:8px;flex:none}
.dc .tile{height:88px;display:flex;flex-direction:column;align-items:center;justify-content:center}
.dc small{font-size:9px;font-weight:700;letter-spacing:.08em;color:#a59474}
.big{font-size:24px;font-weight:800;line-height:1.1}
.city{font-size:13px;font-weight:800;margin-top:2px}
.flag{font-size:22px;line-height:1}
.ven{flex:1;min-height:0;display:flex;flex-direction:column;gap:5px;padding:9px 8px}
.ven h3{margin:0;font-size:17px;font-weight:800;color:#eadfc4}
.addr{font-size:9px;font-weight:700;letter-spacing:.08em;color:#a59474;text-transform:uppercase;text-decoration:underline}
.photo{flex:1;min-height:40px;border-radius:10px;background:url(data:STRIPPED) no-repeat center/cover}
.walk{font-size:9px;font-weight:700;letter-spacing:.08em;color:#a59474;text-transform:uppercase}
.vbtns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
.vbtns:empty{display:none}
.vbtns button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;height:88px;padding:0 6px;text-align:center;font-size:9px;font-weight:700;letter-spacing:.08em;color:#a59474;text-transform:uppercase}
.vbtns .e{font-size:22px;line-height:1}
.scrim{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:11}
.pop{position:fixed;left:0;right:0;top:50%;transform:translateY(-50%);max-width:390px;margin:0 auto;background:#000;border:1px solid #333;box-shadow:0 20px 25px -5px rgba(0,0,0,.4);padding:24px;text-align:center;color:#fff;z-index:12}
.pop h3{margin:0;font-size:24px;font-weight:700;line-height:1;letter-spacing:-.025em;padding:0 24px}
.pop p{margin:8px 0 0;font-size:16px;line-height:24px;color:#ababab}
.pop .acts{display:flex;flex-direction:column;gap:12px;margin-top:40px}
.pop .acts button{width:100%;min-height:44px;border-radius:10px;border:1px solid transparent;background:none;color:#fff;font-size:14px;font-weight:600}
.pop .acts .p{background:#ffa600;color:#000}
.pop .acts .o{border-color:#333}
.pop .acts .g{font-weight:500}
.pop .x{position:absolute;right:4px;top:4px;width:44px;height:44px;background:none;border:0;color:#fff;opacity:.7;font-size:18px}
h2{text-align:center;text-transform:uppercase;letter-spacing:.04em;font-size:16px;font-weight:500;color:var(--brass);margin:0;padding:11px 0 9px}
.wrap{padding:0 7px}
.box{background:var(--card);border:1px solid var(--line);border-radius:22px;padding:16px}
.chat{padding:12px;text-align:center}
.wa{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:1.5px solid #25d366;border-radius:999px;background:transparent;color:var(--fg);font-weight:800;font-size:14px;padding:0 16.5px}
.wa svg{width:20px;height:20px;flex:none;color:#25d366}
.wa.other{border-color:var(--brass)}
.wa.other svg{color:var(--fg)}
.go{display:flex;align-items:center;justify-content:center;width:fit-content;max-width:100%;margin:16px auto 0;min-height:48px;padding:0 30px;border-radius:999px;border:1px solid transparent;background:linear-gradient(180deg,#ffd64b,#ffb200);color:#3a2603;font-weight:800;font-size:16px}
.go.on{background:rgba(179,138,78,.16);color:var(--fg);border-color:rgba(179,138,78,.6)}
.night{margin:0;text-align:center;font-weight:700;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
.ph{background:radial-gradient(circle at 50% 38%,#d9a57e 0 22%,transparent 23%),radial-gradient(circle at 50% 105%,#2b3f8f 0 48%,transparent 49%),#8b8f9c}
.glow{background:radial-gradient(120% 70% at 50% 0,rgba(255,190,60,.28),transparent 70%),var(--card);border-color:rgba(255,200,80,.35);text-align:center}
.num{font-weight:900;font-size:108px;line-height:1;background:linear-gradient(180deg,#ffe29a,#ff9d22);-webkit-background-clip:text;background-clip:text;color:transparent;margin:6px 0 0}
.sub{font:italic 22px Georgia,serif;margin:0;color:#f6ead0}
.stack{display:flex;justify-content:center;margin-top:16px}
.face{position:relative;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;flex:none;font-weight:800;font-size:17px;color:#23180a;border:2px solid var(--card)}
.face+.face{margin-left:-10px}
.c0{background:#ffc94a}.c1{background:#ff8a65}.c2{background:#7fd6c2}.c3{background:#c3a6ff}.c4{background:#ff9fc0}.c5{background:#9ecbff}.c6{background:#b9e27a}
.who{display:block;width:100%;background:none;border:0;padding:0;color:inherit;min-height:44px}
.names{display:block;margin:10px 0 0;color:var(--mut);font-size:14px}
.line{margin:14px 0 0;font-size:14px;color:var(--mut)}
.bad{color:#ffb454}
.sk{background:rgba(216,204,176,.12);border-radius:12px;margin:12px auto 0}
.buy{position:fixed;left:0;right:0;bottom:0;width:100%;max-width:390px;margin:0 auto;height:calc(58px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom);border:0;background:#ffc21f;color:#2c1d02;font-weight:800;font-size:15px;letter-spacing:.06em;z-index:5}
.buy.quiet{background:#243b36;color:#d8ccb0;cursor:default}
.buy.blank{background:#243b36;opacity:.6}
.else{position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom));margin:0 auto;max-width:390px;min-height:44px;display:flex;align-items:center;justify-content:center;background:#0b1513;color:var(--mut);font-size:13px;text-decoration:underline;z-index:5}
.dim{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9}
.sheet{position:fixed;left:0;right:0;bottom:0;max-width:390px;margin:0 auto;max-height:78vh;overflow:auto;background:#0a0a0b;border-radius:20px 20px 0 0;border-top:1px solid var(--brass);padding:8px 16px 20px;z-index:10}
.sheet h3{margin:8px 0;text-align:center;font-size:18px}
.cm-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:12px}
.cm-card{display:flex;flex-direction:column;align-items:center;padding:8px 3px;min-width:0;background:none;border:0;text-align:center}
.cm-ph{position:relative;width:68px;height:68px;border-radius:50%;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 50% 30%,#2a1f08,#0d0a06);font-size:26px;font-weight:800;color:#FFA600;margin-bottom:7px}
.cm-ph .ph{position:absolute;inset:0;border-radius:50%}
.cm-ph::after{content:"";position:absolute;inset:-4px;border-radius:50%;pointer-events:none;background:conic-gradient(#FFA600,transparent 28%,transparent 48%,#FFD58A 62%,transparent 80%,#FFA600);-webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 3.5px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,#0000 calc(100% - 3.5px),#000 calc(100% - 3px))}
.cm-nm{width:100%;font-size:12px;line-height:1.2;font-weight:600;overflow:hidden;overflow-wrap:anywhere;color:#e9dfc6}
@media (prefers-reduced-motion:no-preference){.cm-card .cm-ph::after{animation:spin 8s linear infinite}}
@keyframes spin{to{rotate:360deg}}
</style>
<div class="states" id="states"></div>
<div class="states ppl"><button data-n="7">7 people</button><button data-n="1">1 person</button><button data-n="0">Nobody</button><button data-n="23">23 people</button></div>
<main>
<div class="top"><img alt="Bachata Lounge" src="data:STRIPPED"><button class="share" aria-label="Share"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 13v7h14v-7"/></svg></button></div>
<div class="area">
<div class="row"><div class="fly" role="img" aria-label="Event flyer"></div>
<div class="col">
<div class="dc"><div class="tile"><small>FRIDAY</small><span class="big">18</span><small>DECEMBER</small></div><div class="tile"><span class="flag">&#127468;&#127463;</span><span class="city">LONDON</span></div></div>
<div class="tile ven"><h3>Magdalen Hall</h3><span class="addr">Purbrook Street, London SE1 3DQ</span><div class="photo"></div><span class="walk">12 min walk from London Bridge Station</span></div>
</div></div>
<div class="vbtns" id="vbtns"></div>
</div>
<img alt="Organiser, schedule, about and raffle" src="data:STRIPPED">
<div id="mid"></div>
<div id="level"><h2>Dance level at the Social</h2><img alt="What level was the dancing?" src="data:STRIPPED"></div>
<img alt="Tags, more events and footer" src="data:STRIPPED">
</main>
<div id="over"></div>
<script>
var WA='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5.050-1.320A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.15l-.3-.18-3 .79.8-2.92-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.14c-.25-.12-1.46-.72-1.68-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.04-.38-1.98-1.22-.73-.65-1.23-1.46-1.37-1.7-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.15.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.13-.56-1.35-.76-1.84-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.01 2.56c.12.17 1.75 2.67 4.24 3.75.59.26 1.05.41 1.41.52.59.19 1.13.16 1.56.1.48-.07 1.46-.6 1.67-1.18.21-.58.21-1.07.14-1.18-.06-.11-.22-.17-.47-.29z"/></svg>';
var CHAT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/></svg>';
var STATES=[['open','Signed in'],['mine','Tapped'],['out','Signed out'],['guest','Guest'],['unfin','Unfinished'],['noprof','No profile'],['saving','Saving'],['fail','Save failed'],['loading','Loading'],['loadfail','Load failed'],['ended','Ended'],['went','Ended, went'],['canc','Cancelled'],['paused','No names now'],['tg','Other chat'],['nochat','No chat link'],['nolink','No ticket link'],['sold','Sold out'],['notyet','Not on sale yet'],['choose','Choose a night'],['wait','Checking sales']];
function bar(){
  if(st==='ended'||st==='went'||st==='canc'||st==='paused'||st==='nolink')return '';
  if(st==='sold')return '<a class="else">Tickets elsewhere</a><button class="buy quiet" disabled>SOLD OUT</button>';
  if(st==='notyet')return '<button class="buy quiet" disabled>NOT YET</button>';
  if(st==='choose')return '<button class="buy quiet">CHOOSE A NIGHT</button>';
  if(st==='wait'||st==='loading')return '<div class="buy blank" aria-hidden="true"></div>';
  return '<button class="buy">TICKETS</button>';
}
var st='open',n=7,open=false,asked=false;
var N=['Urszula','Karla','Jaroslava','Jacqueline','Orlin','Rebecca','Sam','Ana','Luis','Mei','Tom','Priya','Nico','Bea','Omar','Lena','Jon','Ivy','Raf','Zoe','Ben','Mara','Theo'];
function $(i){return document.getElementById(i)}
function ico(d){return '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>'}
$('states').innerHTML=STATES.map(function(s){return '<button data-s="'+s[0]+'">'+s[1]+'</button>'}).join('');
function face(name,i){return name==='You'?'<span class="face ph"></span>':'<span class="face c'+(i%7)+'">'+name[0]+'</span>'}
function line(t,c){return '<p class="line'+(c?' '+c:'')+'">'+t+'</p>'}
function btn(t,a){return '<button class="go"'+(a||'')+'>'+t+'</button>'}
function draw(){
  var me=st==='mine'||st==='went', past=st==='ended'||st==='went', canc=st==='canc';
  var people=N.slice(0,n); if(me)people=['You'].concat(people);
  var total=people.length, h='';
  $('vbtns').innerHTML=(past||canc||st==='paused')?'':'<button class="tile"><span class="e">&#128204;</span>Get directions</button><button class="tile"><span class="e">&#128198;</span>Add to calendar</button>';
  if(!(st==='nochat'||past||canc))h+='<h2>Group chat</h2><div class="wrap"><div class="box chat">'+(st==='tg'?'<button class="wa other">'+CHAT:'<button class="wa">'+WA)+'Join the event&rsquo;s group chat</button></div></div>';
  h+='<h2>'+(past?'Who went':'Who&rsquo;s going')+'</h2><div class="wrap"><div class="box glow"><p class="night">Friday 18 Dec</p>';
  var who=total<3?people.join(' and '):people.slice(0,2).join(', ')+' and '+(total-2)+' others';
  var stack=total?'<button class="who" data-open><span class="stack">'+people.slice(0,5).map(face).join('')+'</span><span class="names">'+who+' &rsaquo;</span></button>':'';
  if(st==='loading'){
    h+='<div class="sk" style="width:120px;height:100px"></div><div class="sk" style="width:200px;height:46px"></div><div class="sk" style="width:180px;height:48px;margin-top:16px"></div>';
  }else if(st==='loadfail'){
    h+=line('Couldn&rsquo;t load who&rsquo;s going. <u>Try again</u>','bad')+btn('I&rsquo;m going',' data-me');
  }else if(canc){
    h+=(total?'<p class="num">'+total+'</p><p class="sub">had said they were going</p>':'')+line('The organiser cancelled this night.','bad');
  }else if(past){
    h+=(total?'<p class="num">'+total+'</p><p class="sub">went</p>'+stack:'<p class="sub">No one said they were going</p>')+(me?'<div class="go on" role="status">&#10003; You went</div>':line('This night is over.'));
  }else{
    h+=total?'<p class="num">'+total+'</p><p class="sub">going</p>'+stack:'<p class="num">1st</p><p class="sub">will it be you?</p>';
    if(me)h+='<div class="go on" role="status">&#10003; You&rsquo;re going</div>';
    else if(st==='saving')h+='<div class="go on" role="status">Saving&hellip;</div>';
    else if(st==='paused')h+=line('This event isn&rsquo;t taking names right now.');
    else h+=btn('I&rsquo;m going',st==='out'||st==='guest'||st==='unfin'||st==='noprof'?' data-ask':' data-me')+(st==='fail'?line('Couldn&rsquo;t save. Check your connection and try again.','bad'):'');
  }
  $('mid').innerHTML=h+'</div></div>';
  var o=bar();
  if(open)o+='<div class="dim" data-close></div><div class="sheet"><h3>'+total+(past?' went':' going')+'</h3><div class="cm-grid">'+people.map(function(p){return '<button class="cm-card"><span class="cm-ph">'+(p==='You'?'<span class="ph"></span>':p[0])+'</span><span class="cm-nm">'+p+'</span></button>'}).join('')+'</div><button class="go on" data-close>Close</button></div>';
  var ask=st==='unfin'?['Add your city and photo to say you&rsquo;re going.','<button class="p">Finish your profile</button>']:st==='noprof'?['Your account has no dancer profile yet. Set it up to say you&rsquo;re going.','<button class="p">Set up my profile</button>']:['Sign in or create a free account. Your first name shows on the nights you&rsquo;re going to.','<button class="p">Sign in</button><button class="o">Create account</button>'];
  if(asked)o+='<div class="scrim" data-shut></div><div class="pop" role="dialog" aria-label="Say you&rsquo;re going"><button class="x" aria-label="Close" data-shut>&#10005;</button><h3>Say you&rsquo;re going</h3><p>'+ask[0]+'</p><div class="acts">'+ask[1]+'<button class="g" data-shut>Continue browsing</button></div></div>';
  $('over').innerHTML=o;
  [].forEach.call(document.querySelectorAll('[data-s]'),function(b){b.classList.toggle('on',b.dataset.s===st)});
  [].forEach.call(document.querySelectorAll('[data-n]'),function(b){b.classList.toggle('on',+b.dataset.n===n)});
}
document.addEventListener('click',function(e){
  var t=e.target.closest('button,[data-close],[data-shut]'); if(!t)return;
  if(t.hasAttribute('data-open'))open=true;
  else if(t.hasAttribute('data-close'))open=false;
  else if(t.dataset.s){st=t.dataset.s;asked=false}
  else if(t.hasAttribute('data-ask'))asked=true;
  else if(t.hasAttribute('data-shut'))asked=false;
  else if(t.dataset.n!==undefined)n=+t.dataset.n;
  else if(t.hasAttribute('data-me'))st='mine';
  else return;
  draw();
});
draw();
</script>

```
