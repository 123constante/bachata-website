<title>Nights Card Ideas</title>
<meta name="claude:search" content="Phone mockup of three new whole-card ideas for the Nights after-party card: poster rearranged, bolder sticker poster, and a fully different night-sky card. Each shown not joined and joined, 390px wide.">
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@500;800&family=JetBrains+Mono:wght@800&family=Inter:wght@500;700;800&display=swap">
<style>
/* Page: three 390px phone frames, one idea each; tabs switch the state for all three. */
:root{--bg:#e9e6df;--fg:#1d1b18;--mut:#6b665d;--line:#c9c3b6;--acc:#e23a24;
--b-bg:#f2eadb;--b-ink:#151311;--b-mute:#6b6257;--b-red:#e23a24;--b-stub:#fffaf0;--b-tint:#e7dcc7;--gold:#eda823;
--n-1:#1d1842;--n-2:#3b1c5a;--n-acc:#ffd35a;--n-ok:#8be8b0}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#1b1a18;--fg:#efece4;--mut:#a29c90;--line:#3a3732;--acc:#ff6a55;color-scheme:dark}}
:root[data-theme="dark"]{--bg:#1b1a18;--fg:#efece4;--mut:#a29c90;--line:#3a3732;--acc:#ff6a55;color-scheme:dark}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--fg);font-family:Inter,system-ui,sans-serif;padding-block:16px;padding-left:max(16px,env(safe-area-inset-left,0px));padding-right:max(16px,env(safe-area-inset-right,0px))}
h1{font-size:20px;margin:0 0 4px}
.note{color:var(--mut);font-size:14px;line-height:1.4;margin:0 0 12px;max-width:62ch}
.tabs{display:flex;gap:8px;margin:0 0 16px;flex-wrap:wrap}
.tabs button{font:700 14px Inter,sans-serif;min-height:44px;padding:0 16px;border-radius:22px;border:2px solid var(--fg);background:transparent;color:var(--fg);cursor:pointer}
.tabs button[aria-pressed="true"]{background:var(--fg);color:var(--bg)}
.row{display:flex;gap:24px 20px;flex-wrap:wrap;align-items:flex-start}
.col{min-width:0;width:390px;max-width:100%}
.cap{font:700 12px Inter;letter-spacing:.06em;text-transform:uppercase;margin:0;color:var(--acc)}
.col h2{font-size:17px;margin:2px 0 2px}
.why{font-size:13px;line-height:1.4;color:var(--mut);margin:0 0 8px;min-height:3.6em}

/* phone frame, poster page behind every card */
.phone{width:390px;max-width:100%;height:540px;overflow:hidden;position:relative;background:var(--b-bg);color:var(--b-ink);font-family:"Bricolage Grotesque",sans-serif;border:2px solid #000;border-radius:14px;background-image:radial-gradient(rgba(0,0,0,.06) 1px,transparent 1px);background-size:6px 6px}
.phone button{font:inherit;color:inherit;cursor:pointer;margin:0}
.hdr{height:50px;border-bottom:2px solid var(--b-ink);display:flex;align-items:center;justify-content:space-between;padding:0 14px;font-weight:800;font-size:14px}
.hdr i{width:28px;height:28px;border-radius:50%;background:#456;display:inline-block;margin-left:8px;vertical-align:middle}
.tab{position:absolute;left:0;right:0;bottom:0;height:70px;background:#fffaf0;border-top:2px solid var(--b-ink);display:flex;justify-content:space-around;align-items:center;font-weight:800;font-size:24px;color:var(--b-mute)}
.tab em{font-style:normal;color:var(--b-red);border:2px solid var(--b-red);padding:2px 12px;border-radius:4px;transform:rotate(-2deg)}
.mono{font:800 10px/1.3 "JetBrains Mono",monospace;letter-spacing:.08em;text-transform:uppercase}

/* shared poster parts */
.card{position:relative;margin:10px 12px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:8px;background:rgba(255,250,240,.7)}
.card h4{font-size:15px;font-weight:800;letter-spacing:-.03em;line-height:1.05;margin:0}
.days{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:7px}
.day{position:relative;height:44px;padding:0;border:2px solid var(--b-ink);border-radius:4px;background:var(--b-stub);display:grid;place-items:center;align-content:center;gap:1px;font:800 10px/1 "JetBrains Mono",monospace;text-transform:uppercase}
.day b{font:800 15px/1 "Bricolage Grotesque";letter-spacing:-.02em}
.day.sel{background:var(--b-ink);color:var(--b-bg)}
.day.in::after{content:"";position:absolute;left:50%;bottom:-5px;transform:translateX(-50%);width:9px;height:9px;border-radius:50%;background:var(--b-red);border:2px solid var(--b-bg)}
.big{font-size:18px;font-weight:800;letter-spacing:-.03em;line-height:1.05;margin:3px 0 0}
.big span{color:var(--b-red)}
.seats{display:grid;grid-template-columns:repeat(7,1fr);gap:3px;margin-top:6px}
.seats i{height:16px;border:2px solid var(--b-ink);border-radius:4px;background:var(--b-tint)}
.seats i.me{background:var(--gold)}
.seats i.nx{border-style:dashed}
.acts{display:flex;gap:6px;margin-top:8px}
.btn{flex:1;display:flex;min-height:44px;align-items:center;justify-content:center;background:var(--b-red);color:#fff!important;font-weight:800;font-size:14px;border-radius:23px;border:2px solid var(--b-red);padding:0 12px}
.btn.ghost{background:transparent;color:var(--b-ink)!important;border-color:var(--b-ink)}
.btn.sm{flex:0 0 auto}
.stamp{display:inline-block;transform:rotate(-4deg);border:2px solid var(--b-red);color:var(--b-red);font-weight:800;font-size:12px;padding:0 6px;border-radius:6px}
.msg{font-size:12px;font-weight:500;line-height:1.3;margin:5px 0 0}
.foot{color:var(--b-mute);margin-top:7px}

/* IDEA 1: Ticket stub. Poster look, count torn off to the right, buttons right under the days */
.a .top{display:flex;justify-content:space-between;align-items:baseline;gap:8px}
.a .top .mono{color:var(--b-red)}
.a .split{display:grid;grid-template-columns:1fr 78px;gap:8px;margin-top:10px;border-top:2px solid var(--b-ink);padding-top:7px}
.a .d{color:var(--b-mute)}
.a .stub{border-left:2px dashed var(--b-ink);padding-left:8px;display:grid;place-items:center;align-content:center;text-align:center;gap:2px}
.a .stub b{font-size:30px;line-height:1;letter-spacing:-.04em}
.a .stub b span{color:var(--b-red)}

/* IDEA 2: Sticker poster. Same family, louder: tilt, hard shadows, gold sticker, big stamp */
.b .card{margin-top:18px;border-style:solid;background:var(--b-stub);box-shadow:4px 4px 0 var(--b-ink);transform:rotate(-.6deg);padding:8px 9px 8px}
.b .kick{color:var(--b-mute)}
.b h4{max-width:70%;font-size:22px;transform:rotate(-2deg);transform-origin:left center;margin:1px 0 0}
.b h4 span{background:var(--b-red);color:#fff;padding:0 6px;border-radius:3px}
.b .sticker{position:absolute;top:-16px;right:-4px;width:64px;height:64px;border-radius:50%;background:var(--gold);border:2px solid var(--b-ink);box-shadow:2px 2px 0 var(--b-ink);transform:rotate(12deg);display:grid;place-items:center;align-content:center;text-align:center}
.b .sticker b{font-size:26px;line-height:.9}
.b .days{margin-top:22px}
.b .day:nth-child(odd){transform:rotate(-2deg)}
.b .day:nth-child(even){transform:rotate(1.5deg)}
.b .day.sel{background:var(--b-red);color:#fff;box-shadow:2px 2px 0 var(--b-ink)}
.b .day.in::after{content:"\2605";left:auto;right:-5px;top:-7px;bottom:auto;transform:rotate(14deg);width:15px;height:15px;border:2px solid var(--b-ink);background:var(--gold);color:var(--b-ink);font:800 9px/11px "Bricolage Grotesque";text-align:center}
.b .line{position:relative;margin-top:7px}
.b .big{font-size:17px;max-width:72%}
.b .yes{position:absolute;right:2px;top:-4px;transform:rotate(-9deg);border:4px double var(--b-red);color:var(--b-red);background:rgba(255,250,240,.9);font-weight:800;font-size:27px;line-height:1.1;letter-spacing:-.03em;padding:1px 9px;border-radius:8px}
.b .crowd{display:flex;gap:4px;align-items:center;margin-top:7px}
.b .crowd i{width:32px;height:32px;border-radius:50%;border:2px solid var(--b-ink);background:var(--b-tint);font:800 15px/28px "Bricolage Grotesque";font-style:normal;text-align:center;flex:0 0 auto}
.b .crowd i.me{background:var(--gold);transform:rotate(-8deg)}
.b .crowd i.nx{border-style:dashed}
.b .crowd span{margin-left:auto;color:var(--b-mute)}
.b .btn{border-radius:8px;border-color:var(--b-ink);box-shadow:3px 3px 0 var(--b-ink);font-size:15px;transform:rotate(-1deg)}
.b .btn.ghost{background:var(--b-stub);transform:rotate(1deg)}
.b .chatpv{margin-top:6px}
.b .chatpv .mono{color:var(--b-mute)}
.b .bub{margin:3px 0 0;padding:4px 9px;border:2px solid var(--b-ink);border-radius:12px;font:500 12px/1.25 Inter,sans-serif;max-width:78%;background:#fff}
.b .bub.l{border-bottom-left-radius:3px}
.b .bub.r{margin-left:auto;background:var(--b-tint);border-bottom-right-radius:3px}
.b .msg.sm{font-size:11px;line-height:1.3;color:var(--b-mute);margin:6px 0 0}
.b .lnk{display:inline-block;min-height:44px;margin:0 0 0 10px;background:none;border:0;text-decoration:underline;font:700 13px Inter,sans-serif;color:var(--b-ink)}
.b .tape{display:inline-block;background:var(--gold);padding:3px 8px;transform:rotate(1.2deg);margin-top:11px}

/* IDEA 3: Night sky. Leaves the poster look: dark card, round nights, city chip, one named button */
.c .card{border:0;border-radius:18px;padding:12px;background:linear-gradient(160deg,var(--n-1),var(--n-2));color:#fff;font-family:Inter,system-ui,sans-serif;box-shadow:0 6px 18px rgba(0,0,0,.28)}
.c .top{display:flex;justify-content:space-between;align-items:center;gap:8px}
.c h4{font:800 18px/1.1 Inter,sans-serif;letter-spacing:-.02em}
.c .when{font-size:12px;font-weight:500;color:rgba(255,255,255,.75);margin:2px 0 0}
.c .chip{min-height:44px;padding:0;border:0;background:none;display:flex;align-items:center}
.c .chip span{font:700 12px Inter;color:#fff;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);border-radius:16px;padding:6px 10px;white-space:nowrap}
.c .days{gap:4px;margin-top:4px}
.c .day{border:0;border-radius:22px;background:rgba(255,255,255,.1);color:#fff;font:700 10px/1 Inter;text-transform:none;gap:2px}
.c .day b{font:800 15px/1 Inter}
.c .day.in{background:var(--n-acc);color:var(--n-1)}
.c .day.in::after{content:none}
.c .day.sel{box-shadow:0 0 0 2px var(--n-1),0 0 0 4px #fff}
.c .prog{display:flex;gap:3px;margin-top:12px}
.c .prog i{flex:1;height:8px;border-radius:4px;background:rgba(255,255,255,.18)}
.c .prog i.me{background:var(--n-acc)}
.c .cnt{display:flex;justify-content:space-between;gap:8px;font-size:12px;font-weight:500;color:rgba(255,255,255,.8);margin-top:5px}
.c .cnt b{color:#fff;font-weight:800}
.c .go{display:flex;width:100%;min-height:48px;align-items:center;justify-content:center;margin-top:10px;border:0;border-radius:24px;background:var(--n-acc);color:var(--n-1)!important;font:800 15px Inter}
.c .inrow{display:flex;gap:8px;align-items:center;margin-top:10px}
.c .ok{flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:22px;background:rgba(139,232,176,.16);color:var(--n-ok);font:800 15px Inter}
.c .leave{min-height:44px;padding:0 14px;border-radius:22px;border:1.5px solid rgba(255,255,255,.5);background:none;color:#fff!important;font:700 13px Inter}
.c .fine{font-size:11px;font-weight:500;line-height:1.35;color:rgba(255,255,255,.72);margin:8px 0 0;text-align:center}
@media (prefers-reduced-motion:reduce){*{transition:none!important}}
</style>

<h1>Nights card: sticker poster</h1>
<p class="note">Round 13 (card shorter: no example chat, no circles, no date line, no tape; sticker no longer covers text). Round 12 (owner pick Pro: count only on joined nights, no Invite, safety line, inline city picker if no home city). Round 11 (small fixes: sorted nights, Leave day, fewer 7s, Count me in). Round 10 (you can join several nights; sample chat labelled Example; chat wording one term). Round 9 (round 8 plateaued at about 3 of 5, so: headline names the purpose, sample chat shows it). Before: round 8 (round 7 scored 2 to 3.5): no closing date, says the chat opens in this app, joined night keeps its star when you look at another night, sticker reads 7 to start / 6 more: says it is a group chat, what 7 means, who sees what, what if under 7, and the email. One default night (tonight, else the next). &ldquo;Other nights&rdquo; opens the 7-day row. Tap Join, Leave or Other nights inside the phone.</p>
<div class="tabs" role="group" aria-label="State">
  <button type="button" id="b-none" aria-pressed="true">Not joined yet</button>
  <button type="button" id="b-in" aria-pressed="false">You&rsquo;re in</button>
</div>
<div class="row" id="stage"></div>
<p class="note" style="margin-top:14px">Sizes: buttons and night tiles are 44px tall; no text under 10px. Night tiles are 44px here (38px in the trim), so the card is about 6px taller.</p>

<script>
var DAYS=[['Sat',12],['Sun',13],['Mon',14],['Tue',15],['Wed',16],['Thu',17],['Fri',18]];
var state='none',more=false,sel=0,jn=[];var NAMES=['Saturday 12 December','Sunday 13 December','Monday 14 December','Tuesday 15 December','Wednesday 16 December','Thursday 17 December','Friday 18 December'];
function days(){var on=state==='in';return '<div class="days" role="group" aria-label="Pick a night">'+DAYS.map(function(d,i){return '<button type="button" class="day'+(i===sel?' sel':'')+(jn.indexOf(i)>-1?' in':'')+'">'+d[0]+'<b>'+d[1]+'</b></button>'}).join('')+'</div>'}
var VIEWON=false;function seven(tag,cls,me){var on=VIEWON,h='<div class="'+cls+'">';for(var i=0;i<7;i++)h+='<'+tag+(on&&i<(cls==='crowd'?3:1)?' class="me">'+me:(i===(on?(cls==='crowd'?3:1):0)?' class="nx">':'>'))+'</'+tag+'>';return h}

function ideaA(){
 var on=state==='in';
 return '<div class="card"><div class="top"><h4>Pre-party or after-party?</h4><span class="mono">Leeds</span></div>'+days()
 +'<div class="split"><div><div class="mono d">Wednesday 16 December</div>'
 +(on?'<div class="big"><span class="stamp">You&rsquo;re in</span> Only <span>6 more</span> and it opens</div>'
     :'<div class="big">Be one of <span>7</span> to open the chat</div>')
 +seven('i','seats','')+'</div></div>'
 +'<div class="stub"><b>'+(on?'<span>1</span>':'0')+'/7</b><span class="mono">joined</span></div></div>'
 +(on?'<p class="msg">We&rsquo;ll email you when the chat opens.</p><div class="acts"><button type="button" class="btn ghost" data-go="none">Leave this night</button></div>'
     :'<div class="acts"><button type="button" class="btn" data-go="in">Join Leeds group</button><button type="button" class="btn ghost sm">Other city</button></div>')
 +'<div class="mono foot">&#8987; Temporary chat &middot; closes Thursday 12 noon</div></div>';
}
function ideaB(){
 var on=jn.indexOf(sel)>-1,away=jn.length>0&&!on;VIEWON=on;
 var nm=NAMES[sel],wd=nm.split(' ')[0];
 return '<div class="card"><div class="sticker">'+(on?'<b>4</b><span class="mono">to go</span>':'<b>7</b><span class="mono">to open</span>')+'</div>'
 +'<h4><span>'+(sel===0?'Tonight&rsquo;s':wd+'&rsquo;s')+' group chat</span></h4>'+(more?days():'')
 +'<div class="line"><div class="big">'+(on?'<span>4 more</span> dancers and it opens':'Plan it together. Opens at <span>7</span> dancers')+'</div>'+(on?'<span class="yes">In</span>':'')+'</div>'
 +(on?'<div class="crowd"><span class="mono" style="margin:0">3 of 7 joined</span></div>':'')
 +'<p class="msg sm">'+(on?'We&rsquo;ll email you when it opens in this app.':(away?'You&rsquo;re in for '+jn.slice().sort(function(a,b){return a-b}).map(function(i){return NAMES[i].split(' ')[0]}).join(', ').replace(/, ([^,]*)$/,' and $1')+'. ':'')+'Only chat members see your name. Mute or report anytime.')+'</p>'
 +(on?'<div class="acts"><button type="button" class="btn" data-more="1">'+(more?'Hide nights':'Other nights')+'</button><button type="button" class="lnk" data-go="none">Leave '+wd+'</button></div>'
     :'<div class="acts"><button type="button" class="btn" data-go="in">'+(away?'Join '+wd+' too':'Count me in')+'</button><button type="button" class="btn ghost sm" data-more="1">'+(more?'Hide nights':'Other nights')+'</button></div>')
 +'</div>';
}
function ideaC(){
 var on=state==='in';
 return '<div class="card"><div class="top"><div><h4>'+(on?'See you Wednesday':'Out on Wednesday?')+'</h4><p class="when">Wednesday 16 December</p></div>'
 +'<button type="button" class="chip" aria-label="City: Leeds. Change city"><span>Leeds'+(on?'':' &#9662;')+'</span></button></div>'+days()
 +seven('i','prog','')+'</div>'
 +'<div class="cnt"><span><b>'+(on?'1':'0')+' of 7</b> joined</span><span>'+(on?'6 more and the chat opens':'7 dancers open the chat')+'</span></div>'
 +(on?'<div class="inrow"><span class="ok">&#10003; You&rsquo;re in</span><button type="button" class="leave" data-go="none">Leave this night</button></div>'
     :'<button type="button" class="go" data-go="in">Join Wednesday &middot; Leeds</button>')
 +'<p class="fine">Temporary chat. Closes Thursday 12 noon.'+(on?' We&rsquo;ll email you when it opens.':'')+'</p></div>';
}
var IDEAS=[
 ['b','Idea 2 &middot; round 4','Sticker poster','No city. One group for everyone going out that night, a line saying what it is, and one chunky Join button.',ideaB]
];
function render(){
 document.getElementById('stage').innerHTML=IDEAS.map(function(x){
  return '<div class="col"><p class="cap">'+x[1]+'</p><h2>'+x[2]+'</h2><p class="why">'+x[3]+'</p>'
  +'<div class="phone '+x[0]+'"><div class="hdr"><span>&#128197;</span><span>Dancer <i></i> Switch</span></div>'+x[4]()
  +'<div class="tab"><span>Home</span><em>Nights</em><span>Me</span></div></div></div>';
 }).join('');
 document.getElementById('b-in').setAttribute('aria-pressed',state==='in');
 document.getElementById('b-none').setAttribute('aria-pressed',state==='none');
}
document.getElementById('b-in').onclick=function(){state='in';jn=[sel];render()};
document.getElementById('b-none').onclick=function(){state='none';jn=[];render()};
document.getElementById('stage').onclick=function(e){var m=e.target.closest('[data-more]');if(m){more=!more;render();return}var d=e.target.closest('.day');if(d){sel=[].indexOf.call(d.parentNode.children,d);render();return}var b=e.target.closest('[data-go]');if(b){var g=b.getAttribute('data-go'),k=jn.indexOf(sel);if(g==='in'&&k<0){jn.push(sel);jn.sort(function(a,b){return a-b})}if(g==='none'&&k>-1)jn.splice(k,1);state=jn.length?'in':'none';render()}};
render();
</script>

<!-- Worker note: write INVENTORY.md first (every field, state and option from the admin app, the current Website and the public page, file:line cited, GAPs listed) BEFORE building, and end with a coverage count. -->
