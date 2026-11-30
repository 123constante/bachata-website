# Gig Poster part 1: approved look (design spec for workers)

Owner approved 2026-11-30 ("build this"). Mockup: https://claude.ai/artifact/P3bZJjFrLyyNuSixuxQwo3 (sections 1-2 only; section 3 after-party is NOT part 1). This file carries the mockup CSS and markup VERBATIM so workers can port it. Port the look exactly; do not redesign. Inventory/coverage: every case A-H below must be covered by a test (see each brief INVENTORY section).

## Cases on Home (after pay, ?o= present)
- A Paid, 1 ticket: stamp, stub first, then the one profile line (profile <100%).
- B1 Paid, 3 tickets folded: one stub reads "3 tickets"; QR 1 of 3 shows straight away; button "Show all 3 tickets".
- B2 Paid, 3 tickets fanned: one stub per ticket, own QR + door code; button "Fold back to one stub".
- C Long name (53+ chars), 2 tickets folded: name wraps in poster head, stub keeps shape.
- D Confirming payment (slow phone): no stamp, no QR, greyed ghost stub, spinner, role=status.
- E Payment failed: plain message, nothing charged; Try again goes back to the event; Get help.
- F 1 of 2 tickets refunded: refunded stub crossed through and stamped; other valid; hint line.
- G Night happened, ticket used: no booked stamp; stub reads "Used / checked in"; Rate it stars below.
- H Profile at 100%: same as A with no profile line.

Nav (all dancer-app screens, flag on): top bar = "Bachata Calendar" link to public site (left), bell + profile switch (right); bottom = torn poster strip with big words Home / Nights / Me, active one stamped/underlined (round 2 nav EXACTLY). Red ink accents: stars, counts, spinner. Poster stays light in dark mode. No start time on the ticket. "Send to a friend" button is REMOVED (not built).

## CSS (verbatim from mockup; .B = app root)

