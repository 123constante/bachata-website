<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Weekend Mockup</title>
<meta name="claude:search" content="Phone mockup with real events of a Bachata this weekend in London page, in the site's black and orange colours. Fly-poster style with flyers, day jump bar, FAQ and switchable states.">
<meta name="claude:viewport-fit-sides" content="cover">
<meta name="description" content="Bachata events in London this weekend, Friday 11 to Sunday 13 December, with venues and times.">
<style>

:root{
  --bg:#000; --bg2:#0b0b0b; --card:#121212; --line:#333; --txt:#fff; --dim:#aaa; --hot:#ffa500;
  --cond:"Avenir Next Condensed","HelveticaNeue-CondensedBlack","DIN Condensed","Roboto Condensed","sans-serif-condensed",Impact,"Arial Narrow",sans-serif;
  --serif:Georgia,"Times New Roman",serif;
  --body:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;
}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--bg);color:var(--txt);font:15px/1.5 var(--body);font-synthesis:none}
a{color:inherit;text-decoration:none}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:2px solid var(--hot);outline-offset:3px}
.page{scroll-behavior:smooth;max-width:430px;margin:0 auto;overflow:hidden;background:var(--bg)}
.cond{font-family:var(--cond);font-weight:800;text-transform:uppercase;letter-spacing:.01em}

/* top bar */
.top{display:flex;justify-content:space-between;align-items:center;padding:12px 16px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:15px;letter-spacing:.14em}
.top b{color:var(--hot);font-weight:800}
.top span{color:var(--dim);font-size:12px;letter-spacing:.18em}
.hero{position:relative;padding:18px 16px 22px}
.hero::before{content:"";position:absolute;inset:-60px -40px 0 -40px;pointer-events:none;
  background:
    conic-gradient(from 196deg at 88% -6%,transparent 0 8deg,rgba(255,165,0,.20) 12deg,transparent 20deg 30deg,rgba(255,165,0,.11) 36deg,transparent 46deg 58deg,rgba(255,165,0,.07) 64deg,transparent 74deg),
    radial-gradient(60% 46% at 90% 0%,rgba(255,165,0,.22),transparent 70%)}
