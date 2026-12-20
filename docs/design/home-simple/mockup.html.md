<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Simpler organiser Home</title>
<style>
*{box-sizing:border-box}
body{margin:0;background:#f4eee8;font-family:"Inter",system-ui,sans-serif;color:#1d0a03}
.bar{position:sticky;top:0;z-index:5;background:#fff;border-bottom:1px solid #e8e2dc;padding:8px 12px}
.bar p{margin:0 0 4px;font-size:12px;font-weight:700;color:#6b5f57}
.bar .g{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}
.bar button{min-height:40px;padding:0 12px;border:2px solid #b9481a;border-radius:12px;background:#fff;color:#b9481a;font-size:13px;font-weight:700;cursor:pointer}
.d2{text-align:center;padding-top:36px}
.d2 .kick{font-size:14px}
.d2 .big{display:block;margin:8px 0 0;font-size:28px;line-height:1.2;font-weight:800;letter-spacing:-.3px}
.d2 .sub{font-size:16px;margin-top:10px}
.d2 .main{min-height:60px;margin-top:26px;font-size:17px;border-radius:16px}
.d2 .more{display:block;margin-top:22px;font-size:14px;font-weight:600;color:#6b5f57}
.d2 .more b{color:#b9481a}
.bar button.on{background:#b9481a;color:#fff}
.note{margin:10px 12px;font-size:12px;color:#6b5f57}
.phone{width:390px;max-width:100%;margin:0 auto 24px;background:#fff;min-height:700px;padding:22px 16px 20px}
.r4mh{font-size:15px;line-height:1.35}
h1{margin:2px 0 14px;text-align:center;font-size:23px;line-height:1.35;font-weight:700;letter-spacing:-.23px}
.card{display:block;text-align:center;border:2px solid #b9481a;border-radius:18px;padding:16px;margin:0 0 14px;background:#fff}
.kick{display:block;font-size:13px;font-weight:700;color:#b9481a}
.title{display:block;margin-top:6px;font-size:22px;line-height:1.2;font-weight:700}
.card>.title:first-child{margin-top:0}
.sub{display:block;margin-top:6px;font-size:15px;color:#6b5f57}
.main{display:block;width:100%;min-height:52px;margin-top:12px;border:0;border-radius:14px;background:#b9481a;color:#fff;font-size:15px;font-weight:700;cursor:pointer}
.label{display:block;margin:0 0 6px;font-size:13px;font-weight:700;color:#6b5f57}
.note2{margin:0 0 14px;font-size:14px;color:#6b5f57}
.list{border:1px solid #e8e2dc;border-radius:16px;margin:0 0 14px;overflow:hidden}
.row{display:flex;align-items:center;gap:10px;min-height:60px;padding:6px 12px}
.row+.row{border-top:1px solid #e8e2dc}
.grow{flex:1;min-width:0}
.name{display:block;font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:normal}
.meta{display:block;font-size:14px;color:#6b5f57}
.btn{flex:none;min-height:44px;padding:4px 12px;border:2px solid #b9481a;border-radius:12px;background:#fff;color:#b9481a;font-size:13px;font-weight:700;cursor:pointer}
.tile{display:block;text-align:center;border:2px solid #c9931a;border-radius:18px;padding:14px;margin:0 0 14px;color:#6b5f57;font-weight:700}
.tile .n{display:block;font-size:56px;line-height:53px;font-weight:800;color:#1d0a03}
.tile .go{color:#b9481a}
.new{display:block;width:100%;min-height:52px;border:0;border-radius:14px;background:#1d0a03;color:#fff;font-size:15px;font-weight:700;cursor:pointer}
.quiet{display:block;width:100%;min-height:48px;border:1px solid #e8e2dc;border-radius:14px;background:#fff;color:#1d0a03;font-size:15px;font-weight:600;cursor:pointer}
.tag{display:inline-block;margin:0 0 8px;padding:2px 8px;border-radius:99px;background:#f4eee8;font-size:11px;font-weight:700;color:#6b5f57}
.slim{display:block;text-align:center;border:2px solid #c9931a;border-radius:18px;padding:10px 14px;margin:0 0 14px;background:#fff;color:#6b5f57;font-weight:700;min-height:48px}
.slim .n{color:#1d0a03;font-size:20px;font-weight:800}
.slim .go{display:block;color:#b9481a}
.hdr{display:flex;align-items:center;gap:10px;height:64px;margin:-22px -16px 14px;padding:0 10px 0 14px;background:#fff;border-bottom:2px solid #17161a}
.hdr .cal{flex:none;width:44px;height:44px;display:flex;align-items:center;color:#17161a}
.hdr .role{font-size:15px;font-weight:700;color:#17161a}
.hdr .todo{display:flex;align-items:center;gap:8px;min-height:44px;padding:0 8px;font-size:13px;font-weight:500;color:#464646}
.hdr .badge{min-width:20px;height:20px;padding:0 6px;border-radius:10px;background:#C2410C;color:#FFFAF7;font-size:11px;font-weight:500;display:inline-flex;align-items:center;justify-content:center}
.hdr .sw{position:relative;flex:none;display:flex;align-items:center;gap:8px;height:44px;padding:0 14px 0 5px;border-radius:999px;background:#b85a14;color:#fff;font-size:15px;font-weight:700}
.hdr .logo{width:34px;height:34px;border-radius:50%;border:2px solid #fff;background:#8f4510;display:flex;align-items:center;justify-content:center;font-size:15px;line-height:1}
.hdr .dot{position:absolute;top:-2px;right:-2px;width:14px;height:14px;border-radius:99px;background:#c9931a;border:2px solid #fff}
.phone{position:relative}
.d2 .dmore{display:block;margin-top:26px;font-size:14px;font-weight:600;color:#6b5f57;text-align:center}
.d2 .dmp{margin-top:14px;text-align:left;background:#fff;border:1px solid #e8e2dc;border-radius:16px;padding:6px 12px 14px}
.d2 .dml{display:block;margin:12px 0 2px;font-size:13px;color:#6b5f57;font-weight:600}
.d2 .dmr{display:flex;align-items:center;gap:10px;min-height:56px}
.d2 .dmr+.dmr{border-top:1px solid #e8e2dc}
.d2 .dmr .grow{flex:1;min-width:0}.d2 .dmr .name{display:block;font-size:15px;color:#17161a}.d2 .dmr .meta{display:block;font-size:13px;color:#6b5f57}
.d2 .dmr .btn{min-height:44px;padding:0 14px;border:2px solid #b9481a;border-radius:12px;background:#fff;color:#b9481a;font-weight:700;font-size:14px}
.d2 .dmr .btn.del{border-color:#b3261e;color:#b3261e}
.d2 .quiet2{display:block;width:100%;min-height:48px;margin-top:16px;border:1px solid #d8d0c8;border-radius:14px;background:#fff;font-weight:700;font-size:15px;color:#17161a}
.bp{position:absolute;left:8px;right:8px;top:70px;z-index:4;background:#fff;border:1px solid #e8e2dc;border-radius:16px;box-shadow:0 8px 24px rgba(29,10,3,.18);overflow:hidden}
.bpr{display:flex;align-items:center;gap:10px;min-height:60px;padding:6px 12px}
.bpr+.bpr{border-top:1px solid #e8e2dc}
.bpe{margin:0;padding:14px 12px;font-size:14px;color:#6b5f57;text-align:center}
.d2 .kick.mute{color:#6b5f57}
.d2.err .big{font-size:24px}
.hdr.alt{gap:4px;padding:0 12px 0 6px}
.hdr.alt .cal{order:-2;width:44px;justify-content:center}
.hdr.alt .role{order:-1;margin-left:2px}
.sheetbg{position:absolute;left:0;right:0;top:0;bottom:0;z-index:6;background:rgba(0,0,0,.5);display:flex;align-items:flex-end}
.sheet{text-align:left;width:100%;background:#fff;border-radius:20px 20px 0 0;padding:8px 16px 18px}
.sheet .grab{width:40px;height:5px;border-radius:3px;background:#d9d9d9;margin:0 auto 6px}
.sheet h2{margin:0 0 8px;font-size:20px;font-weight:700;color:#17161a}
.sheet .card{text-align:left;padding:10px 14px;margin:0 0 10px;display:flex;align-items:center;gap:12px;min-height:64px;padding:10px 14px;border-radius:14px;border:1px solid #e5e5e5;box-shadow:0 1px 3px rgba(0,0,0,.08);margin-bottom:10px;background:#fff}
.sheet .card.cur{border:2px solid #e2792a;background:#fdf0e4}
.sheet .av{flex:none;width:48px;height:48px;border-radius:50%;color:#fff;font-weight:700;font-size:20px;display:flex;align-items:center;justify-content:center}
.sheet .tx{flex:1;min-width:0}.sheet .tx b{display:block;font-size:16px;font-weight:600;color:#17161a}.sheet .tx span{display:block;font-size:13px;color:#464646}
.sheet .tag{display:inline-block;margin:0;font-size:12px;font-weight:600;color:#fff;background:#e2792a;border-radius:99px;padding:4px 10px}
.sheet .fin{display:inline-flex;align-items:center;gap:6px;margin-top:2px;font-size:13px;font-weight:700;color:#8a5f00}
.sheet .fin i{width:10px;height:10px;border-radius:99px;background:#c9931a;display:inline-block}
.sheet h3{margin:6px 0 8px;font-size:13px;font-weight:600;color:#464646}
.sheet .add{border:1.5px dashed #7a45c8;background:#f2ebfb;box-shadow:none}.sheet .add.dj{border-color:#cf3b78;background:#fbeaf1}
.hdr.alt .sp{flex:1}
.hdr .bellbtn{position:relative;flex:none;width:44px;height:44px;display:flex;align-items:center;justify-content:center;color:#17161a}
.hdr .pip{position:absolute;top:0;right:-3px;min-width:18px;height:18px;padding:0 5px;border-radius:9px;border:2px solid #fff;box-sizing:content-box;background:#17161a;color:#fff;font-size:11px;font-weight:700;display:inline-flex;align-items:center;justify-content:center}
.hdr.alt .sw .dot{top:-2px;right:-2px;width:18px;height:18px;border:2px solid #fff;box-sizing:content-box;padding:0;min-width:0}
[hidden]{display:none!important}
</style></head>
<body>
<div class="bar">
  <p>Look</p><div class="g"><button data-v="before" class="on">Today</button><button data-v="after">Design 1</button><button data-v="alt">Design 2</button></div>
  <p>Organiser has</p><div class="g">
    <button data-s="none" class="on">No events</button>
    <button data-s="nodates">Live, no dates</button>
    <button data-s="many">3 things waiting</button>
    <button data-s="lots">8 jobs (bell cap)</button>
    <button data-s="dates">Events coming up</button></div>
  <div id="d2bar"><p>Design 2 also</p><div class="g">
    <button data-s="nosold">Sold count unknown</button>
    <button data-s="tonight">Tonight</button>
    <button data-s="after">After the night</button>
    <button data-s="draft">Draft</button>
    <button data-s="draftnc">Draft, no photo</button>
    <button data-s="pcheck">Payouts: checking</button>
    <button data-s="pmore">Payouts: more info</button>
    <button data-s="ppay">Payouts: not reaching bank</button>
    <button data-s="saleoff">Sales off</button>
    <button data-s="err">Could not load</button>
    <button id="bellopen">Bell open</button>
    <button id="moreopen">More open</button>
    <button id="swopen">Switch open</button></div></div>
</div>
<p class="note">Made-up data. Pill shows the organiser's logo (letter when none), as live. Gold dot on the pill = another profile (dancer, teacher, DJ) not finished. &ldquo;Today&rdquo; is the live screen at 390 wide.</p>

<div class="phone r4mh" id="ph">
  <header class="hdr" id="hdr"><span class="cal"><svg width="30" height="26" viewBox="0 0 30 26" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="5" width="20" height="18" rx="2"/><path d="M2 11h20M7 2v5M17 2v5M20 4l7-3m0 0v5m0-5h-5"/></svg></span><span class="sp" style="flex:1"></span><span class="role">Organiser</span><span class="todo" id="todo">To do<span class="badge" id="badge"></span></span><span class="bellbtn" id="bell" aria-label="Notifications" hidden><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0"/></svg><span class="pip" id="bbadge"></span></span><span class="sw"><span class="logo" aria-hidden="true">B</span>Switch<span class="dot" aria-label="Another profile is not finished"></span></span></header>
  <span class="tag" id="tag"></span>
  <h1 id="h1">Home</h1>

  <!-- HERO -->
  <section class="card" id="hero">
    <b class="title" id="h-title"></b>
    <span class="sub" id="h-sub"></span>
    <button class="main" id="h-btn"></button>
  </section>

  <!-- NEXT 3 EVENTS -->
  <section id="next">
    <b class="label" id="n-label">Next 3 events</b>
    <p class="note2" id="n-empty">No events coming up.</p>
    <div class="list" id="n-list">
      <div class="row"><div class="grow"><b class="name">Friday Social</b><span class="meta">Fri 26 Dec &middot; 12 sold &rsaquo;</span></div><button class="btn" style="font-size:15px">Share</button></div>
      <div class="row"><div class="grow"><b class="name">Sunday Sensual Night</b><span class="meta">Sun 28 Dec &middot; 4 sold &rsaquo;</span></div><button class="btn" style="font-size:15px">Share</button></div>
    </div>
  </section>

  <!-- WAITING -->
  <section id="wait">
    <b class="label" id="w-label"></b>
    <div class="list" id="w-list"></div>
  </section>

  <!-- PROFILE (kept) -->
  <a class="tile" id="tile"><span class="n">2</span><span>answers left</span><br><span class="go">Finish your profile &rsaquo;</span></a>

  <a class="slim" id="slim"><span><span class="n">2</span> answers left</span><span class="go">Finish your profile &rsaquo;</span></a>

  <div class="sheetbg" id="sheetbg" hidden><div class="sheet" id="sheetp">
    <div class="grab"></div><h2>Switch profile</h2>
    <div class="card cur"><span class="av" style="background:#e2792a">B</span><span class="tx"><b>Bachata Lounge</b><span><b style="display:inline;color:#e2792a;font-weight:700">Organiser</b></span></span><span class="tag">Showing</span></div>
    <div class="card"><span class="av" style="background:#2f6bdc">A</span><span class="tx"><b>Ana</b><span><b style="display:inline;color:#2f6bdc;font-weight:700">Dancer</b></span><span class="fin"><i></i>2 answers left &middot; Finish your profile</span></span><span style="color:#6b6b6b">&rsaquo;</span></div>
    <h3>Add a profile</h3>
    <div class="card add"><span class="tx"><b style="color:#7a45c8">Teacher</b><span>Get booked for classes</span></span><span style="color:#6b6b6b">&rsaquo;</span></div>
    <div class="card add dj"><span class="tx"><b style="color:#cf3b78">DJ</b><span>Get booked for nights</span></span><span style="color:#6b6b6b">&rsaquo;</span></div>
  </div></div>
  <div class="bp" id="bp" hidden></div>
  <!-- DESIGN 2 -->
  <section class="d2" id="d2">
    <span class="kick" id="d2-k"></span>
    <b class="big" id="d2-t"></b>
    <span class="sub" id="d2-s"></span>
    <button class="main" id="d2-b"></button>
    <a class="more" id="d2-m"></a>
    <a class="dmore" id="dm">More: drafts, events, your profile <span id="dmc">&rsaquo;</span></a>
    <div class="dmp" id="dmp" hidden>
      <b class="dml">Drafts</b>
      <div class="dmr"><div class="grow"><b class="name">Friday Social</b><span class="meta">Draft &middot; Fri 26 Dec</span></div><button class="btn del">Delete</button></div>
      <b class="dml">Coming up</b>
      <div class="dmr"><div class="grow"><b class="name">Friday Social</b><span class="meta">Fri 26 Dec &middot; 12 sold &rsaquo;</span></div><button class="btn">Share</button></div>
      <div class="dmr"><div class="grow"><b class="name">Sunday Sensual Night</b><span class="meta">Sun 28 Dec &middot; 4 sold &rsaquo;</span></div><button class="btn">Share</button></div>
      <b class="dml">Your profile</b>
      <div class="dmr"><div class="grow"><b class="name">2 answers left</b><span class="meta">Finish your profile</span></div><button class="btn">Finish</button></div>
      <button class="quiet2">+ New event</button>
    </div>
  </section>

  <!-- ADD -->
  <button class="new" id="newbtn">+ New event</button>
  <button class="quiet" id="quietnew">+ New event</button>
</div>

<script>
var V='before',S='none',E='C';
document.addEventListener('DOMContentLoaded',function(){});
var W={
 dates:{t:'Bachata Lounge',d:'Live, but no dates coming up.',a:'Add dates'},
 photo:{t:'Salsa Saturday',d:'No photo yet. It is the first thing dancers see.',a:'Add photo'},
 teach:{t:'Beginner Bachata has no teacher yet',d:'At Friday Social on Friday 26 December, 7:30pm.',a:'Add teacher'}
};
function row(w){return '<div class="row"><div class="grow"><b class="name">'+w.t+'</b><span class="meta">'+w.d+'</span></div><button class="btn">'+w.a+'</button></div>';}
function $(i){return document.getElementById(i)}
var D2={
 none:{k:'Welcome',t:'Add your first event',s:'It takes about two minutes.',b:'Add an event',m:''},
 nodates:{k:'Next job',t:'Bachata Lounge needs dates',s:'It is live, but no dates are coming up.',b:'Add dates',m:''},
 many:{k:'Next job',t:'Bachata Lounge needs dates',s:'It is live, but no dates are coming up.',b:'Add dates',m:'<b>3 more jobs</b> under the bell &rsaquo;'},
 lots:{k:'Next job',t:'Bachata Lounge needs dates',s:'It is live, but no dates are coming up.',b:'Add dates',m:'<b>6 more jobs</b> under the bell &rsaquo;'},
 dates:{k:'Next event \u00b7 Fri 26 Dec',t:'Friday Social',s:'12 tickets sold so far.',b:'Share this event',m:'<b>All events</b> &rsaquo;'},
 nosold:{k:'Next event \u00b7 Fri 26 Dec',t:'Friday Social',s:'',b:'Share this event',m:'<b>All events</b> &rsaquo;'},
 tonight:{k:'Tonight \u00b7 Friday Social',t:'Scan tickets at the door',s:'8 of 40 are in.',b:'Open door mode',m:'<b>See who is in</b> &rsaquo;'},
 after:{k:'Friday Social \u00b7 last night',kmute:1,t:'Send the next one to your group chats',s:'31 came in.',b:'Share your next event',m:'<b>All events</b> &rsaquo;'},
 draft:{k:'Fri 26 Dec \u00b7 Friday Social',t:'Put it live to sell tickets',s:'Dancers can\u2019t see it yet.',b:'Put it live',m:''},
 draftnc:{k:'Fri 26 Dec \u00b7 Friday Social',t:'Put it live to sell tickets',s:'Add a cover photo first.',b:'Add a cover photo',m:''},
 pcheck:{k:'',t:'Stripe is checking your details',s:'This can take a few minutes.',b:'Check again',m:''},
 pmore:{k:'',t:'Stripe needs more from you',s:'Tickets still sell. Give Stripe what it asks for.',b:'Open Stripe',m:''},
 ppay:{k:'',t:'Money is not reaching your bank',s:'Tickets still sell. Stripe is not paying out yet.',b:'Open Stripe',m:''},
 saleoff:{k:'',t:'Turn on ticket sales',s:'People can\u2019t buy tickets for your events yet.',b:'Set up payouts',m:''},
 err:{k:'',t:'We could not load your events',s:'Nothing was changed.',b:'Try again',m:''}
};
var OTHER={t:'Salsa Sundays page: Salsa Sunday',d:'No photo yet.',a:'Add photo'};
function jobsOf(s){return s==='nodates'?[W.dates]:s==='many'?[W.dates,W.photo,W.teach,OTHER]:s==='lots'?[W.dates,W.photo,W.teach,OTHER,OTHER,OTHER,OTHER,OTHER]:[];}
var BO=false;
function bellRows(){var j=jobsOf(S);if(!j.length)return '<p class="bpe">Nothing waiting for you.</p>';var h=j.slice(0,5).map(function(w){return '<div class="bpr"><div class="grow"><b class="name">'+w.t+'</b><span class="meta">'+w.d+'</span></div><button class="btn">'+w.a+'</button></div>';}).join('');if(j.length>5)h+='<p class="bpe">and '+(j.length-5)+' more</p>';return h;}
function render(){
  if(V==='alt'){
    var d=D2[S],n=jobsOf(S).length;
    $('bp').hidden=!BO;$('bp').innerHTML=bellRows();
    $('d2').classList.toggle('err',S==='err');$('d2-k').classList.toggle('mute',!!d.kmute);$('d2-k').hidden=!d.k;
    ['tag','h1','hero','next','wait','tile','slim','newbtn','quietnew'].forEach(function(i){$(i).hidden=true});
    $('hdr').hidden=false;$('hdr').classList.add('alt');$('d2').hidden=false;$('todo').hidden=true;$('bell').hidden=false;$('bbadge').hidden=n===0;$('bbadge').textContent=n;
    var hm=S==='none'||S==='err';$('dm').hidden=hm;$('dmp').hidden=hm||!MO;$('dmc').innerHTML=MO?'&#9652;':'&rsaquo;';
    $('d2-k').textContent=d.k;$('d2-t').textContent=d.t;$('d2-s').textContent=d.s;$('d2-s').hidden=!d.s;$('d2-b').textContent=d.b;$('d2-m').innerHTML=d.m;$('d2-m').hidden=!d.m;
    return;
  }
  $('bp').hidden=true;$('d2').hidden=true;$('hdr').classList.remove('alt');$('bell').hidden=true;$('tag').hidden=false;
  var b=V==='before';
  var items=S==='nodates'?[W.dates]:S==='many'?[W.dates,W.photo,W.teach]:[];
  $('tag').textContent=(b?'Today':'Simpler')+' \u00b7 '+({none:'no events',nodates:'live, no dates',many:'3 things waiting',dates:'events coming up'})[S];
  // hero
  var ht,hs,hb;
  if(S==='dates'&&!b&&E==='C'){ht='';}
  else if(S==='dates'){ht='Send it to your group chats';hs='12 tickets sold so far.';hb='Share this event';}
  else if(b){ht='Add your first night';hs='It takes about two minutes.';hb='Add an event';if(S!=='none'){ht='Add your next night';}}
  else if(S==='none'){ht='Add your first event';hs='It takes about two minutes.';hb='Add an event';}
  else{var f=items[0];ht=f.t==='Bachata Lounge'?'Bachata Lounge needs dates':f.t;hs=f.t==='Bachata Lounge'?'It is live, but no dates are coming up.':f.d;hb=f.a;}
  $('h-title').textContent=ht;$('h-sub').textContent=hs;$('h-btn').textContent=hb;
  // next list
  var hasEv=S==='dates';
  var sa=!b&&hasEv;
  $('hero').hidden=sa&&E==='C';
  var show=b||!hasEv||E!=='A';
  $('next').hidden=(!b&&!hasEv)||(sa&&E==='A');
  document.querySelectorAll('#n-list .btn').forEach(function(x){x.hidden=sa&&E==='B'});
  $('n-list').hidden=!hasEv;$('n-empty').hidden=hasEv;
  $('n-empty').textContent=S==='none'?'No events yet.':'No events coming up.';
  // waiting
  var rest=b?items:items.slice(1);
  $('wait').hidden=rest.length===0;
  $('w-label').textContent=b?(items.length+(items.length===1?' thing':' things')+' waiting for you'):'Also waiting';
  $('w-list').innerHTML=rest.map(row).join('');
  $('h1').hidden=!b;$('n-label').textContent=b?'Next 3 events':'Coming up';$('hdr').hidden=b;$('todo').hidden=items.length===0;$('badge').textContent=items.length;
  $('tile').hidden=!b;$('slim').hidden=b;
  // add buttons
  $('newbtn').hidden=!b;
  $('quietnew').hidden=b?true:S!=='dates';
}
document.querySelectorAll('[data-v]').forEach(function(x){x.onclick=function(){V=x.dataset.v;document.querySelectorAll('[data-v]').forEach(function(y){y.classList.toggle('on',y===x)});render()}});
document.querySelectorAll('[data-s]').forEach(function(x){x.onclick=function(){S=x.dataset.s;document.querySelectorAll('[data-s]').forEach(function(y){y.classList.toggle('on',y===x)});render()}});
function bt(){BO=!BO;$('bellopen').classList.toggle('on',BO);render()}
$('bellopen').onclick=bt;$('bell').onclick=bt;
var MO=false;function mt(){MO=!MO;$('moreopen').classList.toggle('on',MO);render()}
$('moreopen').onclick=mt;$('dm').onclick=mt;
var SO=false;function st(){SO=!SO;$('swopen').classList.toggle('on',SO);$('sheetbg').hidden=!SO}
$('swopen').onclick=st;document.querySelector('.hdr .sw').onclick=st;$('sheetbg').onclick=function(e){if(e.target===$('sheetbg'))st()};
function sync(){$('d2bar').hidden=V!=='alt'}
document.querySelectorAll('[data-v]').forEach(function(x){x.addEventListener('click',sync)});
sync();
render();
</script>
</body></html>