```css
<style>
:root{
  --page-bg:#eceae6; --page-ink:#18161c; --page-muted:#5e5a66; --page-line:#d3cfc8; --page-card:#f8f7f4; --bezel:#0d0d10;
  --b-bg:#f2eadb; --b-ink:#151311; --b-mute:#6b6257; --b-red:#e23a24; --b-line:#151311; --b-stub:#fffaf0; --b-tint:#e7dcc7; --b-dim:#a79e90; --b-ok:#1d6b3a;
}
@media (prefers-color-scheme: dark){
  :root:not([data-theme="light"]){
    --page-bg:#121116; --page-ink:#efedf3; --page-muted:#9c97a8; --page-line:#2a2731; --page-card:#1a1820; --bezel:#000;
  }
}
/* ============ APP: GIG POSTER ============ */
.B{position:absolute;inset:0;display:flex;flex-direction:column;background:var(--b-bg);color:var(--b-ink);font-family:"Bricolage Grotesque",sans-serif;background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1.2px);background-size:5px 5px}
.B .scroll{flex:1;overflow-y:auto;overflow-x:hidden;scrollbar-width:none;padding-bottom:96px}
.B .scroll::-webkit-scrollbar{display:none}
.ico{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
.sb{height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 30px;font:600 15px/1 "Inter Tight",sans-serif;flex:none}
.sb i{display:inline-block;width:24px;height:11px;border:1.5px solid currentColor;border-radius:3px;position:relative}
.sb i::after{content:"";position:absolute;inset:1.5px 6px 1.5px 1.5px;background:currentColor;border-radius:1px}

/* hero */
.B .hero{padding:16px 16px 4px;position:relative}
.B .kick{font:800 12px/1 "JetBrains Mono",monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--b-red)}
.B .stamp{display:inline-block;transform:rotate(-4deg);border:3px solid var(--b-red);color:var(--b-red);font-weight:800;font-size:21px;letter-spacing:-.01em;padding:3px 12px;border-radius:6px;box-shadow:inset 0 0 0 1px rgba(226,58,36,.25)}
.B .ename{font-size:36px;line-height:.96;font-weight:800;letter-spacing:-.035em;margin-top:10px}
.B .ename.long{font-size:29px}
.B .when{font-family:Fraunces,serif;font-style:italic;font-weight:700;font-size:20px;margin-top:8px}
.B .where{font-size:14.5px;font-weight:500;color:var(--b-mute);margin-top:1px}

/* stubs */
.B .stubs{padding:10px 16px 0;position:relative}
.B .stub{display:flex;background:var(--b-stub);border:2px solid var(--b-ink);border-radius:4px;position:relative;box-shadow:5px 5px 0 var(--b-ink)}
.B .stub .q{padding:10px;border-right:2px dashed var(--b-ink);display:grid;place-items:center;position:relative}
.B .stub .q::before,.B .stub .q::after{content:"";position:absolute;right:-9px;width:16px;height:16px;border-radius:50%;background:var(--b-bg);border:2px solid var(--b-ink)}
.B .stub .q::before{top:-9px;clip-path:inset(50% 0 0 0)}
.B .stub .q::after{bottom:-9px;clip-path:inset(0 0 50% 0)}
.B .stub .q svg{width:124px;height:124px;display:block}
.B .stub .t{padding:10px 10px 10px 14px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;min-width:0;flex:1}
.B .stub small{font-size:11px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--b-mute)}
.B .stub .n{font-size:28px;font-weight:800;letter-spacing:-.03em;line-height:1}
.B .stub .n span{color:var(--b-red)}
.B .stub .code{font:800 20px/1 "JetBrains Mono",monospace;letter-spacing:.02em}
.B .stub .for{font-family:Fraunces,serif;font-style:italic;font-size:14px;color:var(--b-mute)}
/* closed pile */
.B .pile{position:relative;margin-bottom:12px}
.B .pile::before,.B .pile::after{content:"";position:absolute;inset:0;background:var(--b-stub);border:2px solid var(--b-ink);border-radius:4px}
.B .pile::before{transform:translate(12px,12px) rotate(1.6deg)}
.B .pile::after{transform:translate(6px,6px) rotate(-1deg)}
.B .pile .stub{z-index:1;box-shadow:none}
.B .count{display:inline-flex;align-items:center;gap:6px;background:var(--b-red);color:#fff;font-weight:800;font-size:14px;height:30px;padding:0 10px;border-radius:4px;transform:rotate(-2deg);align-self:flex-start}
.B .fanbtn{margin:16px 16px 0;width:calc(100% - 32px);height:46px;border:2px solid var(--b-ink);border-radius:23px;font-weight:800;font-size:15px;display:flex;align-items:center;justify-content:center;gap:8px;background:var(--b-stub)}
/* fanned */
.B .fan{display:flex;flex-direction:column;gap:10px}
.B .fan .stub:nth-child(1){transform:rotate(-1deg)}
.B .fan .stub:nth-child(2){transform:rotate(.8deg);margin-left:6px}
.B .fan .stub:nth-child(3){transform:rotate(-.6deg)}
.B .fan .stub .q svg{width:104px;height:104px}
.B .fan .send{height:44px;display:flex;align-items:center;gap:6px;font-weight:800;font-size:13.5px;border-bottom:2px solid var(--b-ink);align-self:flex-start;padding:0 2px}
.B .fan .send svg{width:16px;height:16px}
.B .hint{font-size:13px;color:var(--b-mute);padding:10px 16px 0;font-weight:500;line-height:1.35}

/* nudge */
.B .nudge{margin:16px 16px 0;border-top:3px solid var(--b-ink);border-bottom:3px solid var(--b-ink);padding:12px 0;display:flex;gap:12px;align-items:flex-start}
.B .pct{font-size:38px;font-weight:800;letter-spacing:-.04em;line-height:.9;color:var(--b-red);flex:none}
.B .pct small{display:block;font-size:10.5px;letter-spacing:.08em;color:var(--b-ink);margin-top:4px;text-transform:uppercase}
.B .nudge p{font-size:14.5px;line-height:1.33;font-weight:500}
.B .btn{display:inline-flex;height:46px;align-items:center;justify-content:center;gap:6px;padding:0 18px;background:var(--b-red);color:#fff;font-weight:800;font-size:15px;border-radius:23px;border:2px solid var(--b-red)}
.B .btn.ink{background:var(--b-ink);border-color:var(--b-ink);color:var(--b-bg)}
.B .btn.ghost{background:transparent;color:var(--b-ink);border-color:var(--b-ink)}
.B .btn svg{width:18px;height:18px}
.B .nudge .btn{margin-top:8px}
.B .nudge.slim{align-items:center;padding:8px 0}
.B .nudge.slim .pct{font-size:28px}
.B .nudge.slim p{flex:1;font-size:14px}
.B .nudge.slim a{font-weight:800;font-size:14px;color:var(--b-red);height:44px;display:flex;align-items:center;gap:2px}

/* plans rows */
.B .plans{padding:14px 16px 8px}
.B h3{font-family:Fraunces,serif;font-style:italic;font-weight:500;font-size:19px;margin-bottom:2px}
.B .row{display:flex;align-items:center;gap:10px;min-height:54px;border-bottom:1.5px solid var(--b-ink);width:100%;text-align:left}
.B .row .k{flex:1;font-size:15.5px;font-weight:700;line-height:1.2;min-width:0}
.B .row .k small{display:block;font-size:13px;font-weight:500;color:var(--b-mute)}
.B .row .v{font-size:30px;font-weight:800;letter-spacing:-.04em}
.B .row .ar{width:20px;height:20px}
.B .stars{display:flex}
.B .stars button{width:32px;height:44px;display:grid;place-items:center}
.B .row .v.red{color:var(--b-red)}
.B .stars svg{width:23px;height:23px;fill:none;stroke:var(--b-ink);stroke-width:2}
.B .stars .on svg{fill:var(--b-red);stroke:var(--b-red)}

/* empty home */
.B .empty{padding:20px 16px 4px}
.B .empty .big{font-size:52px;line-height:.9;font-weight:800;letter-spacing:-.045em}
.B .empty .big span{color:var(--b-red)}
.B .empty p{font-size:15px;font-weight:500;margin-top:10px;max-width:320px}
.B .empty .btn{margin-top:14px;height:52px;font-size:17px;padding:0 22px}
.B .tear{margin:18px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:10px 12px;display:flex;gap:10px;align-items:center;background:rgba(255,250,240,.6)}
.B .tear b{font:800 13px/1.2 "JetBrains Mono",monospace;letter-spacing:.04em;text-transform:uppercase}
.B .tear span{font-size:13.5px;color:var(--b-mute)}

/* payment states */
.B .pay{margin:12px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:14px;display:flex;gap:14px;align-items:center;background:rgba(255,250,240,.7)}
.B .spin{width:46px;height:46px;border-radius:50%;border:5px solid var(--b-tint);border-top-color:var(--b-red);flex:none;animation:sp 1s linear infinite}
@keyframes sp{to{transform:rotate(360deg)}}
@media (prefers-reduced-motion:reduce){.B .spin{animation:none}}
.B .pay b{font-size:18px;font-weight:800;letter-spacing:-.02em;display:block;line-height:1.1}
.B .pay span{font-size:13.5px;color:var(--b-mute);display:block;margin-top:3px;line-height:1.3}
.B .ghoststub{margin:12px 16px 0;height:120px;border:2px dashed var(--b-dim);border-radius:4px;display:grid;place-items:center;color:var(--b-mute);font-weight:700;font-size:13.5px;text-align:center;padding:0 20px}
.B .fail{margin:12px 16px 0;border:3px solid var(--b-ink);background:var(--b-stub);padding:14px;box-shadow:5px 5px 0 var(--b-ink)}
.B .fail .x{display:inline-block;transform:rotate(-3deg);border:3px solid var(--b-ink);font-weight:800;font-size:18px;padding:2px 10px;border-radius:6px}
.B .fail p{font-size:14.5px;font-weight:500;margin-top:10px;line-height:1.35}
.B .fail ul{list-style:none;margin-top:8px;font-size:14px;font-weight:600}
.B .fail li{display:flex;gap:6px;align-items:center;padding:2px 0}
.B .fail li svg{width:16px;height:16px;color:var(--b-ok);stroke-width:3}
.B .fail .acts{display:flex;gap:10px;margin-top:12px}
.B .fail .acts .btn{flex:1}


/* top bar */
.B .tb{display:flex;align-items:center;gap:4px;height:52px;padding:0 10px 0 14px;border-bottom:3px solid var(--b-line);flex:none}
.B .site{height:44px;display:flex;align-items:center;gap:4px;font-weight:800;font-size:16px;letter-spacing:-.02em}
.B .site svg{width:15px;height:15px}
.B .sp{flex:1}
.B .bell{width:44px;height:44px;display:grid;place-items:center;position:relative}
.B .bell .badge{position:absolute;top:5px;right:3px;min-width:17px;height:17px;border-radius:9px;background:var(--b-red);color:#fff;font:800 10.5px/17px "Bricolage Grotesque";text-align:center;padding:0 4px}
.B .bell.open{background:var(--b-ink);color:var(--b-bg);border-radius:22px}
.B .who{height:44px;display:flex;align-items:center;gap:6px;padding:0 10px 0 4px;border:2px solid var(--b-ink);border-radius:22px;font-weight:800;font-size:13px}
.B .av{width:32px;height:32px;border-radius:50%;background:var(--b-red);color:#fff;display:grid;place-items:center;font-weight:800;font-size:12px;flex:none}
.B .who svg{width:14px;height:14px}

/* bottom torn strip */
.B .bbw{position:absolute;left:0;right:0;bottom:0;filter:drop-shadow(0 -2px 0 var(--b-ink)) drop-shadow(0 -6px 10px rgba(0,0,0,.12));z-index:5}
.B .bb{background:var(--b-stub);display:flex;justify-content:space-around;align-items:center;padding:14px 10px 24px;
  clip-path:polygon(0 9px,3% 4px,7% 10px,11% 3px,16% 8px,21% 2px,26% 9px,31% 5px,36% 10px,41% 2px,46% 7px,51% 3px,56% 10px,61% 4px,66% 8px,71% 1px,76% 9px,81% 4px,86% 10px,90% 3px,95% 8px,100% 4px,100% 100%,0 100%)}
.B .bb a{height:52px;min-width:88px;display:grid;place-items:center;font-size:27px;font-weight:800;letter-spacing:-.035em;color:var(--b-dim);padding:0 10px}
.B .bb a.on{color:var(--b-red);border:3px solid var(--b-red);border-radius:6px;transform:rotate(-3deg);height:46px;background:rgba(226,58,36,.06)}


/* ticket type line + stub states */
.B .stub .tt{font-size:13px;font-weight:700;line-height:1.2;margin-top:2px}
.B .stub.void .q svg,.B .stub.used .q svg{opacity:.18;filter:grayscale(1)}
.B .stub.void{background:repeating-linear-gradient(135deg,var(--b-stub) 0 10px,var(--b-tint) 10px 12px);box-shadow:5px 5px 0 var(--b-dim);border-color:var(--b-mute)}
.B .stub.void .code,.B .stub.void .n{text-decoration:line-through;text-decoration-thickness:3px;color:var(--b-mute)}
.B .vstamp{position:absolute;left:22px;top:50%;transform:translateY(-50%) rotate(-12deg);border:3px solid var(--b-red);color:var(--b-red);background:rgba(255,250,240,.85);font-weight:800;font-size:19px;padding:2px 10px;border-radius:5px;z-index:2;white-space:nowrap}
.B .vstamp.ink{border-color:var(--b-ink);color:var(--b-ink);font-size:15px;left:12px}
.B .vnote{font-size:13px;font-weight:600;color:var(--b-mute);margin-top:2px}
.B .ghost .stub{border-style:dashed;border-color:var(--b-dim);box-shadow:5px 5px 0 var(--b-tint);color:var(--b-dim)}
.B .ghost .stub .q{border-right-color:var(--b-dim)}
.B .ghost .qph{width:124px;height:124px;background:repeating-linear-gradient(45deg,var(--b-tint) 0 6px,transparent 6px 12px);border:2px dashed var(--b-dim)}
.B .ghost .bar0{height:12px;background:var(--b-tint);border-radius:2px;margin-top:6px}
.B .ratebox{margin:16px 16px 0;border-top:3px solid var(--b-ink);border-bottom:3px solid var(--b-ink);padding:8px 0;display:flex;align-items:center;gap:8px}
.B .ratebox .k{flex:1;font-size:16px;font-weight:800}
.B .ratebox .k small{display:block;font-size:12.5px;font-weight:500;color:var(--b-mute)}

.B .ap{margin:18px 16px 0;border:2px dashed var(--b-ink);border-radius:4px;padding:12px 14px 14px;background:rgba(255,250,240,.7);position:relative}
.B .ap .kick{display:block;margin-bottom:6px}
.B .ap h4{font-size:22px;font-weight:800;letter-spacing:-.03em;line-height:1.05}
.B .ap p{font-size:14px;font-weight:500;line-height:1.35;margin-top:6px}
.B .ap .steps{list-style:none;margin-top:8px;display:grid;gap:6px;font-size:14.5px;font-weight:600}
.B .ap .steps li{display:flex;gap:8px;align-items:center}
.B .ap .steps b{width:24px;height:24px;border-radius:50%;border:2px solid var(--b-red);color:var(--b-red);display:grid;place-items:center;font-size:13px;flex:none}
.B .ap .btn{margin-top:10px;width:100%}
.B .ap .in{display:inline-block;transform:rotate(-4deg);border:3px solid var(--b-red);color:var(--b-red);font-weight:800;font-size:18px;padding:2px 10px;border-radius:6px}
.B .ap .ub{position:absolute;top:10px;right:10px;min-width:24px;height:24px;border-radius:12px;background:var(--b-red);color:#fff;font:800 12px/24px "Bricolage Grotesque";text-align:center;padding:0 6px}
```