.hero>*{position:relative}
.kick{font-family:var(--cond);font-weight:800;text-transform:uppercase;letter-spacing:.2em;font-size:12px;color:var(--dim);margin:0 0 10px}
.kick i{font-style:normal;color:var(--hot)}
h1{margin:0;font-weight:800}
h1 .a{display:block;font-family:var(--cond);text-transform:uppercase;font-size:min(21vw,90px);line-height:.82;letter-spacing:-.01em}
h1 .b{display:block;font-family:var(--serif);font-style:italic;font-weight:400;font-size:min(11.6vw,50px);line-height:1;color:var(--hot);margin:2px 0 4px 3px;transform:rotate(-3deg);transform-origin:left center}
h1 .c{display:block;font-family:var(--cond);text-transform:uppercase;font-size:min(16.4vw,70px);line-height:.9;color:#e6e6e6;-webkit-text-stroke:1px var(--hot);letter-spacing:.01em}
.intro{margin:16px 0 0;color:#ddd;font-size:15px;line-height:1.5;max-width:34em}
@media (prefers-reduced-motion:reduce){.page{scroll-behavior:auto}.pin,.pin *{transition:none!important}}
/* real page: top: var(--app-header-h,60px) under the site header, not 0 */
.rail{--bar-top:0px;position:sticky;top:var(--bar-top);z-index:20;background:rgba(0,0,0,.94);border-bottom:1px solid var(--line);margin-top:20px}
.days{display:flex}
.days a{flex:1;display:flex;align-items:baseline;justify-content:center;gap:6px;min-height:48px;padding:11px 0 9px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:20px;letter-spacing:.06em;color:var(--dim);border-bottom:3px solid transparent}
.days a[hidden]{display:none}
.days a small{font-family:var(--body);font-weight:400;font-size:11px;letter-spacing:0;color:#777}
.days a:first-child:not([hidden]),.days a.on{color:#fff;border-bottom-color:var(--hot)}
.days a:first-child:not([hidden]) small,.days a.on small{color:var(--hot)}
.days.moved a:first-child:not(.on){color:var(--dim);border-bottom-color:transparent}
.days.moved a:first-child:not(.on) small{color:#777}
.day{padding:26px 16px 6px;scroll-margin-top:70px}
.day[hidden],.rail[hidden]{display:none}
.day h2{display:grid;grid-template-columns:auto 1fr;align-items:end;column-gap:12px;margin:0 0 2px;font-weight:800}
.day h2 .n{font-family:var(--cond);font-size:104px;line-height:.78;color:var(--hot);letter-spacing:-.03em}
.day h2 .w{font-family:var(--cond);text-transform:uppercase;font-size:44px;line-height:.86;letter-spacing:.01em}
.day .cnt{margin:6px 0 0;font-size:13px;line-height:1.3;color:var(--dim)}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.none{color:var(--dim);font-size:15px;padding:14px 0 10px;margin:0}
.none[hidden]{display:none}
.none a{color:var(--hot);text-decoration:underline;display:inline-block;min-height:44px;line-height:44px}
.allnone{margin:30px 16px 10px;padding:20px 0;border-top:3px solid #fff;border-bottom:1px solid var(--line)}
.allnone[hidden]{display:none}
.allnone span{color:#ddd;font-size:17px}
.allnone a{color:var(--hot);text-decoration:underline;display:inline-block;min-height:44px;line-height:44px}
.ev{display:grid;grid-template-columns:114px 1fr;gap:16px;align-items:center;padding:20px 0;border-bottom:1px dashed var(--line);min-height:44px}
.ev.flip{grid-template-columns:1fr 114px}
.ev.flip .pin{order:2}
.ev:last-of-type{border-bottom:0}
.ev[hidden]{display:none}
.time{display:none;font-family:var(--cond);font-weight:800;font-size:40px;line-height:.9;color:var(--hot);letter-spacing:.01em}
.ev.hasfly:not(.noimg) .time{display:block}
.ev h3{margin:6px 0 2px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:25px;line-height:.98;letter-spacing:.01em}
.venue{margin:0;color:var(--dim);font-size:14px;line-height:1.35}
.go{display:inline-block;margin-top:8px;font-family:var(--serif);font-style:italic;font-size:15px;color:var(--hot);border-bottom:1px solid rgba(255,165,0,.5)}
.pin{position:relative;width:114px;transform:rotate(-2.5deg);transition:transform .15s}
.flip .pin{transform:rotate(2deg)}
.pin::before{content:"";position:absolute;z-index:2;top:-7px;left:50%;width:46px;height:15px;margin-left:-23px;background:rgba(235,225,200,.42);transform:rotate(-5deg)}
.ev:active .pin{transform:rotate(0) scale(.97)}
.tile{position:relative;width:114px;height:142px;overflow:hidden;background:var(--hot);color:#000;display:flex;align-items:center;justify-content:center;font-family:var(--cond);font-weight:800;font-size:44px;letter-spacing:.01em;box-shadow:0 10px 24px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.06)}
.tile img{position:absolute;inset:0;width:114px;height:142px;object-fit:cover;display:block;background:#121212}
.faq{margin:28px 16px 0}
.faq h2,.more h2{margin:0 0 10px;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:30px;line-height:.95}
.faq h2 em{font-family:var(--serif);font-style:italic;font-weight:400;text-transform:none;color:var(--hot);font-size:.8em}
.faq details{border-top:1px solid var(--line)}
.faq details:last-child{border-bottom:1px solid var(--line)}
.faq summary{list-style:none;cursor:pointer;display:grid;grid-template-columns:1fr auto;gap:12px;align-items:center;min-height:44px;padding:14px 0;font-size:16px;font-weight:600;line-height:1.3}
.faq summary::-webkit-details-marker{display:none}
.faq summary::after{content:"+";font-family:var(--cond);font-weight:800;font-size:26px;line-height:1;color:var(--hot)}
.faq details[open] summary::after{content:"\2013"}
.faq p{margin:0 0 16px;color:#ccc;font-size:15px;max-width:34em}
.more{margin:30px 0 0;padding:20px 16px 8px;background:var(--bg2);border-top:1px solid var(--line)}
.more h2{font-size:14px;letter-spacing:.2em;color:var(--dim);margin-bottom:4px}
.more a{display:grid;grid-template-columns:1fr auto;align-items:center;min-height:56px;padding:13px 0;border-bottom:1px solid #222;font-family:var(--cond);font-weight:800;text-transform:uppercase;font-size:30px;line-height:1;letter-spacing:.01em}
.more a:last-child{border-bottom:0}
.more a span{color:var(--hot);font-family:var(--body);font-weight:400;font-size:20px}
footer{padding:18px 16px 24px;background:var(--bg2);color:#777;font-size:12px}
.mock{margin:0;padding:14px 16px 30px;background:#0b0b0b;border-top:1px dashed var(--line);color:var(--dim);font-size:12px}
.mock h2{margin:0 0 10px;font:600 12px/1 var(--body);letter-spacing:.14em;text-transform:uppercase;color:var(--dim)}
.mock div{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mock button{appearance:none;min-height:44px;background:#121212;color:#fff;border:1px solid var(--line);font:13px/1.2 var(--body);padding:8px}
.mock button[aria-pressed=true]{border-color:var(--hot);color:var(--hot)}
</style>
</head>
<body>
<div class="page">

<header class="top">
  <a href="#">Bachata <b>Calendar</b></a>
  <span>London</span>
</header>

<main>
<section class="hero">
  <p class="kick" id="kick">Fri 11 &ndash; Sun 13 Dec <i>&bull;</i> 7 events</p>
  <h1><span class="a">Bachata</span> <span class="b">this weekend</span> <span class="c">in London</span></h1>
  <p class="intro">Pick a day. Tap an event for details.</p>
</section>

<nav class="rail" id="rail" aria-label="Jump to a day">
  <div class="days" id="days">
    <a href="#fri">Fri <small>11 &middot; 2</small></a>
    <a href="#sat">Sat <small>12 &middot; 3</small></a>
    <a href="#sun">Sun <small>13 &middot; 2</small></a>
  </div>
</nav>

<section class="day" id="fri" data-short="Fri 11">
  <h2><span class="n" aria-hidden="true">11</span><span class="w">Friday 11 Dec</span></h2>
  <p class="cnt">2 events</p>
  <a class="ev hasfly" href="#" data-t="19:00">
    <div class="pin"><div class="tile"><span aria-hidden="true">19:00</span><img src="DATA" alt="Unidos Flow" width="114" height="142" loading="lazy" onerror="this.style.display='none';this.closest('.ev').classList.add('noimg')"></div></div>
    <div>
      <div class="time">19:00</div>
      <h3>Unidos Flow</h3>
      <p class="venue">G Happy Feet Studios</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <a class="ev flip hasfly" href="#" data-t="19:30">
    <div class="pin"><div class="tile"><span aria-hidden="true">19:30</span><img src="DATA" alt="Sensual Fridays" width="114" height="142" loading="lazy" onerror="this.style.display='none';this.closest('.ev').classList.add('noimg')"></div></div>
    <div>
      <div class="time">19:30</div>
      <h3>Sensual Fridays</h3>
      <p class="venue">BPM Dance Studios</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <p class="none" hidden>Nothing listed for Friday yet. See <a href="#">Tonight</a> or <a href="#">all parties</a>.</p>
</section>
<section class="day" id="sat" data-short="Sat 12">
  <h2><span class="n" aria-hidden="true">12</span><span class="w">Saturday 12 Dec</span></h2>
  <p class="cnt">3 events</p>
  <a class="ev hasfly" href="#" data-t="14:30">
    <div class="pin"><div class="tile"><span aria-hidden="true">14:30</span><img src="DATA" alt="Daytime Bachata Social" width="114" height="142" loading="lazy" onerror="this.style.display='none';this.closest('.ev').classList.add('noimg')"></div></div>
    <div>
      <div class="time">14:30</div>
      <h3>Daytime Bachata Social</h3>
      <p class="venue">Southbank Club</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <a class="ev flip" href="#" data-t="19:00">
    <div class="pin"><div class="tile"><span aria-hidden="true">19:00</span></div></div>
    <div>
      <div class="time">19:00</div>
      <h3>Bachateame</h3>
      <p class="venue">Ritmo Latino Studio</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <a class="ev" href="#" data-t="19:30">
    <div class="pin"><div class="tile"><span aria-hidden="true">19:30</span></div></div>
    <div>
      <div class="time">19:30</div>
      <h3>Bachata on Saturday: XMAS PARTY!</h3>
      <p class="venue">The Vault</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <p class="none" hidden>Nothing listed for Saturday yet. See <a href="#">Tonight</a> or <a href="#">all parties</a>.</p>
</section>
<section class="day" id="sun" data-short="Sun 13">
  <h2><span class="n" aria-hidden="true">13</span><span class="w">Sunday 13 Dec</span></h2>
  <p class="cnt">2 events</p>
  <a class="ev" href="#" data-t="17:00">
    <div class="pin"><div class="tile"><span aria-hidden="true">17:00</span></div></div>
    <div>
      <div class="time">17:00</div>
      <h3>Klau Ladies Team</h3>
      <p class="venue">BPM Dance Studios</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <a class="ev flip" href="#" data-t="18:30">
    <div class="pin"><div class="tile"><span aria-hidden="true">18:30</span></div></div>
    <div>
      <div class="time">18:30</div>
      <h3>Musketeers</h3>
      <p class="venue">Be At One</p>
      <span class="go">See details &rarr;</span>
    </div>
  </a>
  <p class="none" hidden>Nothing listed for Sunday yet. See <a href="#">Tonight</a> or <a href="#">all parties</a>.</p>
</section>

<p class="allnone" id="allnone" hidden><span>Nothing listed for this weekend yet.</span><br>See <a href="#">Tonight</a> or <a href="#">all parties</a>.</p>

<section class="faq" id="faq">
  <h2>Quick answers <em>before you go</em></h2>
</section>
</main>

<nav class="more" aria-label="More bachata in London">
  <h2>Not this weekend?</h2>
  <a href="#"><div>Tonight</div><span>&rarr;</span></a>
  <a href="#"><div>Monday</div><span>&rarr;</span></a>
  <a href="#"><div>Tuesday</div><span>&rarr;</span></a>
  <a href="#"><div>Wednesday</div><span>&rarr;</span></a>
  <a href="#"><div>Thursday</div><span>&rarr;</span></a>
  <a href="#"><div>All parties</div><span>&rarr;</span></a>
  <a href="#"><div>Find a class</div><span>&rarr;</span></a>
  <a href="#"><div>New to bachata?</div><span>&rarr;</span></a>
</nav>
<footer>Bachata Calendar &middot; London</footer>

<section class="mock" aria-label="Mockup states">
  <h2>Mockup states</h2>
  <div id="mockbtns">
    <button type="button" data-s="real" aria-pressed="true">Real weekend</button>
    <button type="button" data-s="sunempty" aria-pressed="false">Sunday empty</button>
    <button type="button" data-s="allempty" aria-pressed="false">Whole weekend empty</button>
    <button type="button" data-s="sattoday" aria-pressed="false">Saturday today</button>
  </div>
</section>

</div>
<script>
(function(){
  [].forEach.call(document.querySelectorAll('.pin img'),function(i){if(i.complete&&i.naturalWidth===0){i.style.display='none';var e=i.closest('.ev');if(e)e.classList.add('noimg')}});
})();
</script>
<script>
(function(){
  var QA=[
    ["What days does this page cover?","This page covers the weekend. Use the day bar to jump between the days it lists."],
    ["Are the times start times?","Each event shows the time listed for it, in 24-hour format. Tap an event for its details."],
    ["Where do I find Monday to Thursday?","Use the links at the bottom of this page: Monday, Tuesday, Wednesday and Thursday each have their own link."],
    ["Do I need a partner or experience?","This page lists classes, socials and parties. Tap an event for its details: the event page says who it is for."]
  ];
  var faq=document.getElementById('faq');
  QA.forEach(function(q,i){
    var d=document.createElement('details'); if(i===0)d.open=true;
    var s=document.createElement('summary'); s.textContent=q[0];
    var p=document.createElement('p'); p.textContent=q[1];
    d.appendChild(s); d.appendChild(p); faq.appendChild(d);
  });
  var ld=document.createElement('script'); ld.type='application/ld+json';
  ld.text=JSON.stringify({"@context":"https://schema.org","@type":"FAQPage","mainEntity":QA.map(function(q){return {"@type":"Question","name":q[0],"acceptedAnswer":{"@type":"Answer","text":q[1]}}})});
  document.head.appendChild(ld);

  var daysEl=document.getElementById('days');
  var tabs=[].slice.call(daysEl.querySelectorAll('a'));
  var secs=[].slice.call(document.querySelectorAll('.day'));
  function mark(id){
    daysEl.classList.add('moved');
    tabs.forEach(function(t){t.classList.toggle('on',t.getAttribute('href')==='#'+id)});
  }
  if('IntersectionObserver' in window){
    var io=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting)mark(e.target.id)})},{rootMargin:'-100px 0px -60% 0px'});
    secs.forEach(function(s){io.observe(s)});
  }
  function apply(state){
    var rail=document.getElementById('rail');
    daysEl.classList.remove('moved');
    tabs.forEach(function(t){t.classList.remove('on');t.hidden=false});
    document.getElementById('allnone').hidden=true;
    rail.hidden=false;
    secs.forEach(function(s){
      s.hidden=false;
      [].forEach.call(s.querySelectorAll('.ev'),function(e){e.hidden=false});
    });
    if(state==='sunempty') [].forEach.call(document.querySelectorAll('#sun .ev'),function(e){e.hidden=true});
    if(state==='allempty'){secs.forEach(function(s){s.hidden=true});rail.hidden=true;document.getElementById('allnone').hidden=false}
    if(state==='sattoday'){secs[0].hidden=true;tabs[0].hidden=true}
    var total=0,vis=[];
    secs.forEach(function(s,i){
      if(s.hidden)return;
      var evs=[].filter.call(s.querySelectorAll('.ev'),function(e){return !e.hidden});
      var n=evs.length; total+=n; vis.push(s);
      s.querySelector('.none').hidden=n>0;
      s.querySelector('.cnt').textContent=n?(n+' event'+(n>1?'s':'')):'Nothing listed yet';
      tabs[i].querySelector('small').innerHTML=s.getAttribute('data-short').split(' ')[1]+' &middot; '+n;
    });
    var k=document.getElementById('kick');
    k.innerHTML=vis.length?(vis[0].getAttribute('data-short')+' &ndash; '+vis[vis.length-1].getAttribute('data-short')+' Dec'+(total?' <i>&bull;</i> '+total+' event'+(total>1?'s':''):'')):'This weekend';
    [].forEach.call(document.querySelectorAll('#mockbtns button'),function(b){b.setAttribute('aria-pressed',b.getAttribute('data-s')===state?'true':'false')});
  }
  [].forEach.call(document.querySelectorAll('#mockbtns button'),function(b){b.addEventListener('click',function(){apply(b.getAttribute('data-s'))})});
  tabs.forEach(function(t){t.addEventListener('click',function(){mark(t.getAttribute('href').slice(1))})});
  document.addEventListener('click',function(e){var a=e.target.closest&&e.target.closest('a[href="#"]');if(a)e.preventDefault()});
})();
</script>
</body>
</html>
