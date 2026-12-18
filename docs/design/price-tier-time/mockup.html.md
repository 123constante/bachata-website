<title>Price tier times</title>
<meta name="claude:search" content="Phone mockup of the organiser ticket editor. Early bird price cards get a date and a time of day for when each price ends, with a price ladder showing what buyers pay and when. Tap through states: no tiers, one tier, three tiers, saved before, mistakes, already started.">
<meta name="claude:viewport-fit-sides" content="cover">
<style>
:root{--ink:#1d0a03;--mut:#5f5248;--line:#e4dbd2;--acc:#f0703a;--soft:#fbf6f1;--bad:#b42318;--bg:#fff}
*{box-sizing:border-box}body{margin:0;padding-left:max(0px,env(safe-area-inset-left,0px));padding-right:max(0px,env(safe-area-inset-right,0px));font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:var(--ink);background:var(--bg)}
.bar{display:flex;gap:6px;padding:10px 16px 0;flex-wrap:wrap}
.bar button{flex:1;min-height:40px;border:1px solid var(--line);border-radius:12px;background:#fff;font-size:13px;font-weight:600;color:var(--ink)}
.bar button.on{background:var(--ink);color:#fff;border-color:var(--ink)}
.cap{padding:6px 16px 0;font-size:13px;color:var(--mut)}
.sheet{padding:14px 16px 28px;display:flex;flex-direction:column;gap:14px}
.h{font-size:17px;font-weight:700;margin:0}
.hint{font-size:13px;color:var(--mut);margin:0;line-height:1.4}
.err{font-size:13px;color:var(--bad);margin:0;line-height:1.4;font-weight:600}
.warn{font-size:13px;color:var(--bad);margin:0;line-height:1.4}
.lab{font-size:13px;font-weight:600;color:var(--mut)}
.grp{display:flex;flex-direction:column;gap:6px;min-width:0}
.fld{width:100%;min-width:0;min-height:52px;border:1px solid var(--line);border-radius:15px;padding:0 12px;font-size:17px;color:var(--ink);background:#fff;font-family:inherit}
.fld:focus{outline:2px solid var(--acc);outline-offset:1px}
.fld.bad{border-color:var(--bad)}
.fld:disabled{background:var(--soft);color:var(--mut)}
.money{position:relative}.money span{position:absolute;left:14px;top:0;bottom:0;display:flex;align-items:center;font-size:17px;color:var(--mut)}.money .fld{padding-left:30px}
.tier{border:1px solid var(--line);border-radius:15px;padding:12px;display:flex;flex-direction:column;gap:12px}
.th{display:flex;align-items:center;justify-content:space-between;gap:8px}
.th b{font-size:15px}
.tag{font-size:12px;font-weight:700;background:var(--soft);border-radius:10px;padding:3px 8px;color:var(--mut)}
.rm{min-height:44px;min-width:44px;padding:0 8px;border:0;background:none;color:var(--bad);font-size:15px;font-weight:600}
.r2{display:grid;grid-template-columns:1.2fr 1fr;gap:8px}.r2 .fld{padding:0 8px;font-size:16px}
.btn{min-height:52px;border-radius:15px;border:1px solid var(--line);background:#fff;font-size:17px;font-weight:600;width:100%;color:var(--ink)}
.btn:disabled{opacity:.5}
.lad{background:var(--soft);border-radius:15px;padding:14px;display:flex;flex-direction:column;gap:0}
.lad .t{font-size:13px;font-weight:700;color:var(--mut);margin-bottom:10px}
.st{display:grid;grid-template-columns:18px 1fr;gap:10px;position:relative;padding-bottom:12px}
.st:last-child{padding-bottom:0}
.st i{width:12px;height:12px;border-radius:50%;background:var(--ink);margin-top:4px;position:relative;z-index:1}
.st.last i{background:var(--acc)}
.st:not(:last-child):before{content:"";position:absolute;left:5px;top:14px;bottom:-2px;width:2px;background:var(--line)}
.st p{margin:0;font-size:15px;line-height:1.35}.st p b{font-size:17px}
.st p small{display:block;font-size:13px;color:var(--mut)}
</style>
<div class="bar" id="states">
<button data-st="none">No tiers</button><button data-st="one" class="on">One tier</button><button data-st="three">Three tiers</button></div>
<div class="bar" id="states2"><button data-st="old">Saved before</button><button data-st="bad">Mistakes</button><button data-st="started">Already started</button></div>
<div class="cap" id="cap"></div>
<div class="sheet" id="sheet"></div>
<script>
var st='one',MAIN=15,TODAY='2027-03-01';
var data={none:[],one:[{p:8,d:'2027-03-20',t:'23:59'}],three:[{p:6,d:'2027-03-06',t:'23:59'},{p:9,d:'2027-03-13',t:'18:00'},{p:12,d:'2027-03-20',t:'23:59'}],old:[{p:8,d:'2027-03-02',t:'23:59',old:1}],bad:[{p:16,d:'2027-03-10',t:'20:00'},{p:9,d:'',t:'23:59'},{p:7,d:'2027-02-20',t:'18:00'}],started:[{p:6,d:'2027-03-05',t:'23:59',lock:1},{p:10,d:'2027-03-20',t:'20:00'}]};
var caps={none:'Nothing set yet.',one:'One early bird price.',three:'The most: three.',old:'A price saved before times existed.',bad:'What an organiser sees when a card has a mistake. The Save button stays off until fixed.',started:'The first price is already running, so it is locked.'};
var tiers=JSON.parse(JSON.stringify(data));
var DAYS=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'],MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function day(d){var x=new Date(d+'T00:00:00Z');return DAYS[x.getUTCDay()]+' '+x.getUTCDate()+' '+MON[x.getUTCMonth()]}
function clock(t){var h=+t.slice(0,2),m=t.slice(3),ap=h>=12?'pm':'am';h=h%12||12;return h+':'+m+ap}
function nice(d,t){return d?day(d)+', '+clock(t):'pick a date'}
function money(n){return '\u00a3'+n}
function problem(b){if(!b.d)return 'Give this price a date.';if(b.d<TODAY)return 'That time has already passed.';return ''}
function row(b,i){
 var pr=problem(b),dis=b.lock?' disabled':'';
 var h='<div class="tier"><div class="th"><b>Early bird '+(i+1)+'</b>'+(b.lock?'<span class="tag">Running now</span>':'<button class="rm" data-del="'+i+'" aria-label="Remove early bird price '+(i+1)+'">Remove</button>')+'</div>'+
 '<div class="grp"><label class="lab">Price</label><div class="money"><span>\u00a3</span><input class="fld" type="number" inputmode="decimal" value="'+b.p+'" data-i="'+i+'" data-k="p"'+dis+'></div></div>'+
 '<div class="r2"><div class="grp"><label class="lab">Until</label><input class="fld'+(pr?' bad':'')+'" type="date" value="'+b.d+'" data-i="'+i+'" data-k="d"'+dis+'></div><div class="grp"><label class="lab">Time</label><input class="fld'+(pr?' bad':'')+'" type="time" value="'+b.t+'" data-i="'+i+'" data-k="t"'+dis+'></div></div>';
 if(pr)h+='<p class="err">'+pr+'</p>';
 else if(b.lock)h+='<p class="hint">An early bird price has already started, so it cannot be changed.</p>';
 else if(b.t=='23:59')h+='<p class="hint">The whole of '+day(b.d)+' counts.</p>';
 if(b.old)h+='<p class="hint">Saved before times existed: shown as the last minute of that day.</p>';
 if(b.p>=MAIN)h+='<p class="warn">Check the price: early bird prices usually stay below '+money(MAIN)+'.</p>';
 return h+'</div>'}
function ladder(a){
 var ok=a.filter(function(b){return b.d});if(!ok.length)return '';
 var s=ok.slice().sort(function(x,y){return (x.d+x.t)<(y.d+y.t)?-1:1});
 var h='<div class="lad"><div class="t">What buyers pay</div>';
 s.forEach(function(b){h+='<div class="st"><i></i><p><b>'+money(b.p)+'</b><small>until '+nice(b.d,b.t)+'</small></p></div>'});
 return h+'<div class="st last"><i></i><p><b>'+money(MAIN)+'</b><small>after that</small></p></div></div>'}
function draw(){
 var a=tiers[st],h='<p class="h">Early bird prices</p>';
 a.forEach(function(b,i){h+=row(b,i)});
 if(!a.length)h+='<p class="hint">One fixed price, '+money(MAIN)+'. Add an early bird price to charge less at first.</p>';
 h+='<button class="btn" id="add"'+(a.length>=3?' disabled':'')+'>Add an early bird price</button>';
 if(a.length>=3)h+='<p class="hint">3 early bird prices is the most.</p>';
 h+=ladder(a);
 h+='<p class="hint">Early bird prices end at the same date and time for every night.</p>';
 document.getElementById('sheet').innerHTML=h;
 document.getElementById('cap').textContent=caps[st]+' Example prices, main price '+money(MAIN)+'.';
 [].forEach.call(document.querySelectorAll('.bar button'),function(x){x.classList.toggle('on',x.dataset.st==st)});
}
document.addEventListener('click',function(e){var t=e.target;
 if(t.dataset.st){st=t.dataset.st;draw()}
 else if(t.id=='add'){tiers[st].push({p:Math.max(1,MAIN-2),d:'',t:'23:59'});draw()}
 else if(t.dataset.del!==undefined){tiers[st].splice(+t.dataset.del,1);draw()}
});
document.addEventListener('change',function(e){var t=e.target;if(t.dataset.k){var b=tiers[st][+t.dataset.i];b[t.dataset.k]=t.dataset.k=='p'?+t.value:t.value;draw()}});
draw();
</script>