## Markup builders and cases (verbatim mockup JS; P1a/P2/P3 = after-party, NOT part 1)

```js
(function(){
  var I={
    bell:'<svg class="ico" viewBox="0 0 24 24"><path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
    swap:'<svg class="ico" viewBox="0 0 24 24"><path d="M7 4 3 8l4 4M3 8h14M17 20l4-4-4-4M21 16H7"/></svg>',
    home:'<svg class="ico" viewBox="0 0 24 24"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg>',
    moon:'<svg class="ico" viewBox="0 0 24 24"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>',
    me:'<svg class="ico" viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>',
    arrow:'<svg class="ico ar" viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    down:'<svg class="ico" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="m6 9 6 6 6-6"/></svg>',
    up:'<svg class="ico" viewBox="0 0 24 24" style="width:18px;height:18px"><path d="m6 15 6-6 6 6"/></svg>',
    share:'<svg class="ico" viewBox="0 0 24 24"><path d="M4 12v8h16v-8M12 3v13M7 8l5-5 5 5"/></svg>',
    star:'<svg viewBox="0 0 24 24"><path d="m12 2.5 2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>'
  };
  function qr(seed){
    var h=0; for(var k=0;k<seed.length;k++) h=(h*31+seed.charCodeAt(k))>>>0;
    function rnd(){h=(h*1664525+1013904223)>>>0;return h/4294967296;}
    var N=25,r='';
    function inF(x,y){return [[0,0],[N-7,0],[0,N-7]].some(function(p){return x>=p[0]-1&&x<p[0]+8&&y>=p[1]-1&&y<p[1]+8;});}
    for(var y=0;y<N;y++)for(var x=0;x<N;x++){ if(!inF(x,y)&&rnd()>.52) r+='<rect x="'+x+'" y="'+y+'" width="1.02" height="1.02"/>'; }
    function f(a,b){return '<rect x="'+a+'" y="'+b+'" width="7" height="7"/><rect x="'+(a+1)+'" y="'+(b+1)+'" width="5" height="5" fill="#fff"/><rect x="'+(a+2)+'" y="'+(b+2)+'" width="3" height="3"/>';}
    return '<svg viewBox="-1 -1 27 27" fill="#151311" shape-rendering="crispEdges" role="img" aria-label="Door QR code '+seed+'"><rect x="-1" y="-1" width="27" height="27" fill="#fff"/>'+r+f(0,0)+f(N-7,0)+f(0,N-7)+'</svg>';
  }
  function stars(n){var h='<div class="stars" role="group" aria-label="Rate 1 to 5 stars">';for(var i=1;i<=5;i++)h+='<button aria-label="'+i+' star'+(i>1?'s':'')+'"'+(i<=n?' class="on"':'')+'>'+I.star+'</button>';return h+'</div>';}
  var sb='<div class="sb"><span>18:42</span><span style="display:flex;gap:6px;align-items:center"><span style="font-size:11px;letter-spacing:1px">&#9679;&#9679;&#9679;&#9679;</span><i></i></span></div>';
  var EXT='<svg class="ico" viewBox="0 0 24 24"><path d="M7 17 17 7M8 7h9v9"/></svg>';
  var tb='<div class="tb"><a class="site" href="#" aria-label="Bachata Calendar public site">Bachata Calendar '+EXT+'</a><span class="sp"></span>'+
    '<button class="bell" aria-label="Alerts, 2 new">'+I.bell+'<span class="badge">2</span></button>'+
    '<button class="who" aria-label="Switch profile, now Dancer"><span class="av">SR</span>Dancer '+I.swap+'</button></div>';
  var bb='<div class="bbw"><nav class="bb" aria-label="Main"><a href="#" class="on" aria-current="page">Home</a><a href="#">Nights</a><a href="#">Me</a></nav></div>';

  function stub(o){
    var cls='stub'+(o.state?' '+o.state:'');
    var top=o.count?'<span class="count">'+o.count+' tickets</span><div class="for" style="margin-top:4px">This one is yours</div>'
      :'<small>Admit one</small><div class="n">'+o.i+'<span>/</span>'+o.of+'</div><div class="for">'+(o.i===1?'for you':'for a friend')+'</div>';
    var tag=o.state==='void'?'<span class="vstamp">Refunded</span>':o.state==='used'?'<span class="vstamp ink">Used &middot; checked in</span>':'';
    var foot=o.state==='void'?'<div class="vnote">Not valid at the door</div>':'';
    var send='';
    return '<div class="'+cls+'"'+(o.count?' role="button" tabindex="0" aria-label="'+o.count+' tickets. Tap to see each ticket"':'')+'>'+tag+
      '<div class="q">'+qr(o.code)+'</div><div class="t"><div>'+top+'<div class="tt">'+o.type+'</div></div><div><small>Door code</small><div class="code">'+o.code+'</div>'+foot+'</div>'+send+'</div></div>';
  }
  function hero(o){
    return '<div class="hero">'+(o.stamp?'<div class="stamp">You&rsquo;re booked</div>':o.kick?'<div class="kick">'+o.kick+'</div>':'')+
      '<div class="ename'+(o.name.length>40?' long':'')+'">'+o.name+'</div><div class="when">'+o.date+'</div><div class="where">'+o.venue+'</div></div>';
  }
  var nudge='<div class="nudge"><div class="pct">60%<small>Profile</small></div><div><p>This is your Home &mdash; your tickets stay here. Finish your profile so dancers know who you are.</p><a class="btn" href="#">Finish profile</a></div></div>';
  var rows='<div class="plans"><h3>Your other plans</h3><a class="row" href="#"><div class="v red">2</div><div class="k">Rate 2 nights<small>How were your last nights out?</small></div>'+I.arrow+'</a><a class="row" href="#"><div class="k">2 more plans<small>See them in Nights</small></div>'+I.arrow+'</a><a class="row" href="#"><div class="v">12</div><div class="k">nights attended</div>'+I.arrow+'</a></div>';
  var rowsFull='<div class="plans"><h3>Your other plans</h3><a class="row" href="#"><div class="v red">2</div><div class="k">Rate 2 nights<small>How were your last nights out?</small></div>'+I.arrow+'</a><a class="row" href="#"><div class="k">2 more plans<small>See them in Nights</small></div>'+I.arrow+'</a><a class="row" href="#"><div class="v">12</div><div class="k">nights attended</div>'+I.arrow+'</a><a class="row" href="#"><div class="k">Share my page<small>Send dancers your profile link</small></div>'+I.share+'</a></div>';

  var LOUNGE={name:'Bachata Lounge',date:'Saturday 5 December',venue:'Magdalen Hall'};
  var WALK={name:'WALK Friday Social',date:'Friday 4 December',venue:'Cocktail Club Canary Wharf'};
  var LONG={name:'Bachata Sensual Social &amp; Workshop Weekend - Day 2 Party',date:'Saturday 5 December',venue:'Bar Salsa! Temple, London'};

  var C={
    A: hero({stamp:1,name:LOUNGE.name,date:LOUNGE.date,venue:LOUNGE.venue})+'<div class="stubs">'+stub({i:1,of:1,code:'K7Q-3XP',type:'All Activities + Party'})+'</div>'+nudge+rows,
    B1: hero({stamp:1,name:WALK.name,date:WALK.date,venue:WALK.venue})+'<div class="stubs"><div class="pile">'+stub({count:3,code:'P9W-4LM',type:'WALK General entry'})+'</div></div><button class="fanbtn">Show all 3 tickets '+I.down+'</button>'+nudge,
    B2: '<div class="hero" style="padding-top:10px"><div class="stamp" style="font-size:16px">You&rsquo;re booked</div><div class="ename" style="font-size:26px;margin-top:6px">'+WALK.name+'</div><div class="when" style="font-size:16px;margin-top:4px">'+WALK.date+' &middot; <span style="font-family:\'Bricolage Grotesque\';font-style:normal;font-weight:500;font-size:13.5px;color:var(--b-mute)">'+WALK.venue+'</span></div></div>'+
        '<div class="stubs"><div class="fan">'+stub({i:1,of:3,code:'P9W-4LM',type:'WALK General entry'})+stub({i:2,of:3,code:'R2C-7TX',type:'WALK General entry',send:1})+stub({i:3,of:3,code:'B6H-3QN',type:'WALK General entry',send:1})+'</div></div>'+
        '<div class="hint">Each stub scans once at the door. Show them one by one.</div><button class="fanbtn">Fold back to one stub '+I.up+'</button>',
    C: hero({stamp:1,name:LONG.name,date:LONG.date,venue:LONG.venue}).replace('class="ename"','class="ename long"')+'<div class="stubs"><div class="pile">'+stub({count:2,code:'T8M-2VD',type:'Party ticket'})+'</div></div><button class="fanbtn">Show both tickets '+I.down+'</button>'+nudge,
    D: hero({kick:'Your order',name:LOUNGE.name,date:LOUNGE.date,venue:LOUNGE.venue})+
       '<div class="pay" role="status"><div class="spin" aria-hidden="true"></div><div><b>Confirming your payment&hellip;</b><span>Usually a few seconds, longer on a slow connection. Do not pay again &mdash; your ticket appears here by itself.</span></div></div>'+
       '<div class="stubs ghost" aria-hidden="true"><div class="stub"><div class="q"><div class="qph"></div></div><div class="t"><div><small>Admit one</small><div class="bar0" style="width:70%"></div><div class="bar0" style="width:90%"></div></div><div><small>Door code</small><div class="bar0" style="width:80%;height:18px"></div></div></div></div></div>',
    E: hero({kick:'Your order',name:LOUNGE.name,date:LOUNGE.date,venue:LOUNGE.venue})+
       '<div class="fail" role="alert"><span class="x">Payment didn&rsquo;t go through</span><p>Your bank said no. <b>Nothing was charged</b> &mdash; you will not be charged twice if you try again.</p>'+
       '<ul><li><svg class="ico" viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6"/></svg>Your ticket choice (1 &times; All Activities + Party) is kept</li><li><svg class="ico" viewBox="0 0 24 24"><path d="M4 12.5 9.5 18 20 6"/></svg>Your name and email are kept</li></ul>'+
       '<div class="acts"><a class="btn" href="#">Try again</a><a class="btn ghost" href="#">Get help</a></div></div>',
    F: hero({stamp:1,name:WALK.name,date:WALK.date,venue:WALK.venue})+'<div class="stubs fan" style="display:flex;flex-direction:column;gap:12px">'+stub({i:1,of:2,code:'D2X-8KH',type:'WALK General entry'})+stub({i:2,of:2,code:'J5R-6WA',type:'WALK General entry',state:'void'})+'</div>'+
       '<div class="hint">Ticket 2 was refunded to your card on Monday 30 November. Ticket 1 still gets you in.</div>'+nudge,
    G: hero({kick:'Last Friday',name:WALK.name,date:'Friday 27 November',venue:WALK.venue})+'<div class="stubs">'+stub({i:1,of:1,code:'G4P-7NC',type:'WALK General entry',state:'used'})+'</div>'+
       '<div class="ratebox"><div class="k">Rate it<small>How was the night?</small></div>'+stars(0)+'</div>'+
       '<div class="plans"><a class="row" href="#"><div class="v">13</div><div class="k">nights attended</div>'+I.arrow+'</a></div>',
    H: hero({stamp:1,name:LOUNGE.name,date:LOUNGE.date,venue:LOUNGE.venue})+'<div class="stubs">'+stub({i:1,of:1,code:'K7Q-3XP',type:'All Activities + Party'})+'</div>'+rowsFull
  };
  document.querySelectorAll('[data-case]').forEach(function(p){
    p.innerHTML='<div class="B">'+sb+tb+'<div class="scroll">'+C[p.getAttribute('data-case')]+'</div>'+bb+'</div>';
  });
  document.querySelectorAll('[data-qr]').forEach(function(el){ el.outerHTML=qr(el.getAttribute('data-qr')); });
  function fit(){
    document.querySelectorAll('.stage').forEach(function(s){
      var sc=s.querySelector('.scaler'), ph=sc.querySelector('.phone');
      var k=Math.min(1,s.clientWidth/408);
      sc.style.transform='scale('+k+')'; s.style.height=((ph.offsetHeight+18)*k)+'px';
    });
  }
  fit(); window.addEventListener('resize',fit);
})();
```
