<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Organiser ticket wall</title>
<style>
:root{--gold:#E7BE6E;--cream:#F6F1EA;--bg:#0E0B12;--ink:#1a1208;--dim:rgba(246,241,234,.72);--serif:'Cormorant Garamond',Georgia,serif;--gg:linear-gradient(110deg,#F4D89A,#E7BE6E 30%,#FBEFC4 50%,#D2A350 70%,#F4D89A)}
*{box-sizing:border-box}
body{margin:0;background:#1a1620;color:var(--cream);font-family:system-ui,sans-serif;font-size:14px}
button{font:inherit;color:inherit;cursor:pointer}
.bar{padding:12px 16px 4px;max-width:390px}.bar h2{margin:0 0 8px;font-size:15px}
.row{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}
.row button{background:#2a2433;color:var(--cream);border:1px solid #4a4058;border-radius:10px;padding:10px 12px;font-size:13px;min-height:44px}
.row button.on{background:var(--gold);color:var(--ink);border-color:var(--gold);font-weight:700}
.lbl{font-size:12px;color:#b9aec8;margin:6px 0 4px}
.note{padding:8px 16px 24px;font-size:12px;color:#b9aec8;max-width:390px}

/* phone */
.phone{width:100%;max-width:390px;padding:0 14px 26px;background:radial-gradient(ellipse 120% 300px at 50% 0,#3a1418 0%,rgba(58,20,24,0) 72%) no-repeat,var(--bg)}
.hero{text-align:center;padding:18px 0 12px}
.av{width:64px;height:64px;border-radius:50%;margin:0 auto 6px;background:#000;border:2px solid var(--gold);display:flex;align-items:center;justify-content:center;font:22px Georgia,serif;color:var(--gold)}
.hero h1{font:600 40px/.95 var(--serif);margin:0 0 4px;background:var(--gg);-webkit-background-clip:text;background-clip:text;color:transparent}
.hero p{margin:2px 0 0;font-size:13px;color:rgba(246,241,234,.78);font-weight:500}
.wave{display:block;margin:0 auto}
.gt{background:var(--gg);-webkit-background-clip:text;background-clip:text;color:transparent}

/* section heading: centred like the hero */
.sec{padding-top:6px}
h3{font:600 27px/1 var(--serif);margin:12px 0 4px;text-align:center}
.mo{display:flex;align-items:center;gap:10px;margin:8px 0 7px;font:italic 600 16px/1 var(--serif);color:#F4D89A}
.mo:before,.mo:after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(231,190,110,0),rgba(231,190,110,.45))}
.mo:after{transform:scaleX(-1)}

/* upcoming = whole ticket */
.tk{display:flex;width:100%;min-height:92px;padding:0;text-align:left;border:1px solid rgba(231,190,110,.26);border-radius:14px;background:linear-gradient(180deg,rgba(246,241,234,.075),rgba(246,241,234,.03));margin:0 0 8px;position:relative;
 -webkit-mask:radial-gradient(circle 7px at 65px 0,transparent 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 7px at 65px 100%,transparent 97%,#000) bottom/100% 51% no-repeat;
 mask:radial-gradient(circle 7px at 65px 0,transparent 97%,#000) top/100% 51% no-repeat,radial-gradient(circle 7px at 65px 100%,transparent 97%,#000) bottom/100% 51% no-repeat}
.stub{width:65px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;border-right:1.5px dashed rgba(231,190,110,.5)}
.stub b{font:600 38px/.9 var(--serif);background:var(--gg);-webkit-background-clip:text;background-clip:text;color:transparent}
.stub i{font:800 10.5px/1 system-ui;font-style:normal;letter-spacing:.16em;text-transform:uppercase;color:var(--gold)}
.tk.first .stub{background:linear-gradient(160deg,#F4D89A,#D2A350);border-radius:13px 0 0 13px;border-right-color:rgba(26,18,8,.55)}
.tk.first .stub b{background:none;color:var(--ink)}.tk.first .stub i{color:var(--ink)}
.bd{flex:1;min-width:0;padding:9px 8px 8px 12px;display:flex;flex-direction:column}
.l1{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.wd{font:800 11px/14px system-ui;letter-spacing:.1em;text-transform:uppercase;color:var(--gold)}
.chip{display:inline-block;white-space:nowrap;padding:2px 8px;border-radius:100px;font:800 11px/14px system-ui;border:1px solid var(--gold);color:var(--gold)}
.chip.soon{background:var(--gold);color:#0A0B0E}
.nm{font:700 19px/1.12 var(--serif);margin-top:4px}
.vn{font-size:12.5px;line-height:1.3;color:var(--dim);margin-top:2px}
.act{margin-top:auto;padding-top:5px;font:700 12.5px/1 system-ui;color:var(--gold);display:flex;align-items:center;gap:6px}
.nd{border:1px solid rgba(231,190,110,.6);border-radius:6px;padding:3px 7px;background:rgba(231,190,110,.12)}
.ps{flex-shrink:0;display:flex;align-items:center;justify-content:center;font-family:Georgia,serif;color:rgba(251,239,196,.88);background:linear-gradient(135deg,#c42b7a,#7a1f6a)}
.ps.p2{background:linear-gradient(135deg,#2e73b8,#1f3a6a)}.ps.p3{background:linear-gradient(135deg,#1f8a6b,#0e5e47)}.ps.p4{background:linear-gradient(135deg,#d0672a,#7a2a1a)}
.ps.none{background:linear-gradient(160deg,#3a2430,#100b13);box-shadow:inset 0 0 0 1px rgba(231,190,110,.3);color:var(--gold)}
.tk .ps{width:58px;margin:8px 8px 8px 0;border-radius:9px;font-size:20px}
/* series = a stack of tickets */
.stack{position:relative;margin-bottom:17px}.stack .tk{margin:0}
.stack:before,.stack:after{content:"";position:absolute;top:100%;left:9px;right:9px;height:5px;border:1px solid rgba(231,190,110,.26);border-top:0;border-radius:0 0 10px 10px;background:rgba(246,241,234,.04)}
.stack:after{top:calc(100% + 5px);left:19px;right:19px;opacity:.7}

.more{display:block;width:100%;min-height:46px;margin-top:2px;border:1px solid rgba(231,190,110,.45);background:none;border-radius:12px;color:var(--gold);font:700 13.5px system-ui}
.cap{text-align:center;font-size:12px;color:rgba(246,241,234,.6);margin:8px 0 0}
.rule{height:1px;margin:16px 0 0;background:linear-gradient(90deg,rgba(231,190,110,0),rgba(231,190,110,.35),rgba(231,190,110,0))}

/* empty */
.none-tk{border:1.5px dashed rgba(231,190,110,.45);border-radius:14px;padding:14px 14px 12px;text-align:center;margin-top:8px}
.none-tk p{font:600 21px/1.15 var(--serif);margin:0 0 10px}
.none-tk small{display:block;font-size:12.5px;color:var(--dim);margin:-4px 0 10px}
.go{display:block;width:100%;min-height:48px;border:0;border-radius:12px;background:linear-gradient(160deg,#F4D89A,#D2A350);color:var(--ink);font:800 15px system-ui}

/* past = torn stubs */
.hosted{display:flex;align-items:baseline;justify-content:center;gap:8px;margin:0 0 8px}
.hosted b{font:600 46px/.9 var(--serif)}.hosted span{font:italic 600 19px/1 var(--serif);color:var(--cream)}
.stubs{display:grid;grid-template-columns:1fr 1fr;gap:8px 9px}
.sb{display:flex;gap:8px;align-items:center;min-height:74px;padding:7px 13px 7px 7px;text-align:left;border:1px solid rgba(246,241,234,.13);border-right:0;border-radius:10px 0 0 10px;background:rgba(246,241,234,.05);
 -webkit-mask:radial-gradient(circle 4px at 100% 50%,transparent 97%,#000) 0 0/100% 10.57px repeat-y;mask:radial-gradient(circle 4px at 100% 50%,transparent 97%,#000) 0 0/100% 10.57px repeat-y}
.sb:nth-child(odd){transform:rotate(-.5deg)}.sb:nth-child(even){transform:rotate(.5deg)}
.sb .ps{width:44px;height:58px;border-radius:6px;font-size:16px;filter:saturate(.6) brightness(.85)}
.sb .tx{min-width:0;flex:1}
.sb .w{font:800 10px/1.2 system-ui;letter-spacing:.1em;text-transform:uppercase;color:var(--gold)}
.sb .d{font:700 18px/1.1 var(--serif);margin-top:1px}
.sb .v{font-size:11.5px;line-height:1.25;color:var(--dim);margin-top:2px}
.yrs{display:flex;gap:8px;margin-top:12px}
.yc{min-height:46px;padding:0 15px;border-radius:12px;border:1px solid rgba(246,241,234,.22);background:rgba(246,241,234,.07);font:700 14px system-ui}
.yc.on{background:var(--gold);border-color:var(--gold);color:var(--ink)}
.yrs .more{margin:0;flex:1}
.full{margin-top:6px}
.fr{display:flex;gap:10px;align-items:center;width:100%;min-height:50px;padding:6px 2px;text-align:left;background:none;border:0;border-bottom:1px solid rgba(246,241,234,.08)}
.fr .fd{width:92px;flex-shrink:0;font:800 11px/1.3 system-ui;letter-spacing:.06em;text-transform:uppercase;color:var(--gold)}
.fr .fd b{display:block;font:700 17px/1.1 var(--serif);letter-spacing:0;text-transform:none;color:var(--cream)}
.fr .fn{flex:1;min-width:0;font:700 15.5px/1.15 var(--serif)}.fr .fn span{display:block;font:400 12px/1.3 system-ui;color:var(--dim);margin-top:1px}
.fr em{font-style:normal;color:var(--gold);font-size:18px}

/* dates sheet */
.ov{position:fixed;inset:0;background:rgba(5,3,8,.66);display:flex;align-items:flex-end;z-index:9}
.sh{width:100%;max-width:390px;max-height:80vh;overflow:auto;background:#17121c;border-top:2px solid var(--gold);border-radius:18px 18px 0 0;padding:8px 14px 16px}
.grab{width:40px;height:4px;border-radius:4px;background:rgba(246,241,234,.3);margin:0 auto 8px}
.shh{display:flex;gap:10px;align-items:center;padding-bottom:10px;border-bottom:1.5px dashed rgba(231,190,110,.45)}
.shh .ps{width:46px;height:60px;border-radius:8px;font-size:17px}
.shh .t{flex:1;min-width:0}.shh .t b{display:block;font:700 22px/1.1 var(--serif)}.shh .t span{display:block;font-size:12.5px;color:var(--dim);margin-top:2px}
.shh .t i{font:800 11px system-ui;font-style:normal;letter-spacing:.1em;text-transform:uppercase;color:var(--gold)}
.x{width:44px;height:44px;border-radius:50%;border:1px solid rgba(246,241,234,.25);background:none;font-size:18px;flex-shrink:0}
.dr{display:flex;align-items:center;gap:8px;width:100%;min-height:52px;padding:4px 2px;text-align:left;background:none;border:0;border-bottom:1px solid rgba(246,241,234,.08)}
.dr .dd{flex:1;font:700 17px/1.15 var(--serif)}.dr .dd small{font:800 10.5px system-ui;letter-spacing:.1em;text-transform:uppercase;color:var(--gold);display:block}
.dr .ve{font:700 12.5px system-ui;color:var(--gold);white-space:nowrap}
.toast{position:fixed;left:50%;bottom:18px;transform:translateX(-50%);background:var(--cream);color:var(--ink);font:700 13px system-ui;padding:10px 14px;border-radius:100px;z-index:10;white-space:nowrap}
</style></head><body>
<div class="bar"><h2>Organiser page, lower half: ticket wall</h2>
<div class="lbl">Which organiser (example data, not real)</div>
<div class="row" id="shapes">
<button data-shape="big" class="on">Big: 41 past, 20+ upcoming</button>
<button data-shape="few">Few: 2 upcoming, 3 past</button>
<button data-shape="pastonly">Nothing upcoming</button>
<button data-shape="none">Brand new</button>
<button data-shape="noflyer">No flyers</button></div></div>
<div class="phone" id="ph"></div>
<div class="note">Idea: what is coming is a whole ticket, what has happened is a torn stub. A stack of tickets is a series; tap it for its dates. Example names, venues and times. Level, price, genre and lineup are not on the feed, so not drawn. Today in this drawing is Saturday 12 December 2026.</div>
<div id="layer"></div>
<script>
var S={shape:'big',all:false,open:false,yr:null,sheet:null};
var WD=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'],MO=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'],MOF=['January','February','March','April','May','June','July','August','September','October','November','December'];
var today=new Date(2026,11,12);
var WAVE='<svg class="wave" width="88" height="12" viewBox="0 0 88 12" fill="none"><path d="M2 6c6-5 12-5 18 0s12 5 18 0 12-5 18 0 12 5 18 0" stroke="#E7BE6E" stroke-width="2" stroke-linecap="round" opacity=".55"/></svg>';
function D(y,m,d){return new Date(y,m,d)}
function plus(d,n){var x=new Date(d);x.setDate(x.getDate()+n);return x}
function chipOf(d){var n=Math.round((d-today)/864e5);if(n==0)return['Tonight',1];if(n==1)return['Tomorrow',1];if(n<7)return['in '+n+' days',1];if(n<14)return['next week',0];return['in '+Math.round(n/7)+' weeks',0]}
function chip(d){var c=chipOf(d);return '<span class="chip'+(c[1]?' soon':'')+'">'+c[0]+'</span>'}
function ini(n){var p=n.split(' ');return(p[0][0]+(p.length>1?p[p.length-1][0]:p[0][1])).toUpperCase()}
function series(name,ven,fl,start,step,n){var ds=[];for(var i=0;i<n;i++)ds.push(plus(start,i*step));return{name:name,ven:ven,fl:fl,d:start,dates:ds}}
function single(name,ven,fl,d,time){return{name:name,ven:ven,fl:fl,d:d,time:time}}
function pastBig(){var a=[],w=0;while(a.length<41){if(w%2==0)a.push({d:plus(D(2026,11,6),-7*w),name:'Sunday Sensual',ven:'Alexandra Palace Bar',fl:'p2'});if(w%4==1&&a.length<41)a.push({d:plus(D(2026,11,4),-7*w),name:'Friday Social',ven:'Casa Bachata',fl:''});w++}
 return a.sort(function(x,y){return y.d-x.d})}
function data(){var s=S.shape,up=[],past=[],ph=1,cap=false,org='BOS';
 if(s=='big'){cap=true;up=[
  series('Sunday Sensual','Alexandra Palace Bar','p2',D(2026,11,13),14,6),
  series('Friday Social','Casa Bachata','',D(2026,11,18),7,8),
  single('Winter Bachata Ball','The Dance Loft','p3',D(2026,11,19),'20:00'),
  single('New Year’s Eve Party','Casa Bachata','p4',D(2026,11,31),'21:00'),
  single('New Year Social','Studio 9, Camden','',D(2027,0,16),'21:00'),
  single('Valentine’s Ball','The Dance Loft','p3',D(2027,1,13),'20:00'),
  single('Spring Social','Casa Bachata','p4',D(2027,2,20),'21:00'),
  single('Easter Sunday Social','Alexandra Palace Bar','p2',D(2027,2,28),'19:00')];past=pastBig()}
 if(s=='few'||s=='noflyer'){org=s=='few'?'Casa Bachata':'Salsa Soho';up=[single('Winter Bachata Ball','The Dance Loft','p3',D(2026,11,19),'20:00'),single('New Year Social','Casa Bachata','',D(2027,0,16),'21:00')];
  past=[0,1,2].map(function(i){return{d:plus(D(2026,10,27),-7*i),name:'Friday Social',ven:'Casa Bachata',fl:''}})}
 if(s=='noflyer')ph=0;
 if(s=='pastonly'){org='Latin Fire';for(var i=0;i<12;i++)past.push({d:plus(D(2026,10,29),-7*i),name:'Sunday Sensual',ven:'Alexandra Palace Bar',fl:'p2'})}
 if(s=='none')org='New Night';
 return{up:up,past:past,ph:ph,cap:cap,org:org}}
function poster(x,ph){return '<div class="ps '+(ph?x.fl:'none')+'">'+ini(x.name)+'</div>'}
function ticket(x,i,ph){var ser=!!x.dates,h='<button class="tk'+(i==0?' first':'')+'" data-i="'+i+'"><div class="stub"><b>'+x.d.getDate()+'</b><i>'+MO[x.d.getMonth()]+'</i></div><div class="bd"><div class="l1"><span class="wd">'+WD[x.d.getDay()]+(ser?'':' · '+x.time)+'</span>'+chip(x.d)+'</div><div class="nm">'+x.name+'</div><div class="vn">'+x.ven+'</div><div class="act">'+(ser?'<span class="nd">'+x.dates.length+' dates</span>See dates ›':'View event ›')+'</div></div>'+poster(x,ph)+'</button>';
 return ser?'<div class="stack">'+h+'</div>':h}
function render(){var Q=data(),up=Q.up,past=Q.past,h='';
 h+='<div class="hero"><div class="av">'+Q.org.slice(0,3).toUpperCase()+'</div><h1>'+Q.org+'</h1>'+WAVE+'<p>London · Event Brand</p></div><div class="rule" style="margin:0"></div>';
 h+='<div class="sec"><h3>Next events</h3>';
 if(!up.length){h+='<div class="none-tk"><p>No dates announced.</p>'+(past.length?'':'<small>Events show here once the organiser publishes one.</small>')+'<button class="go" id="browse">Browse events</button></div>'}
 else{var vis=S.all?up:up.slice(0,4),lm=-1;
  vis.forEach(function(x,i){var m=x.d.getFullYear()*12+x.d.getMonth();if(m!=lm){h+='<div class="mo">'+MOF[x.d.getMonth()]+' '+x.d.getFullYear()+'</div>';lm=m}h+=ticket(x,i,Q.ph)});
  if(up.length>4)h+='<button class="more" id="more">'+(S.all?'Show fewer':'Show more events')+'</button>';
  if(Q.cap)h+='<p class="cap">Showing the next 20 events</p>'}
 h+='</div>';
 if(past.length){var years=[];past.forEach(function(p){var y=p.d.getFullYear();if(years.indexOf(y)<0)years.push(y)});
  h+='<div class="rule"></div><div class="sec"><h3>'+(up.length?'Past events':'Recently hosted')+'</h3><div class="hosted"><b class="gt">'+past.length+'</b><span>events hosted</span></div>';
  h+='<div class="stubs">'+past.slice(0,6).map(function(p){return '<button class="sb" data-ev="1">'+poster(p,Q.ph)+'<div class="tx"><div class="w">'+WD[p.d.getDay()]+'</div><div class="d">'+p.d.getDate()+' '+MO[p.d.getMonth()]+'</div><div class="v">'+p.ven+'</div></div></button>'}).join('')+'</div>';
  if(past.length>6){var yr=S.yr||years[0];
   h+='<div class="yrs">'+years.map(function(y){return '<button class="yc'+(S.open&&y==yr?' on':'')+'" data-y="'+y+'">'+y+'</button>'}).join('')+'<button class="more" id="pm">'+(S.open?'Hide the full list':'See all events')+'</button></div>';
   if(S.open){var lm2=-1;h+='<div class="full">';past.filter(function(p){return p.d.getFullYear()==yr}).forEach(function(p){var m=p.d.getMonth();if(m!=lm2){h+='<div class="mo">'+MOF[m]+' '+yr+'</div>';lm2=m}
     h+='<button class="fr" data-ev="1"><div class="fd">'+WD[p.d.getDay()]+'<b>'+p.d.getDate()+' '+MO[m]+'</b></div><div class="fn">'+p.name+'<span>'+p.ven+'</span></div><em>›</em></button>'});h+='</div>'}}
  h+='</div>'}
 document.getElementById('ph').innerHTML=h;
 /* sheet */
 var L='';if(S.sheet!=null){var x=up[S.sheet];L='<div class="ov" id="ov"><div class="sh"><div class="grab"></div><div class="shh">'+poster(x,Q.ph)+'<div class="t"><i>'+x.dates.length+' dates</i><b>'+x.name+'</b><span>'+x.ven+'</span></div><button class="x" id="x" aria-label="Close">✕</button></div>'+x.dates.map(function(d){return '<button class="dr" data-ev="1"><div class="dd"><small>'+WD[d.getDay()]+'</small>'+d.getDate()+' '+MOF[d.getMonth()]+(d.getFullYear()!=2026?' '+d.getFullYear():'')+'</div>'+chip(d)+'<span class="ve">View event ›</span></button>'}).join('')+'</div></div>'}
 document.getElementById('layer').innerHTML=L;
 document.querySelectorAll('#shapes button').forEach(function(b){b.classList.toggle('on',b.dataset.shape==S.shape)})}
var tt;function toast(t){var e=document.createElement('div');e.className='toast';e.textContent=t;document.querySelectorAll('.toast').forEach(function(o){o.remove()});document.body.appendChild(e);clearTimeout(tt);tt=setTimeout(function(){e.remove()},1400)}
document.addEventListener('click',function(e){var b=e.target.closest('button');
 if(e.target.id=='ov'){S.sheet=null;return render()}
 if(!b)return;
 if(b.dataset.shape){S={shape:b.dataset.shape,all:false,open:false,yr:null,sheet:null};return render()}
 if(b.id=='more'){S.all=!S.all;return render()}
 if(b.id=='pm'){S.open=!S.open;return render()}
 if(b.id=='x'){S.sheet=null;return render()}
 if(b.id=='browse')return toast('Opens the events calendar');
 if(b.dataset.y){S.open=true;S.yr=+b.dataset.y;return render()}
 if(b.classList.contains('tk')){var x=data().up[+b.dataset.i];if(x.dates){S.sheet=+b.dataset.i;return render()}return toast('Opens the event page')}
 if(b.dataset.ev)toast('Opens the event page')});
render();
</script></body></html>
