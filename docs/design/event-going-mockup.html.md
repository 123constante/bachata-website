<title>Who's going states</title>
<style>
:root{--bg:#101f1c;--card:#1a2e2a;--line:rgba(179,138,78,.22);--brass:#b38a4e;--fg:#d8ccb0;--mut:#a59474}
*{box-sizing:border-box}
html{color-scheme:dark}
body{margin:0;background:#0b1513;color:var(--fg);font:15px/1.4 Roboto,system-ui,sans-serif}
main{max-width:430px;margin:0 auto;padding:0 16px 150px}
.pick{background:#000;margin:6px -16px 0;padding:4px 16px;border-bottom:1px solid var(--brass)}
.seg{display:flex;gap:6px;margin:4px 0}
.seg button,.states button{flex:1;min-height:44px;border-radius:10px;border:1px solid #555;background:#161616;color:#eee;font:600 12px Roboto,system-ui,sans-serif;padding:2px}
.seg button.on,.states button.on{background:#fff;color:#000;border-color:#fff}
.states{display:flex;overflow-x:auto;gap:6px;padding:8px 0 2px}
.states button{flex:0 0 auto;padding:0 14px}
h2{text-align:center;text-transform:uppercase;letter-spacing:.06em;font-size:16px;color:var(--brass);margin:22px 0 10px}
.box{background:var(--card);border:1px solid var(--line);border-radius:18px;padding:16px}
.chat{padding:12px;text-align:center}
.wa{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;border:1.5px solid #25d366;border-radius:999px;background:transparent;color:var(--fg);font:800 14px Roboto,system-ui,sans-serif;padding:0 16.5px}
.wa svg{width:20px;height:20px;flex:none;color:#25d366}
.wa.other{border-color:var(--brass)}
.wa.other svg{color:var(--fg)}
.go{display:block;width:100%;min-height:52px;border-radius:999px;border:1px solid transparent;background:linear-gradient(180deg,#ffd64b,#ffb200);color:#3a2603;font:800 16px Roboto,system-ui,sans-serif;margin-top:16px}
.done{display:flex;align-items:center;justify-content:center}
.go.on{background:rgba(179,138,78,.16);color:var(--fg);border-color:rgba(179,138,78,.6)}
.night{margin:0;text-align:center;font:700 12px Roboto,system-ui,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}
.ph{background:radial-gradient(circle at 50% 38%,#d9a57e 0 22%,transparent 23%),radial-gradient(circle at 50% 105%,#2b3f8f 0 48%,transparent 49%),#8b8f9c}
.glow{background:radial-gradient(120% 70% at 50% 0,rgba(255,190,60,.28),transparent 70%),var(--card);border-color:rgba(255,200,80,.35);text-align:center}
.num{font:900 108px/1 Roboto,system-ui,sans-serif;background:linear-gradient(180deg,#ffe29a,#ff9d22);-webkit-background-clip:text;background-clip:text;color:transparent;margin:6px 0 0}
.sub{font:italic 22px Georgia,serif;margin:0;color:#f6ead0}
.stack{display:flex;justify-content:center;margin-top:16px}
.face{position:relative;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;flex:none;font:800 17px Roboto,system-ui,sans-serif;color:#23180a;border:2px solid var(--card)}
.face+.face{margin-left:-10px}
.c0{background:#ffc94a}.c1{background:#ff8a65}.c2{background:#7fd6c2}.c3{background:#c3a6ff}.c4{background:#ff9fc0}.c5{background:#9ecbff}.c6{background:#b9e27a}
.who{display:block;width:100%;background:none;border:0;padding:0;color:inherit;font:inherit;min-height:44px}
.names{display:block;margin:10px 0 0;color:var(--mut);font-size:14px}
.line{margin:14px 0 0;font-size:14px;color:var(--mut)}
.bad{color:#ffb454}
.sk{background:rgba(216,204,176,.12);border-radius:12px;margin:12px auto 0}
.lvl{text-align:center}
.lvl .w{letter-spacing:.5em;color:#e9c46a;font-weight:700;font-size:13px}
.lvl .big{font:900 74px/1 Roboto,system-ui,sans-serif;color:#ffab2e}
.go.buy{position:fixed;left:0;right:0;bottom:0;max-width:430px;width:100%;min-height:58px;margin:0 auto;border:0;border-radius:0;background:#ffc21f;color:#2c1d02;font-size:15px;letter-spacing:.06em;cursor:pointer}
.go.buy:active{filter:brightness(.85)}
.go.buy{height:calc(58px + env(safe-area-inset-bottom));padding-bottom:env(safe-area-inset-bottom)}
.go.buy.quiet{background:#243b36;color:#d8ccb0;cursor:default}
.go.buy.quiet:active{filter:none}
.go.buy.blank{background:#243b36;opacity:.6}
.else{position:fixed;left:0;right:0;bottom:calc(58px + env(safe-area-inset-bottom));margin:0 auto;max-width:430px;min-height:44px;display:flex;align-items:center;justify-content:center;background:var(--bg);color:var(--mut);font-size:13px;text-decoration:underline}
.dim{position:fixed;inset:0;background:rgba(0,0,0,.65);z-index:9}
.sheet{position:fixed;left:0;right:0;bottom:0;max-width:430px;margin:0 auto;max-height:78vh;overflow:auto;background:var(--card);border-radius:20px 20px 0 0;border-top:1px solid var(--brass);padding:8px 16px 20px;z-index:10}
.sheet h3{margin:8px 0;text-align:center;font-size:18px}
.sheet{background:#0a0a0b}
.cm-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-bottom:12px}
.cm-card{display:flex;flex-direction:column;align-items:center;padding:8px 3px;min-width:0;background:none;border:0;border-radius:10px;text-align:center;font-family:Roboto,system-ui,sans-serif}
.cm-ph{position:relative;width:68px;height:68px;border-radius:50%;display:grid;place-items:center;flex:none;background:radial-gradient(circle at 50% 30%,#2a1f08,#0d0a06);box-shadow:0 0 16px rgba(255,166,0,.22);font-size:26px;font-weight:800;color:#FFA600;margin-bottom:7px}
.cm-ph .ph{position:absolute;inset:0;border-radius:50%}
.cm-ph::after{content:"";position:absolute;inset:-4px;border-radius:50%;pointer-events:none;background:conic-gradient(#FFA600,transparent 28%,transparent 48%,#FFD58A 62%,transparent 80%,#FFA600);-webkit-mask:radial-gradient(farthest-side,#0000 calc(100% - 3.5px),#000 calc(100% - 3px));mask:radial-gradient(farthest-side,#0000 calc(100% - 3.5px),#000 calc(100% - 3px))}
.cm-nm{width:100%;font-size:12px;line-height:1.2;font-weight:600;overflow:hidden;overflow-wrap:anywhere;background:linear-gradient(100deg,#e9dfc6 40%,#fff 50%,#e9dfc6 60%) 0 0/250% 100%;-webkit-background-clip:text;background-clip:text;color:transparent}
@media (prefers-reduced-motion:no-preference){
.cm-card .cm-ph::after{animation:cmRdSpin 8s linear infinite}
.cm-card:nth-child(4n+2) .cm-ph::after{animation-delay:-1.2s}
.cm-card:nth-child(4n+3) .cm-ph::after{animation-delay:-2.5s}
.cm-card:nth-child(4n) .cm-ph::after{animation-delay:-3.7s}
.cm-card .cm-nm{animation:cmNameShim 5s ease-in-out infinite}
.cm-card:nth-child(3n+2) .cm-nm{animation-delay:-1.7s}
.cm-card:nth-child(3n) .cm-nm{animation-delay:-3.3s}
}
@keyframes cmRdSpin{to{rotate:360deg}}
@keyframes cmNameShim{0%,55%{background-position:100% 0}100%{background-position:0 0}}
.note{font-size:12px;color:#888;text-align:center;margin:14px 0}
</style>
<main>
<div class="states"></div>
<div class="pick"><div class="seg"><button data-n="7" class="on">7 people</button><button data-n="1">1 person</button><button data-n="0">Nobody</button><button data-n="23">23 people</button></div></div>
<div id="page"></div>
<p class="note">Names and faces are made up. Level box stays as it is today (rough copy).</p>
</main>
<script>
var WA='<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.600 15.100L2 22l5.050-1.320A10 10 0 1 0 12 2zm0 18.200a8.200 8.200 0 0 1-4.200-1.150l-.3-.18-3 .79.8-2.920-.2-.3A8.200 8.200 0 1 1 12 20.200zm4.500-6.140c-.250-.120-1.460-.720-1.680-.800-.23-.080-.39-.120-.56.120-.160.250-.64.8-.780.970-.14.160-.29.180-.54.060-.25-.120-1.040-.380-1.980-1.220-.73-.65-1.230-1.460-1.370-1.700-.14-.25-.02-.38.11-.50.11-.11.250-.29.370-.43.12-.15.160-.25.250-.41.08-.16.040-.31-.02-.43-.06-.13-.56-1.350-.76-1.840-.2-.48-.41-.42-.56-.43h-.48c-.16 0-.43.06-.66.31-.23.250-.87.850-.87 2.070s.89 2.400 1.010 2.560c.12.17 1.750 2.670 4.240 3.750.59.26 1.050.41 1.410.520.59.190 1.130.160 1.560.100.48-.070 1.460-.600 1.670-1.180.21-.580.21-1.070.14-1.180-.06-.11-.22-.17-.47-.29z"/></svg>';
var CHAT='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L3 21l1.9-6.4A8 8 0 1 1 21 12z"/></svg>';
var STATES=[['open','Signed in'],['mine','Tapped'],['out','Signed out'],['guest','Guest'],['unfin','Unfinished'],['noprof','No profile'],['saving','Saving'],['fail','Save failed'],['loading','Loading'],['loadfail','Load failed'],['ended','Ended'],['went','Ended, went'],['canc','Cancelled'],['paused','No names now'],['tg','Other chat'],['nochat','No chat link'],['nolink','No ticket link'],['sold','Sold out'],['notyet','Not on sale yet'],['choose','Choose a night'],['wait','Checking']];
function bar(){
  if(st==='ended'||st==='went'||st==='canc'||st==='paused')return '';
  if(st==='nolink')return '<button class="go buy">DIRECTIONS</button>';
  if(st==='sold')return '<a class="else">Tickets elsewhere</a><button class="go buy quiet" disabled>SOLD OUT</button>';
  if(st==='notyet')return '<button class="go buy quiet" disabled>NOT YET</button>';
  if(st==='choose')return '<button class="go buy quiet">CHOOSE A NIGHT</button>';
  if(st==='wait'||st==='loading')return '<div class="go buy blank" aria-hidden="true"></div>';
  return '<button class="go buy">TICKETS</button>';
}
var st='open',n=7,open=false;
var N=['Urszula','Karla','Jaroslava','Jacqueline','Orlin','Rebecca','Sam','Ana','Luis','Mei','Tom','Priya','Nico','Bea','Omar','Lena','Jon','Ivy','Raf','Zoe','Ben','Mara','Theo'];
document.querySelector('.states').innerHTML=STATES.map(function(s){return '<button data-s="'+s[0]+'">'+s[1]+'</button>'}).join('');
function face(name,i){return name==='You'?'<span class="face ph"></span>':'<span class="face c'+(i%7)+'">'+name[0]+'</span>'}
function line(t,c){return '<p class="line'+(c?' '+c:'')+'">'+t+'</p>'}
function btn(t,a){return '<button class="go"'+(a||'')+'>'+t+'</button>'}
function draw(){
  var me=st==='mine'||st==='went', past=st==='ended'||st==='went', canc=st==='canc';
  var people=N.slice(0,n); if(me)people=['You'].concat(people);
  var total=people.length, h='';
  if(!(st==='nochat'||past||canc))h+='<h2>Group chat</h2><div class="box chat">'+(st==='tg'?'<button class="wa other">'+CHAT:'<button class="wa">'+WA)+'Join the event&rsquo;s group chat</button></div>';
  h+='<h2>'+(past?'Who went':'Who&rsquo;s going')+'</h2><div class="box glow"><p class="night">Friday 18 Dec</p>';
  var who=total<3?people.join(' and '):people.slice(0,2).join(', ')+' and '+(total-2)+' others';
  var stack=total?'<button class="who" data-open><span class="stack">'+people.slice(0,5).map(face).join('')+'</span><span class="names">'+who+' &rsaquo;</span></button>':'';
  if(st==='loading'){
    h+='<div class="sk" style="width:120px;height:100px"></div><div class="sk" style="width:200px;height:46px"></div><div class="sk" style="height:52px;margin-top:16px"></div>';
  }else if(st==='loadfail'){
    h+=line('Couldn&rsquo;t load who&rsquo;s going. <u>Try again</u>','bad')+btn('I&rsquo;m going',' data-me');
  }else if(canc){
    h+=(total?'<p class="num">'+total+'</p><p class="sub">had said they were going</p>':'')+line('The organiser cancelled this night.','bad');
  }else if(past){
    h+=(total?'<p class="num">'+total+'</p><p class="sub">went</p>'+stack:'<p class="sub">No one said they were going</p>')+(me?'<div class="go on done" role="status">&#10003; You went</div>':line('This night is over.'));
  }else{
    h+=total?'<p class="num">'+total+'</p><p class="sub">going</p>'+stack:'<p class="num">1st</p><p class="sub">will it be you?</p>';
    if(me)h+='<div class="go on done" role="status">&#10003; You&rsquo;re going</div>';
    else if(st==='out')h+=btn('Sign in to say you&rsquo;re going')+line('It&rsquo;s free: sign in, finish your dancer profile, and your first name shows here.');
    else if(st==='guest')h+=btn('Sign in to say you&rsquo;re going')+line('You&rsquo;re browsing as a guest. Sign in with a free account to say you&rsquo;re going.');
    else if(st==='unfin')h+=btn('Finish your profile')+line('Add your city and photo to say you&rsquo;re going.');
    else if(st==='noprof')h+=btn('Set up my profile')+line('Your account has no dancer profile yet. Set it up to say you&rsquo;re going.');
    else if(st==='saving')h+='<div class="go on done" role="status">Saving&hellip;</div>';
    else if(st==='paused')h+=line('This event isn&rsquo;t taking names right now.');
    else h+=btn('I&rsquo;m going',' data-me')+(st==='fail'?line('Couldn&rsquo;t save. Check your connection and try again.','bad'):total?'':line('Your first name shows here when you tap.'));
  }
  h+='</div><h2>Level</h2><div class="box glow lvl"><div class="w">WHAT</div><div class="big">LEVEL</div><p class="sub">was the dancing?</p></div>';
  h+=bar();
  if(open)h+='<div class="dim" data-close></div><div class="sheet"><h3>'+total+(past?' went':' going')+'</h3><div class="cm-grid">'+people.map(function(p){return '<button class="cm-card"><span class="cm-ph">'+(p==='You'?'<span class="ph"></span>':p[0])+'</span><span class="cm-nm">'+p+'</span></button>'}).join('')+'</div>'+'<button class="go on" data-close>Close</button></div>';
  document.getElementById('page').innerHTML=h;
  [].forEach.call(document.querySelectorAll('[data-s]'),function(b){b.classList.toggle('on',b.dataset.s===st)});
  [].forEach.call(document.querySelectorAll('[data-n]'),function(b){b.classList.toggle('on',+b.dataset.n===n)});
}
document.addEventListener('click',function(e){
  var t=e.target.closest('button,[data-close]'); if(!t)return;
  if(t.hasAttribute('data-open'))open=true;
  else if(t.hasAttribute('data-close'))open=false;
  else if(t.dataset.s)st=t.dataset.s;
  else if(t.dataset.n!==undefined)n=+t.dataset.n;
  else if(t.hasAttribute('data-me'))st='mine';
  else return;
  draw();
});
draw();
</script>

<!-- Inventory first: before drawing or building, write INVENTORY.md (every field, state and option from the admin app, the current Website and the public page, file:line cited, GAPs listed) and end with a coverage count. -->
