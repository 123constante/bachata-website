# Raffle job 3 approved look (Timeline). Extract the HTML block to a scratch file and open it at 390x844. Design reference only, never app code.

````html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,500;12..96,700;12..96,800&family=Fraunces:ital,opsz,wght@0,9..144,800;1,9..144,500;1,9..144,700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@600;800&family=Outfit:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box}
.pg{max-width:390px;margin:0 auto;background:#fff;overflow-x:hidden}
.pg button{font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}
.pg h1,.pg h2,.pg h3,.pg p,.pg ul,.pg ol{margin:0;padding:0}
.pg ul,.pg ol{list-style:none}

/* ---------- the choosing control (not part of any screen) ---------- */
.ctl{background:#1c1d21;color:#f3f3f5;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:12px 12px 10px}
.ctl .cl{font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#a9adb6;margin:10px 0 6px}
.ctl .cl:first-child{margin-top:0}
.ctl .cr{display:flex;flex-wrap:wrap;gap:6px}
.ctl button{min-height:44px;padding:6px 12px;border-radius:10px;border:1px solid #474a52;background:#2a2c32;color:#f3f3f5;font-size:14px;font-weight:600;line-height:1.15;text-align:left}
.ctl button[aria-pressed="true"]{background:#f3f3f5;color:#1c1d21;border-color:#f3f3f5}
.ctl .sc button{flex:1 1 30%;min-width:0}
.ctl .st button{font-weight:500;font-size:13px;min-height:44px}
.ctl .cap{font-size:14px;line-height:1.35;color:#d9dbe0;margin-top:10px;padding-top:10px;border-top:1px solid #3a3d44}
.ctl .cap b{color:#fff}
.ctl .toast{margin-top:6px;font-size:13px;color:#ffc061}

.scr{position:relative;min-height:700px}
.scr.tall{height:844px;overflow:hidden}
.under{pointer-events:none}
.scrim{position:absolute;inset:0;background:rgba(20,8,0,.45);z-index:2}
.o-sheet{z-index:3}
.o.b,.o-sheet.b{word-spacing:.08em}
@keyframes up{from{transform:translateY(24px);opacity:0}to{transform:none;opacity:1}}
@keyframes fade{from{opacity:0}to{opacity:1}}
@keyframes side{from{transform:translateX(18px);opacity:0}to{transform:none;opacity:1}}
@media (prefers-reduced-motion:reduce){.pg *{animation:none!important;transition:none!important}}

/* =====================================================================
   ORGANISER (white). Colours from p3.css + R4RaffleV2.tsx on live main.
   ===================================================================== */
.o{background:#f7f3ef;color:#1d0a03;font-size:16px;line-height:1.4;padding:14px 16px 36px;min-height:700px;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.o .back{display:inline-flex;align-items:center;min-height:44px;color:#a8461a;font-weight:600;font-size:16px;background:none;border:0;padding:0;text-align:left}
.o .mut{color:#5f5248}
.o .lock-i{flex:none;width:18px;height:18px}
.o .msgs{display:flex;flex-direction:column;gap:0}
.o .msg{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:48px;width:100%;background:none;border:0;border-top:1px solid #e4dbd2;padding:0;color:#a8461a;font-size:16px;font-weight:600;text-align:left}
.o .yn{display:flex;gap:8px}
.o .yn button{flex:1;min-height:52px;border-radius:15px;border:1px solid #8a7d71;background:#fff;color:#1d0a03;font-size:17px;font-weight:600}
.o .yn button[aria-pressed="true"]{background:#1d0a03;color:#fff;border-color:#1d0a03}
.o .yn button:disabled{opacity:.5;cursor:default}
.o .okm{color:#17663f;font-size:14px;font-weight:600}
.o .erm{color:#b3261e;font-size:14px;font-weight:600}

/* ---------- LOOK A organiser: one clean list ---------- */

/* ---------- LOOK B organiser: timeline ---------- */
.o.b{font-family:Outfit,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;padding:0 0 36px;background:#fff}
.o.b .bar{display:flex;align-items:center;gap:4px;padding:8px 12px 8px 4px;border-bottom:1px solid #e4dbd2;position:sticky;top:0;background:#fff;z-index:1}
.o.b .bk{flex:none;width:44px;height:44px;background:none;border:0;font-size:22px;color:#a8461a}
.o.b .bar small{display:block;font-size:13px;color:#5f5248;line-height:1.2}
.o.b .bar h1{font-size:20px;font-weight:700;line-height:1.2}
.o.b .in{padding:16px}
.o.b .ban{display:flex;gap:10px;align-items:flex-start;background:#1d0a03;color:#fff;padding:14px 16px;font-size:15px}
.o.b .ban.err{background:#b3261e}
.o.b .ban .msgs{margin-top:8px;flex-direction:row;flex-wrap:wrap;gap:8px}
.o.b .ban .msg{border:1px solid rgba(255,255,255,.5);border-radius:999px;min-height:44px;padding:0 14px;width:auto;color:#fff;font-size:14px}
.o.b .ban .msg span{display:none}
.o.b .lbl{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#5f5248;margin-bottom:8px}
.o.b .seg2{display:grid;grid-template-columns:1fr 1fr;border:2px solid #1d0a03;border-radius:15px;overflow:hidden}
.o.b .seg2 button{min-height:56px;border:0;background:#fff;color:#1d0a03;font-size:19px;font-weight:600}
.o.b .seg2 button[aria-pressed="true"]{background:#1d0a03;color:#fff}
.o.b .seg2 button[aria-pressed="true"].on{background:#f0703a;color:#1d0a03}
.o.b .seg2.dis{border-color:#c9beb3}
.o.b .seg2.dis button{cursor:default;opacity:.5}
.o.b .hint{font-size:14px;color:#5f5248;margin-top:8px}
.o.b .who{margin-top:22px}
.o.b .rad{display:flex;gap:12px;align-items:flex-start;width:100%;min-height:56px;padding:10px 0;background:none;border:0;border-top:1px solid #e4dbd2;color:inherit;text-align:left}
.o.b .rad i{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid #8a7d71;margin-top:2px}
.o.b .rad[aria-pressed="true"] i{border:7px solid #f0703a}
.o.b .rad b{display:block;font-size:17px;font-weight:600}
.o.b .rad small{display:block;font-size:14px;color:#5f5248}
.o.b .rad:disabled{opacity:.5;cursor:default}
.o.b .mh{font-size:13px;font-weight:600;letter-spacing:.08em;text-transform:uppercase;color:#5f5248;margin:24px 0 4px}
.o.b .tlrow{display:grid;grid-template-columns:20px 62px 1fr;align-items:center;gap:8px;width:100%;min-height:52px;background:none;border:0;padding:0;color:inherit;text-align:left;position:relative;font-size:16px}
.o.b .tlrow::before{content:"";position:absolute;left:9px;top:0;bottom:0;width:2px;background:#e4dbd2}
.o.b li:first-child .tlrow::before{top:50%}
.o.b li:last-child .tlrow::before{bottom:50%}
.o.b li:only-child .tlrow::before{display:none}
.o.b .dot{width:14px;height:14px;border-radius:50%;border:2px solid #8a7d71;background:#fff;margin-left:3px;position:relative}
.o.b .k-w .dot{background:#f0703a;border-color:#f0703a}
.o.b .k-off .dot,.o.b .k-x .dot{border-color:#d8cdc2;background:#f1ebe5}
.o.b .dt{font-weight:700;font-size:17px}
.o.b .tx{min-width:0;overflow-wrap:anywhere;color:#5f5248}
.o.b .k-w .tx{color:#1d0a03;font-weight:600}
.o.b .k-x .tx{color:#b3261e}
.o.b .k-off .dt,.o.b .k-x .dt{color:#8a7d71}
.o.b .more{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin-top:8px;background:#f7f3ef;border:0;border-radius:15px;color:#1d0a03;font-size:16px;font-weight:600}
.o.b .linkrow{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:52px;margin-top:14px;border:0;border-top:1px solid #e4dbd2;border-bottom:1px solid #e4dbd2;background:none;color:#a8461a;font-size:16px;font-weight:600;padding:0}
.o.b .go,.o.b .quiet{min-height:56px;border-radius:15px;font-size:18px;font-weight:600;width:100%}
.o.b .go{background:#f0703a;color:#1d0a03;border:0}
.o.b .go.danger{background:#b3261e;color:#fff}
.o.b .quiet{background:#fff;color:#1d0a03;border:2px solid #1d0a03}
.o-sheet{position:absolute;left:0;right:0;bottom:0;background:#fff;color:#1d0a03;border-radius:28px 28px 0 0;padding:10px 16px 28px;animation:up .2s;font-size:16px;line-height:1.4}
.o-sheet .grab{width:40px;height:4px;border-radius:2px;background:#e4dbd2;margin:0 auto 6px}
.o-sheet .inner{background:none;padding:0;min-height:0}
.o-sheet.b{font-family:Outfit,system-ui,sans-serif;padding-bottom:24px}
.o-sheet.b h3{font-size:26px;font-weight:700;margin:6px 0 8px}
.o-sheet.b p{color:#5f5248;margin-bottom:10px}
.o-sheet.b .hand{border-left:4px solid #f0703a;padding:4px 0 4px 12px;color:#1d0a03}
.o-sheet.b .btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:16px}
.o.b.inner{padding:0;min-height:0;background:none}
.o.b .pasthead{padding:18px 16px 16px;border-bottom:1px solid #e4dbd2}
.o.b .pasthead .big{font-size:40px;font-weight:700;line-height:1;letter-spacing:-.02em}
.o.b .stats{display:flex;gap:20px;margin-top:12px;flex-wrap:wrap}
.o.b .stats div{font-size:14px;color:#5f5248}
.o.b .stats b{display:block;font-size:24px;font-weight:700;color:#1d0a03;line-height:1.1}
.o.b .wrow{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 0;border-bottom:1px solid #e4dbd2}
.o.b .wrow h4{margin:0;font-size:18px;font-weight:600;flex:1 1 130px;min-width:0}
.o.b .wrow .yn{flex:0 0 164px}
.o.b .wrow .yn button{min-height:48px;border-radius:999px}
.o.b .wrow .m{flex-basis:100%}
.o.b .foot{font-size:14px;color:#5f5248;margin-top:14px}
.o.b .story{font-size:20px;font-weight:600;margin:0 0 4px}

/* =====================================================================
   DANCER (cream "Gig Poster"). Colours from gigPoster.css on live main.
   ===================================================================== */
.d{background-color:#f2eadb;background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1.2px);background-size:5px 5px;color:#151311;font-size:16px;line-height:1.4;min-height:700px;padding:0 0 32px;font-family:"Bricolage Grotesque","Inter Tight",system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.d .hd{display:flex;align-items:center;justify-content:space-between;min-height:52px;padding:0 16px;border-bottom:3px solid #151311;font-weight:800;font-size:17px}
.d .hd button{min-height:44px;background:none;border:0;color:#151311;font-size:16px;font-weight:700;padding:0}
.d .in{padding:16px}
.d .ph{border:2px dashed #a79e90;border-radius:4px;color:#6b6257;font-size:14px;padding:14px;text-align:center;margin:12px 0}
.d .evt{font-size:13px;font-weight:700;color:#6b6257;letter-spacing:.06em;text-transform:uppercase}
.d .evn{font-size:26px;font-weight:800;letter-spacing:-.02em;line-height:1.1;margin:2px 0}
.d input[type=tel]{width:100%;min-height:56px;font-size:20px;font-family:inherit;font-weight:700;color:#151311;background:#fffaf0;border:2px solid #151311;border-radius:4px;padding:0 14px}
.d input::placeholder{color:#a79e90;font-weight:500}
.d .fine{font-size:14px;color:#6b6257}
.d .fine button{background:none;border:0;padding:0;font-size:14px;font-weight:700;color:#151311;min-height:44px}
.d .roles{display:flex;gap:8px;flex-wrap:wrap}
.d .roles button{flex:1 1 90px;min-height:48px;background:#fffaf0;border:2px solid #151311;border-radius:4px;font-size:16px;font-weight:700;color:#151311}
.d .roles button[aria-pressed="true"]{background:#151311;color:#fffaf0}
.d .spin{width:36px;height:36px;border-radius:50%;border:4px solid #e7dcc7;border-top-color:#e23a24;animation:sp 1s linear infinite;margin:8px 0 14px}
@keyframes sp{to{transform:rotate(360deg)}}
.d .wchips{display:flex;flex-wrap:wrap;gap:6px}
.d .wchips span{display:inline-flex;align-items:center;min-height:32px;padding:0 10px;border:2px solid #151311;border-radius:999px;font-size:14px;font-weight:700;background:#fffaf0}

/* ---------- LOOK B dancer: big type ---------- */
.d.b{padding-bottom:0}
.d.b h1,.d.b h2{font-weight:800;text-transform:uppercase;letter-spacing:-.035em;line-height:.92}
.d.b h1{font-size:52px}
.d.b h2{font-size:44px}
.d.b .blk{background:#151311;color:#fffaf0;padding:22px 16px 20px}
.d.b .blk .lead{color:#e7dcc7}
.d.b .band{background:#e23a24;color:#fff;padding:14px 16px;font-size:17px;font-weight:700;border-top:3px solid #151311;border-bottom:3px solid #151311;animation:fade .18s}
.d.b .band button{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:48px;margin-top:10px;background:#fffaf0;color:#151311;border:2px solid #151311;border-radius:0;font-size:17px;font-weight:800;padding:0 14px}
.d.b .ey{font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:#e23a24}
.d.b .blk .ey{color:#fffaf0;opacity:.8}
.d.b .lead{font-size:18px;color:#6b6257;margin:12px 0 16px}
.d.b .go{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:64px;background:#e23a24;color:#fff;border:2px solid #151311;border-radius:0;font-size:20px;font-weight:800;padding:0 16px;text-transform:uppercase;letter-spacing:-.01em;text-align:left}
.d.b .go:disabled{opacity:.5}
.d.b .blk .go{border-color:#fffaf0}
.d.b .quiet{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:56px;background:none;color:#151311;border:2px solid #151311;border-top:0;border-radius:0;font-size:17px;font-weight:800;padding:0 16px;text-align:left}
.d.b .lkr{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:48px;background:none;border:0;border-top:1px solid rgba(255,250,240,.35);padding:0;color:inherit;font-size:16px;font-weight:700;margin-top:14px}
.d.b .sub{font-size:13px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin:18px 0 8px;opacity:.8}
.d.b .blk .wchips span{background:none;border-color:#fffaf0;color:#fffaf0}
.d.b label{display:block;font-size:14px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;margin:22px 0 2px}
.d.b input[type=tel]{border:0;border-bottom:4px solid #151311;border-radius:0;background:none;font-size:30px;font-weight:800;padding:0;min-height:60px}
.d.b .warnl{color:#e23a24;font-weight:700;font-size:16px;margin-top:8px}
.d.b .tell{font-size:15px;color:#6b6257;margin:16px 0}
.d.b .cnt{display:flex;border-top:3px solid #151311;border-bottom:3px solid #151311}
.d.b .cnt div{flex:1;padding:10px 8px;font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.06em;border-left:2px solid #151311;min-width:0}
.d.b .cnt div:first-child{border-left:0}
.d.b .cnt b{display:block;font-size:30px;line-height:1;letter-spacing:-.03em}
.d.b .steps li{display:flex;gap:12px;align-items:baseline;font-size:22px;font-weight:800;text-transform:uppercase;letter-spacing:-.02em;padding:4px 0}
.d.b .steps i{font-style:normal;color:#e23a24;font-size:22px}
.d.b .nt{display:flex;justify-content:space-between;align-items:center;gap:10px;width:100%;min-height:60px;text-align:left;background:none;border:0;border-top:2px solid #151311;padding:8px 0;color:#151311;font-size:18px;font-weight:800}
.d.b .nt small{display:block;font-size:14px;font-weight:500;color:#6b6257}
.d.b .stick{margin-top:18px}
.d.b .stick div{background:#151311;color:#fffaf0;padding:8px 16px;font-size:14px;font-weight:700}

/* ---------- added for the Timeline page ---------- */
.o.b,.o-sheet.b{word-spacing:.14em}
.o.b b,.o.b h1,.o.b h2,.o.b h3,.o.b h4,.o.b button,.o.b .big,.o.b .dt,.o.b .story,.o.b .lbl,.o-sheet.b h3,.o-sheet.b button{word-spacing:.17em}
.o.b .tlrow.wd{grid-template-columns:20px 92px 1fr}
.o.b .wrow .okm{flex-basis:100%}
.o.b .nx{background:#f7f3ef;border-radius:20px;padding:16px;margin-top:24px}
.o.b .nx .big{font-size:34px;font-weight:700;line-height:1;letter-spacing:-.02em;margin-bottom:16px}
.o.b .trk{display:flex;margin:0 0 16px}
.o.b .trk li{flex:1;position:relative;padding-top:24px;font-size:14px;color:#5f5248}
.o.b .trk li::before{content:"";position:absolute;left:0;right:0;top:7px;height:2px;background:#d8cdc2}
.o.b .trk li:last-child::before{display:none}
.o.b .trk i{position:absolute;left:0;top:0;width:16px;height:16px;border-radius:50%;border:2px solid #8a7d71;background:#fff}
.o.b .trk .done{color:#1d0a03}
.o.b .trk .done i{background:#1d0a03;border-color:#1d0a03}
.o.b .trk .done::before{background:#1d0a03}
.o.b .trk .now{color:#1d0a03;font-weight:700}
.o.b .trk .now i{background:#f0703a;border-color:#f0703a}
.o.b .nx .l{font-size:15px;color:#5f5248;margin-top:4px}
.o.b .nx .quiet,.o.b .nx .go{margin-top:14px}
.o.b .nx .quiet:disabled{opacity:.5;cursor:default}
.o.b .nx .wn small{display:block;font-size:14px;color:#5f5248}
.o.b .nx .wn b{font-size:26px;font-weight:700;line-height:1.15;overflow-wrap:anywhere}
.o.b .nx .why{font-size:14px;color:#5f5248;margin-top:8px}
.o.b .savl{display:flex;align-items:center;gap:8px;font-size:15px;font-weight:600;margin-top:10px}
.o.b .savl i{width:16px;height:16px;border-radius:50%;border:3px solid #e4dbd2;border-top-color:#f0703a;animation:sp 1s linear infinite}
.o.b .k-lock .dot{background:#1d0a03;border-color:#1d0a03}
.o.b .k-lock .tx{color:#1d0a03;font-weight:600}
.o.b .bar .cls{margin-left:auto;min-height:44px;padding:0 8px;background:none;border:0;color:#a8461a;font-size:16px;font-weight:600}
.o.b .tiles{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:14px}
.o.b .tile{display:flex;justify-content:space-between;align-items:flex-end;gap:6px;min-height:64px;padding:10px 12px;border:1px solid #e4dbd2;border-radius:15px;background:#fff;color:#5f5248;font-size:14px;text-align:left;min-width:0}
.o.b .tile b{display:block;font-size:24px;font-weight:700;color:#1d0a03;line-height:1.1;overflow-wrap:anywhere}
.o.b .tile.wide{grid-column:1/-1}
.o.b .tile em{font-style:normal;color:#8a7d71;font-size:22px;line-height:1}
.o.b .vo{flex-basis:100%;font-size:14px;color:#5f5248}
.o.b .adl{display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:60px;padding:8px 0;border-top:1px solid #e4dbd2;font-size:16px}
.o.b .adl b{display:block;font-size:17px;font-weight:600}
.o.b .adl small{display:block;font-size:14px;color:#5f5248}
.o.b .adl .sm{flex:none;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #8a7d71;background:#fff;color:#1d0a03;font-size:15px;font-weight:600}
.o.b .togb{flex:none;min-height:44px;display:flex;align-items:center;background:none;border:0;padding:0}
.o.b .tog{display:block;width:60px;height:34px;border-radius:999px;background:#d8cdc2;position:relative}
.o.b .tog i{position:absolute;top:3px;left:3px;width:28px;height:28px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(29,10,3,.3)}
.o.b .togb[aria-checked="true"] .tog{background:#1d0a03}
.o.b .togb[aria-checked="true"] .tog i{left:29px}
.o.b .plain{font-size:16px;color:#5f5248}

.d.b .chip{display:inline-flex;align-items:center;gap:8px;min-height:48px;padding:0 16px;border:2px solid #fffaf0;font-size:18px;font-weight:800;text-transform:uppercase;margin-top:4px}
.d.b .note{font-size:15px;margin-top:10px;opacity:.85}
.d.b .won{font-size:18px;font-weight:800;margin-top:2px}
.d.b .reels{display:flex;gap:8px;margin:6px 0 12px}
.d.b .reels span{flex:1;height:64px;display:flex;align-items:center;justify-content:center;background:#fffaf0;color:#e23a24;font-size:36px;font-weight:800}
.d.b .blk .cnt{border-color:#fffaf0;margin:16px -16px}
.d.b .blk .cnt div{border-color:#fffaf0}
.d.b .cnt small{display:block;font-size:12px;font-weight:500;text-transform:none;letter-spacing:0;opacity:.8;margin-top:2px}
.d.b .cnt b.sm{font-size:22px;letter-spacing:-.02em;padding:4px 0}
.d.b .go small{display:block;font-size:12px;letter-spacing:.08em;opacity:.9}
.d.b .h2s{font-size:34px;margin:28px 0 12px}
.d.b .car{border:2px solid #151311;background:#fffaf0}
.d.b .car .art{height:140px;display:flex;align-items:center;justify-content:center;border-bottom:2px solid #151311;color:#6b6257;font-size:14px;background:#e7dcc7}
.d.b .car .nm{padding:12px 14px;font-size:20px;font-weight:800;line-height:1.15}
.d.b .car .nm small{display:block;font-size:14px;font-weight:500;color:#6b6257;margin-top:2px}
.d.b .car .go{border-left:0;border-right:0;border-bottom:0}
.d.b .car .go.inb{background:#151311;color:#fffaf0}
.d.b .cnav{display:flex;align-items:center;justify-content:space-between;margin-top:10px;font-weight:800}
.d.b .cnav button{width:48px;height:48px;border:2px solid #151311;border-radius:0;background:#fffaf0;font-size:24px;font-weight:800;color:#151311}
.d.b .cnav button:disabled{opacity:.35;cursor:default}
.d.b .prog{height:4px;background:#e7dcc7;margin-top:10px}
.d.b .prog i{display:block;height:100%;background:#e23a24}
.d.b .wl li{display:flex;justify-content:space-between;align-items:baseline;gap:10px;border-top:2px solid #151311;padding:10px 0;font-size:18px;font-weight:800}
.d.b .wl small{font-size:14px;font-weight:500;color:#6b6257}
.d.b .stick .inl{font-size:18px;font-weight:800;padding:16px;text-transform:uppercase}
.d.b input[type=tel]:disabled{opacity:.5}
</style>

<div class="pg">
  <div class="ctl" id="ctl"></div>
  <div id="frame"></div>
</div>

<script>
(function(){
var S={scr:1,st:'many',more:false,who:'new',phone:'',ans:{},saved:null,role:null,toast:'',idx:0,auto:false};
var EV='Made-up Bachata Fridays';
var LOCK='<svg class="lock-i" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="9" width="12" height="8" rx="2"/><path d="M7 9V6a3 3 0 0 1 6 0v3"/></svg>';
var AR='<span aria-hidden="true">&rarr;</span>';
var CH='<span aria-hidden="true">&rsaquo;</span>';
var TICK='<span aria-hidden="true">&#10003;</span> ';

var SCREENS=[[1,'1 Raffle list'],[2,'2 Turning it off'],[3,'3 Cannot turn off'],[4,'4 WhatsApp failed'],[5,'5 I can\u2019t come'],[6,'6 Did they come?'],[7,'7 Event page box'],[8,'8 Entry form'],[9,'9 Raffles page'],[10,'10 Festival box'],[11,'11 Admin switch']];
var STATES={
 1:[['many','Many events'],['nextopen','Next event: open'],['nextoff','Next event: off'],['nextlocked','Next event: locked'],['viewonly','Can look, not change'],['one','One event'],['cancelled','One cancelled, one off'],['none','No coming event'],['error','Could not load']],
 2:[['ask','It asks first'],['hand','Some set by hand'],['nothing','Nobody entered yet'],['saving','Saving'],['off','After: off']],
 3:[['winner','A winner has a place'],['admin','We locked it'],['owner','Not the owner'],['failed','Did not save'],['whoset','Winner rule set by us'],['whofail','Winner rule did not save']],
 4:[['box','Event page: raffle on'],['nobox','Event page: no raffle'],['fest','Festival page'],['form','Enter'],['wafail','Number not on WhatsApp'],['sending','Sending'],['done','You\u2019re in'],['closed','Raffle closed'],['bad','Next visit: not reached'],['badform','Try another number'],['raffles','Raffles page: not reached']],
 5:[['ask','The question'],['unsure','Could not check'],['failed','Did not save'],['saved','Saved: pick again'],['none','Too late'],['scanned','Already checked in'],['used','Already gave one back'],['cancelled','Their event is cancelled']],
 6:[['ask','One winner'],['many','Three winners'],['noshow','Winner did not come'],['running','Party still on'],['scanned','Scanned at the door'],['failed','Did not save'],['noname','Name not shown'],['viewonly','View only'],['nowinner','No raffle winner'],['cancelled','Cancelled event'],['list','The list'],['nolist','Empty list'],['error','Could not load']],
 7:[['in','Already entered'],['empty','No raffle open anywhere'],['elsewhere','Raffle at other events'],['won','Winners picked']],
 8:[['already','Already entered'],['won','Already won'],['closed','Raffle closed'],['wifi','Too many on this wifi'],['number','Too many tries'],['badphone','Not a UK number'],['nophone','No number typed'],['offline','No internet'],['failed','Did not send'],['entering','Entering'],['slow','Slow WhatsApp']],
 9:[['open','Not entered'],['in','Entered'],['nowinners','Nobody has won yet']],
 10:[['enter','Open'],['in','Entered'],['closed','Closed'],['winner','Winner picked']],
 11:[['on','On'],['ask','It asks first'],['off','After: off']]
};
var CAP={
 1:'<b>Organiser.</b> The switch, the next event\u2019s raffle, then every coming event with its winners. The first 8 show.',
 2:'<b>Organiser.</b> Tap Off. If people could lose out, it asks first.',
 3:'<b>Organiser.</b> The switch is greyed out, with a short reason.',
 4:'<b>Dancer.</b> WhatsApp could not reach their number. They are told on their next visit.',
 5:'<b>Dancer</b> who won, and cannot come.',
 6:'<b>Organiser.</b> A past event. Did the winner come?',
 7:'<b>Dancer.</b> The raffle box on an event page.',
 8:'<b>Dancer.</b> The entry screen. The number they typed is never lost.',
 9:'<b>Dancer.</b> The raffles page.',
 10:'<b>Dancer.</b> The raffle box on a festival page.',
 11:'<b>Bachata Calendar admin.</b> The same question before the raffle is turned off. The admin screen is dark today; it is drawn here in the white look.'
};
var CAPS={
 '1/nextopen':'<b>Organiser.</b> The next event\u2019s raffle is open. They can close it until we pick a winner.',
 '1/nextoff':'<b>Organiser.</b> The next event was set off by hand. They can open it.',
 '1/nextlocked':'<b>Organiser.</b> We have picked a winner for the next event, so it cannot be closed here.',
 '1/viewonly':'<b>Team member</b> who can look but not change. The button is greyed out, with the reason.',
 '1/none':'<b>Organiser.</b> The party has no coming event.',
 '2/nothing':'<b>Organiser.</b> Nobody has entered and there is no winner. Tap Off: it turns off at once, no question.',
 '2/saving':'<b>Organiser.</b> Just after the tap, while it saves. Both buttons wait.',
 '2/off':'<b>Organiser.</b> It is off. Every coming event says so.',
 '2/offhand':'<b>Organiser.</b> It is off. The two events set by hand stay on.',
 '2/hand':'<b>Organiser.</b> It asks first, and names the events that stay on.',
 '3/failed':'<b>Organiser.</b> They tapped Turn off and it did not save. The switch stays on.',
 '3/whoset':'<b>Organiser.</b> Bachata Calendar chose who can win, so the two choices are greyed out.',
 '3/whofail':'<b>Organiser.</b> They tapped Anyone and it did not save. The old choice stays.',
 '4/nobox':'<b>Dancer.</b> This event has no raffle, so nothing about it is on the page. The same when it is switched off, the event is cancelled or over, or we could not check.',
 '4/fest':'<b>Dancer.</b> A festival page. The same switch decides here.',
 '4/form':'<b>Dancer.</b> A full screen for typing, never a small sheet.',
 '4/wafail':'<b>Dancer.</b> We can tell straight away that the number is not on WhatsApp. Their number stays typed in.',
 '4/box':'<b>Dancer.</b> The event page of an event with a raffle.',
 '4/sending':'<b>Dancer.</b> Just after they tap Enter.',
 '4/done':'<b>Dancer.</b> They are in.',
 '4/closed':'<b>Dancer.</b> The raffle closed while they were typing. Their number stays typed in.',
 '5/scanned':'<b>Dancer</b> who is already inside the party.',
 '5/used':'<b>Dancer</b> who already gave one back.',
 '5/cancelled':'<b>Dancer</b> whose event was cancelled. This card is on their home.',
 '6/running':'<b>Organiser.</b> The party is still going, so Yes and No wait.',
 '6/noshow':'<b>Organiser.</b> The winner did not come. It still says who won.',
 '6/viewonly':'<b>Team member</b> who can look but not answer.',
 '6/nowinner':'<b>Organiser.</b> A past event where nobody was picked.',
 '6/cancelled':'<b>Organiser.</b> A past event that was cancelled.',
 '6/list':'<b>Organiser.</b> The past events of this party, newest first. Tap one to open it.',
 '6/nolist':'<b>Organiser.</b> A new party with nothing behind it yet.',
 '7/empty':'<b>Dancer.</b> No raffle is open anywhere right now. They can still enter.',
 '7/elsewhere':'<b>Dancer.</b> This event has no raffle, other events do. This is what the site does today; screen 4 "Event page: no raffle" shows nothing instead.',
 '7/won':'<b>Dancer.</b> This event already has its winners.',
 '8/already':'<b>Dancer.</b> That number was already in.',
 '8/won':'<b>Dancer.</b> That number has already won.',
 '8/entering':'<b>Dancer.</b> Just after the tap. The button waits.',
 '8/slow':'<b>Dancer.</b> They are in, and the WhatsApp is slow to arrive.',
 '9/in':'<b>Dancer</b> who has entered.',
 '9/nowinners':'<b>Dancer.</b> A new raffle with no winner yet.',
 '10/in':'<b>Dancer</b> who has entered the festival draw.',
 '10/closed':'<b>Dancer.</b> Entries have closed and no winner is shown yet.',
 '10/winner':'<b>Dancer.</b> The festival draw has its winner.',
 '11/off':'<b>Bachata Calendar admin.</b> It is off. The two events set by hand are listed.'
};
var DEF={1:'many',2:'ask',3:'winner',4:'box',5:'ask',6:'ask',7:'in',8:'already',9:'open',10:'enter',11:'on'};
var D=[[1,'Jan'],[8,'Jan'],[15,'Jan'],[22,'Jan'],[29,'Jan'],[5,'Feb'],[12,'Feb'],[19,'Feb'],[26,'Feb'],[5,'Mar'],[12,'Mar']];
var MON={Jan:'January',Feb:'February',Mar:'March',Dec:'December',Nov:'November'};

/* ---------- what the organiser page holds, for every state ---------- */
function mk(i,k,n){return {day:D[i][0],mon:D[i][1],k:k,n:n||[]};}
function rowsOf(st){
  if(st==='one')return [mk(0,'wait')];
  if(st==='none'||st==='error')return [];
  if(st==='cancelled')return [mk(0,'w',['Ana','Ben','Cleo']),mk(1,'w',['Dee']),mk(4,'wait'),mk(3,'off'),mk(2,'x')];
  var r=D.map(function(_,i){return i===0?mk(0,'w',['Ana','Ben','Cleo']):i===1?mk(1,'w',['Dee']):mk(i,'wait');});
  if(st==='nothing'||st==='nextopen'||st==='viewonly')r=D.map(function(_,i){return mk(i,'wait');});
  if(st==='nextoff'){r=D.map(function(_,i){return mk(i,'wait');});r[0]=mk(0,'off');r[0].hand=true;}
  if(st==='nextlocked'){r=D.map(function(_,i){return mk(i,'wait');});r[0]=mk(0,'lock');}
  if(st==='off')r=D.map(function(_,i){return mk(i,'off');});
  if(st==='offhand'){r=D.map(function(_,i){var x=mk(i,(i===2||i===4)?'wait':'off');x.hand=(i===2||i===4);return x;});r=r.filter(function(x){return x.hand;}).concat(r.filter(function(x){return !x.hand;}));}
  return r;
}
function rowLabel(r){return r.k==='w'?(r.n.length>1?'Winners':'Winner'):r.k==='wait'?'Winner':'';}
function rowText(r){return r.k==='w'?r.n.join(', '):r.k==='wait'?'not picked yet':r.k==='off'?'Raffle off':r.k==='lock'?'Raffle locked':'Cancelled';}
function rowFull(r){var l=rowLabel(r);return (l?l+': ':'')+rowText(r)+(r.hand?' (set by hand)':'');}
function orgModel(st){
  var on=!(st==='off'||st==='offhand'||st==='saving');
  var lock=st==='winner'?{t:'A winner has a place on a coming event, so you cannot switch it off.',msg:true}
          :st==='admin'?{t:'Bachata Calendar has locked this raffle. Message us to change it.',msg:true}
          :st==='owner'?{t:'Only an owner can switch this. Ask an owner.',msg:false}:null;
  var all=rowsOf(st);
  return {st:st,on:on,lock:lock,saving:st==='saving',err:st==='failed'?'Could not change the raffle. Try again.':null,
    all:all,rows:S.more?all:all.slice(0,8),hasMore:!S.more&&all.length>8,
    hint:'Default for every event. Events you set by hand stay as they are.'};
}
var ASK={t:'Turn off?',b:'People are waiting to win. If you turn it off, they miss out.',h:'Set by hand, so they stay on:',hd:['Fri 15 Jan','Fri 29 Jan'],go:'Turn off',keep:'Keep it on'};
function msgs(){return '<div class="msgs"><button class="msg" data-toast="Opens WhatsApp to message Bachata Calendar.">Message us on WhatsApp '+AR+'</button><button class="msg" data-toast="Opens an email to Bachata Calendar.">Message us by email '+AR+'</button></div>';}
function swAct(m){return m.lock?'':m.on?(m.st==='nothing'?' data-to="2/off"':m.st==='hand'?'':' data-to="2/ask"'):' data-to="1/many"';}
function offAct(m){return m.st==='hand'?'2/offhand':'2/off';}
var ROWTOAST=' data-toast="Opens that date in the organiser\u2019s events. Its raffle is opened or closed from there, as today."';
function special(m){
  if(m.st==='error')return '<div class="in"><p>We couldn\u2019t load the raffle. Nothing was changed.</p><button class="quiet" style="margin-top:14px" data-to="1/many">Try again</button></div>';
  if(m.st==='none')return '<div class="in"><p class="plain">There is no event coming up, so there is no raffle to show.</p></div>';
  return '';
}
/* the next event's own raffle: track, story, winner, the one button (live: R4RaffleV2) */
function nextBlock(m){
  var f=m.all[0];if(!f||f.k==='x')return '';
  var k=f.k,step=k==='wait'?0:(k==='w'||k==='lock')?2:-1;
  var h='<section class="nx"><p class="lbl">Next event</p><p class="big">Fri '+f.day+' '+f.mon+'</p><ol class="trk" aria-label="Raffle steps">'+
    ['Open','Closed','Winner'].map(function(w,i){var s=i<step?'done':i===step?'now':'next';return '<li class="'+s+'"'+(s==='now'?' aria-current="step"':'')+'><i></i>'+(s==='done'?TICK:'')+w+'</li>';}).join('')+'</ol>';
  if(k==='w')h+='<div class="wn"><small>'+rowLabel(f)+'</small><b>'+f.n.join(', ')+'</b></div>';
  else if(k==='wait'){
    var vo=m.st==='viewonly';
    h+='<p class="story">Raffle open</p><p class="l">Dancers enter once and are in for every event. We pick one winner for this event.</p><p class="l">Winner: not picked yet</p><p class="l">You can close it until we pick a winner.</p>'+
       '<button class="quiet"'+(vo?' disabled':' data-toast="Asks \u201cClose the raffle?\u201d first, as it does today."')+'>Close the raffle</button>'+
       (vo?'<p class="why">You can look but not change it: ask an owner.</p>':'');
  }else if(k==='off'){
    h+='<p class="story">Raffle off</p><p class="l">Dancers see no raffle on this event. Open one and it shows on the event\u2019s page straight away.</p>'+
       '<button class="go" data-toast="Asks \u201cOpen a raffle for this event?\u201d first, as it does today.">Open a raffle</button>';
  }else{
    h+='<p class="story">Raffle locked</p><p class="l">We have picked a winner, so the raffle cannot be closed or changed. This keeps it fair for everyone.</p>'+
       '<button class="quiet" data-toast="Opens WhatsApp to message Bachata Calendar.">Message us to cancel '+AR+'</button>';
  }
  return h+'</section>';
}

/* ---------- past event: what it holds ---------- */
function pastModel(st){
  var m={title:'Fri 18 Dec',sold:'58',came:'41',names:'Ana',items:[],story:'',run:'',foot:'This event is over, so its details can\u2019t be changed.',error:st==='error'};
  var it=function(n,a,o){o=o||{};return {n:n,q:'Did '+n+' come?',a:a,msg:o.msg||'',bad:o.bad,dis:o.dis,scan:o.scan,vo:o.vo};};
  if(st==='many'){m.names='Ana, Ben, Cleo';m.items=[it('Ana','yes'),it('Ben',null),it('Cleo','no')];}
  else if(st==='noshow'){m.items=[it('Ana','no',{msg:'Saved. You can change it.'})];m.story='Ana won.';}
  else if(st==='running'){m.items=[it('Ana',null,{dis:true})];m.run='You can answer when the party has finished.';m.foot='';}
  else if(st==='scanned'){m.items=[it('Ana','yes',{scan:true})];}
  else if(st==='failed'){m.items=[it('Ana',null,{msg:'That did not save. Try again.',bad:true})];}
  else if(st==='noname'){m.names='Name not shown';m.items=[{n:'?',q:'Did the winner come?',a:null}];m.story='Winner: name not shown.';}
  else if(st==='viewonly'){m.items=[it('Ana',null,{dis:true,vo:true})];}
  else if(st==='nowinner'){m.names='';m.foot='This event is over, so it can\u2019t be changed.';}
  else if(st==='cancelled'){m.names='';m.sold='';m.foot='This event was cancelled.';}
  else m.items=[it('Ana',null)];
  if(st==='ask'||st==='many')m.items.forEach(function(x){if(S.ans[x.n]){x.a=S.ans[x.n];}if(S.saved===x.n){x.msg='Saved. You can change it.';}});
  return m;
}
function yn(x){
  if(x.scan)return '<p class="okm">'+x.n+' came. Scanned at the door.</p>';
  var d=x.dis?' disabled':'';
  return '<div class="yn"><button aria-pressed="'+(x.a==='yes')+'" data-ans="'+x.n+':yes"'+d+'>Yes</button><button aria-pressed="'+(x.a==='no')+'" data-ans="'+x.n+':no"'+d+'>No</button></div>';
}
function ynMsg(x){return x.vo?'<p class="vo">View only: ask the owner.</p>':x.msg?'<p class="m '+(x.bad?'erm':'okm')+'">'+x.msg+'</p>':'';}
function pastErr(){return '<p style="margin:12px 0">We could not load this.</p><button class="quiet" data-to="6/ask">Try again</button>';}
var PAST=[[18,'Dec','Winner: Ana'],[11,'Dec','Winners: Eli, Fay'],[4,'Dec',''],[27,'Nov','Winner: Gus'],[20,'Nov',''],[13,'Nov','Winner: Hana']];

var B={};
function obar(small,h1,back,close){
  return '<header class="bar"><button class="bk" '+back+'>&larr;</button><div><small>'+small+'</small><h1>'+h1+'</h1></div>'+(close?'<button class="cls" data-to="1/many">Close</button>':'')+'</header>';
}
B.org=function(st){
  var m=orgModel(st);
  var h='<div class="o b">'+obar(EV,'Raffle','aria-label="Back to '+EV+'" data-toast="Goes back to the event."');
  var sp=special(m);
  if(sp)return h+sp+'<div class="in" style="padding-top:0">'+B.past0()+'</div></div>';
  if(m.lock)h+='<div class="ban">'+LOCK+'<div><span>'+m.lock.t+'</span>'+(m.lock.msg?msgs():'')+'</div></div>';
  if(m.err)h+='<div class="ban err" role="alert"><span>'+m.err+'</span></div>';
  var off=m.lock||m.saving;
  h+='<div class="in"><p class="lbl">Raffle</p><div class="seg2'+(off?' dis':'')+'" role="group" aria-label="Raffle">'+
     '<button class="on" aria-pressed="'+m.on+'"'+(off?' disabled':(!m.on?' data-to="1/many"':''))+'>On</button>'+
     '<button aria-pressed="'+(!m.on)+'"'+(off?' disabled':(m.on?swAct(m):''))+'>Off</button></div>';
  if(m.saving)h+='<p class="savl" role="status"><i></i>Saving\u2026</p>';
  else if(!m.lock)h+='<p class="hint">'+m.hint+'</p>';
  if(m.on){
    var set=st==='whoset',dis=(m.lock||set)?' disabled':'';
    h+='<div class="who"><p class="lbl">Who can win'+(set?' (set by Bachata Calendar)':'')+'</p>'+
     '<button class="rad" aria-pressed="'+(S.who==='new')+'" data-who="new"'+dis+'><i></i><span><b>New people only</b><small>People who have been to your events before can\u2019t win.</small></span></button>'+
     '<button class="rad" aria-pressed="'+(S.who==='any')+'" data-who="any"'+dis+'><i></i><span><b>Anyone</b><small>Anyone can win, including regulars.</small></span></button>'+
     (st==='whofail'?'<p class="erm" role="alert" style="margin-top:6px">Could not change who can win. Try again.</p>':'')+'</div>';
  }
  h+=nextBlock(m);
  var groups=[],cur=null;
  m.rows.forEach(function(r){
    var g=(r.k==='off'||r.k==='x')?'Off':MON[r.mon];
    if(!cur||cur.g!==g){cur={g:g,r:[]};groups.push(cur);}
    cur.r.push(r);
  });
  groups.forEach(function(g){
    h+='<h2 class="mh">'+g.g+'</h2><ol>';
    g.r.forEach(function(r){h+='<li><button class="tlrow k-'+r.k+(g.g==='Off'?' wd':'')+'"'+ROWTOAST+'><i class="dot"></i><span class="dt">Fri '+r.day+(g.g==='Off'?' '+r.mon:'')+'</span><span class="tx">'+rowFull(r)+'</span></button></li>';});
    h+='</ol>';
  });
  h+=(m.hasMore?'<button class="more" data-more="1">Show more <span aria-hidden="true">&darr;</span></button>':'')+B.past0()+'</div></div>';
  return h;
};
B.past0=function(){return '<button class="linkrow" data-to="6/list">Past events '+CH+'</button>';};
function askSheet(st,keep,go){
  return '<div class="scrim"></div><div class="o-sheet b" role="dialog" aria-label="'+ASK.t+'"><div class="o b inner"><div class="grab"></div><h3>'+ASK.t+'</h3><p>'+ASK.b+'</p>'+
    (st==='hand'?'<p class="hand">'+ASK.h+' '+ASK.hd.join(', ')+'.</p>':'')+
    '<div class="btns"><button class="quiet" data-to="'+keep+'">'+ASK.keep+'</button><button class="go danger" data-to="'+go+'">'+ASK.go+'</button></div></div></div>';
}
B.ask=function(st){return '<div class="under">'+B.org('many')+'</div>'+askSheet(st,'1/many',offAct(orgModel(st)));};
B.past=function(st){
  var m=pastModel(st),T=' data-toast="Opens that date in the organiser\u2019s events, as today."';
  var h='<div class="o b">'+obar('Past events',EV,'aria-label="Back to past events" data-to="6/list"',true);
  if(m.error)return h+'<div class="in">'+pastErr()+'</div></div>';
  h+='<div class="pasthead"><p class="big">'+m.title+'</p>';
  if(m.sold||m.names){
    h+='<div class="tiles">'+(m.sold?'<button class="tile"'+T+'><span><b>'+m.sold+'</b>Sold</span><em>'+CH+'</em></button><button class="tile"'+T+'><span><b>'+m.came+'</b>Came in</span><em>'+CH+'</em></button>':'')+
       (m.names?'<button class="tile wide"'+T+'><span><b>'+m.names+'</b>Raffle winner</span><em>'+CH+'</em></button>':'')+'</div>';
  }
  h+='</div><div class="in">';
  if(m.story)h+='<p class="story">'+m.story+'</p>';
  if(m.run)h+='<p class="hint" style="margin:0 0 4px">'+m.run+'</p>';
  m.items.forEach(function(x){h+='<div class="wrow"><h4>'+x.q+'</h4>'+yn(x)+ynMsg(x)+'</div>';});
  if(m.foot)h+='<p class="foot"'+(m.items.length?'':' style="margin-top:0;font-size:16px"')+'>'+m.foot+'</p>';
  return h+'</div></div>';
};
B.pastList=function(st){
  var h='<div class="o b">'+obar(EV,'Past events','aria-label="Back to the raffle" data-to="1/many"',true)+'<div class="in" style="padding-top:0">';
  if(st==='nolist')return h+'<p class="plain" style="padding-top:16px">No past events yet.</p></div></div>';
  var cur='';
  PAST.forEach(function(p,i){
    if(p[1]!==cur){h+=(cur?'</ol>':'')+'<h2 class="mh">'+MON[p[1]]+'</h2><ol>';cur=p[1];}
    h+='<li><button class="tlrow '+(p[2]?'k-w':'k-wait')+'" data-to="6/'+(i===1?'many':i===2||i===4?'nowinner':'ask')+'"><i class="dot"></i><span class="dt">Fri '+p[0]+'</span><span class="tx" style="display:flex;justify-content:space-between;gap:8px"><span>'+p[2]+'</span><span style="color:#8a7d71;font-weight:400">'+CH+'</span></span></button></li>';
  });
  return h+'</ol></div></div>';
};
B.admin=function(st){
  var on=st!=='off';
  var lines=on?[['Fri 22 Jan','off']]:[['Fri 15 Jan','on'],['Fri 29 Jan','on']];
  var h='<div class="o b">'+obar('Admin \u00b7 '+EV,'Raffle','aria-label="Back" data-toast="Goes back to the event in the admin."')+
    '<div class="in"><p class="lbl">Raffle</p><div class="seg2" role="group" aria-label="Raffle"><button class="on" aria-pressed="'+on+'"'+(on?'':' data-to="11/on"')+'>On</button><button aria-pressed="'+(!on)+'"'+(on?' data-to="11/ask"':'')+'>Off</button></div><div style="margin-top:18px">';
  lines.forEach(function(l){h+='<div class="adl"><span>'+l[0]+': raffle is '+l[1]+'</span><button class="sm" data-toast="That date follows the main switch again.'+(l[1]==='on'?' It asks first, as today.':'')+'">Use main switch</button></div>';});
  h+='<div class="adl"><span><b>Lock</b><small>Organiser cannot change it.</small></span><button class="togb" role="switch" aria-checked="false" aria-label="Lock" data-toast="Locks the raffle, so the organiser cannot change it."><span class="tog"><i></i></span></button></div></div></div></div>';
  return h;
};
B.adminAsk=function(){return '<div class="under">'+B.admin('on')+'</div>'+askSheet('ask','11/on','11/off');};

/* ---------- dancer: the words ---------- */
var BADNOTE='We could not send a WhatsApp to that number, so it is not in the draw.';
var WARN={badform:BADNOTE+' Try another number.',wafail:'We cannot reach this number on WhatsApp. Check it, or use another number.',closed:'This raffle has closed.',
  wifi:'Too many entries on this wifi. Use mobile data, or try again in an hour.',number:'Too many tries with this number. Try again in 15 minutes.',
  badphone:'That does not look like a UK phone number. Try it like 07123 456789.',nophone:'Add your mobile number to enter.',
  offline:'No internet. Check your connection and try again.',failed:'Could not submit entry. Please try again.'};
function fp(st){
  var w=WARN[st]||'',ex=st==='badphone'?'0712 345':'07123 456789',busy=st==='entering';
  var val=S.phone||(((w&&st!=='nophone')||busy)?ex:'');
  return {t:'Enter the raffle',lead:'You picked Fri 8 Jan. Your entry covers every other event too.',label:'Your mobile number',
    input:'<input type="tel" id="ph" inputmode="tel" autocomplete="tel" placeholder="07123 456789" value="'+val+'"'+(busy?' disabled':'')+(w?' aria-describedby="phw"':'')+'>',
    warn:w,tell:'Winners get a WhatsApp from Ricky at Bachata Calendar. Keep an eye out!',
    btn:busy?'Entering\u2026':st==='wafail'?'Enter':'Enter the raffle',busy:busy,fine:'Free \u00b7 one phone number covers every event',
    legal:'By entering you agree we store your number for the raffle. <button data-toast="Opens the privacy policy.">Privacy policy</button>'};
}
var DONE={t:'You\u2019re in!',b:'Your number is in the draw for every event. We\u2019ll WhatsApp you if you win.',q:'Leader, Follower or Both?'};
var ACK={already:['You\u2019re in!','We\u2019ll message you on WhatsApp if you win. Good luck!','7/in'],won:['You\u2019ve won!','Check WhatsApp for your prize link.','4/box']};
function roles(){return '<div class="roles">'+['Leader','Follower','Both'].map(function(r){return '<button aria-pressed="'+(S.role===r)+'" data-role="'+r+'">'+r+'</button>';}).join('')+'</div>'+(S.role?'<p class="fine" style="margin-top:6px">Saved: '+S.role+'</p>':'');}
var SEND={t:'Sending your WhatsApp confirmation\u2026',b:'Usually takes a few seconds.'};
function cp(st){
  return {t:'Can\u2019t make Fri 8 Jan?',b:'Your ticket for '+EV+' stops working. You pick another event, still free.',
    err:st==='unsure'?'We could not check if that saved. Try again.':st==='failed'?'That did not save. Your ticket still works. Try again.':'',
    go:'I can\u2019t come',keep:'Keep my event',
    st2:'Pick your new event',sb:'You gave back Fri 8 Jan. Your free night is safe.',sgo:'Choose another event',sby:'Choose by Fri 5 Feb',
    nt:st==='scanned'?'You are already checked in':st==='used'?'You already gave a night back':'That night has passed',nb:'There is nothing to change.',ngo:'Go to my dashboard',
    ct:'Fri 8 Jan is cancelled',cb:'Your free night is safe. Pick another one.'};
}
function hd(l,r){return '<div class="hd"><span>'+l+'</span>'+(r||'')+'</div>';}
function evpage(inner,fest){
  return hd('Bachata Calendar')+'<div class="in"><p class="evt">'+(fest?'Sat 6 to Sun 7 Mar':'Fri 8 Jan')+'</p><p class="evn">'+(fest?'Made-up Bachata Festival':EV)+'</p><div class="ph">The top of the '+(fest?'festival':'event')+' page, as it is today</div></div>'+inner+'<div class="in" style="padding-top:0"><div class="ph">The other parts of the page, as they are today</div></div>';
}
var WIN=['Ana','Ben','Cleo'];
function wchips(){return '<div class="wchips">'+WIN.map(function(n){return '<span>'+n+'</span>';}).join('')+'</div>';}
var RP={t:'Win a free night',steps:['Pick a night','Add your phone','Win a free entry'],
  nights:[EV,'Made-up Salsa Sundays','Made-up Kizomba Saturdays'],wall:['Ana M.','Ben','Cleo R.','Dee'],
  foot:'Free. Enter once and you\u2019re in every night until you win. We only use your number to message winners.'};
function rfoot(){return '<p class="fine" style="margin-top:16px">'+RP.foot+'</p><p class="fine"><button data-toast="Opens the rules.">Rules</button> &nbsp;\u00b7&nbsp; <button data-toast="Opens the contact page.">Contact</button></p>';}
function band(to){return '<div class="band" role="alert">'+BADNOTE+'<button data-to="'+to+'">Try another number '+AR+'</button></div>';}

B.box=function(st){
  var bad=st==='bad',c=(bad?band('4/badform'):'')+'<div class="blk">';
  if(st==='in'){
    c+='<p class="ey">Win a free night</p><h2 style="margin:8px 0 12px">You\u2019re in!</h2><p class="lead" style="margin:0">The more draws you\u2019re in, the more chances you get.</p>'+
       '<p class="sub">Recent winners</p>'+wchips()+'<p class="note">This could be you next.</p><button class="lkr" data-to="9/in">See who won '+AR+'</button>';
  }else{
    c+='<p class="ey">Free to enter</p><h2 style="margin:8px 0 16px">'+(st==='elsewhere'?'Win a free night elsewhere':'Win a free night')+'</h2>';
    if(!bad)c+='<p class="lead" style="margin-top:0">'+(st==='empty'?'No raffle events open right now. Enter and you will be in when one opens.':'Tap to enter. It\u2019s free.')+'</p><button class="go" data-to="4/form">Enter the raffle '+AR+'</button>';
    if(st==='won')c+='<p class="sub">Won this event</p>'+wchips();
    if(st==='box'||bad)c+='<p class="sub">Recent winners</p>'+wchips();
    if(st!=='empty')c+='<button class="lkr" data-to="'+(bad?'4/raffles':'9/open')+'">See who won '+AR+'</button>';
  }
  return '<div class="d b">'+evpage(c+'</div>',false)+'</div>';
};
B.fest=function(st){
  var win=st==='winner';
  var c='<div class="blk"><p class="ey">Free Prize Draw</p><h2 style="margin:8px 0 14px">'+(win?'We have a winner':'Win a free prize')+'</h2>'+
    '<p class="sub" style="margin-top:0">Lucky Reels</p><div class="reels" aria-hidden="true"><span>7</span><span>7</span><span>7</span></div>'+
    '<p class="won">'+(win?'Ana won':'Win \u2014 a free pass')+'</p>';
  if(!win)c+='<div class="cnt"><div><b>12</b>People contacted<small>All time</small></div><div><b class="sm">6pm</b>'+(st==='closed'?'Closed<small>Sat 6 Mar</small>':'Closes<small>in 3 days</small>')+'</div><div><b class="sm">Free</b>Entry<small>no purchase</small></div></div>';
  if(st==='enter')c+='<button class="go" data-to="4/form"><span><small>Enter Raffle</small>Pull to enter</span>'+AR+'</button><p class="note">Free to enter \u00b7 one entry per person \u00b7 just your phone</p>';
  else if(st==='in')c+='<p class="chip" role="status">'+TICK+'You\u2019re in</p>';
  else if(st==='closed')c+='<p class="chip">Entries closed</p>';
  else c+='<p class="note">Winner drawn Sun 7 Mar \u2014 thanks for playing.</p>';
  return '<div class="d b">'+evpage(c+'</div>',true)+'</div>';
};
B.nobox=function(){return '<div class="d b">'+evpage('')+'</div>';};
B.form=function(st){
  var p=fp(st),h='<div class="d b">'+hd('Free raffle','<button data-to="4/box">Cancel</button>');
  if(st==='sending')return h+'<div class="in"><div class="spin"></div><h2 style="font-size:36px">'+SEND.t+'</h2><p class="lead">'+SEND.b+'</p></div></div>';
  if(st==='done')return h+'<div class="blk"><p class="ey">Free raffle</p><h1 style="margin-top:8px">'+DONE.t+'</h1><p class="lead">'+DONE.b+'</p></div><div class="in"><label style="margin-top:0;margin-bottom:10px">'+DONE.q+'</label>'+roles()+'</div><button class="go" data-to="7/in">Done '+AR+'</button></div>';
  if(ACK[st])return h+'<div class="blk"><p class="ey">Free raffle</p><h1 style="margin-top:8px">'+ACK[st][0]+'</h1><p class="lead">'+ACK[st][1]+'</p></div><button class="go" data-to="'+ACK[st][2]+'">Got it '+AR+'</button></div>';
  if(st==='slow')return h+'<div class="blk"><p class="ey">Free raffle</p><h1 style="margin-top:8px">'+DONE.t+'</h1><p class="lead">We\u2019ve sent you a WhatsApp confirmation \u2014 it may take a minute to arrive.</p></div><div class="in"><p class="tell" style="margin:0">'+p.tell+'</p></div><button class="go" data-to="7/in">Done '+AR+'</button></div>';
  h+='<div class="in"><h1>'+p.t+'</h1><p class="lead">'+p.lead+'</p>'+
     '<label for="ph">'+p.label+'</label>'+p.input+(p.warn?'<p class="warnl" id="phw" role="alert">'+p.warn+'</p>':'')+'<p class="tell">'+p.tell+'</p></div>'+
     '<button class="go"'+(p.busy?' disabled':' data-to="4/sending"')+'>'+p.btn+' '+AR+'</button><div class="in"><p class="fine">'+p.fine+'</p><p class="fine" style="margin-top:8px">'+p.legal+'</p></div></div>';
  return h;
};
B.raffles=function(st){
  var inn=st==='in',bad=st==='raffles',none=st==='nowinners',n=RP.nights,i=Math.min(S.idx,n.length-1),to=bad?'4/badform':'4/form';
  var cnt=[[none?'8':'212','Entries'],[''+n.length,'Events open'],[none?'0':'37','Winners ever']];
  var h='<div class="d b">'+hd('Bachata Calendar')+(bad?band('4/badform').replace('class="band"','class="band" style="border-top:0"'):'')+
   '<div class="in"><h1>'+RP.t+'</h1></div><div class="cnt">'+cnt.map(function(c){return '<div><b>'+c[0]+'</b>'+c[1]+'</div>';}).join('')+'</div>'+
   '<div class="in"><ol class="steps">'+RP.steps.map(function(s,k){return '<li><i>'+(k+1)+'</i>'+s+'</li>';}).join('')+'</ol>'+
   '<h2 class="h2s">Pick a night</h2><div class="car"><div class="art">The event\u2019s poster</div><p class="nm">'+n[i]+'</p>'+
   (inn?'<button class="go inb" data-toast="A little burst of confetti. Nothing else changes."><span>'+TICK+'You\u2019re in</span></button>'
       :'<button class="go" aria-label="Enter '+n[i]+'" data-to="'+to+'">Enter '+AR+'</button>')+'</div>'+
   '<div class="cnav"><button aria-label="Previous night" data-idx="-1"'+(i===0?' disabled':'')+'>&larr;</button><span>'+(i+1)+' of '+n.length+'</span><button id="car-next" aria-label="Next night" data-idx="1"'+(i>=n.length-1?' disabled':'')+'>&rarr;</button></div>'+
   '<div class="prog" aria-hidden="true"><i style="width:'+Math.round((i+1)/n.length*100)+'%"></i></div>'+
   '<h2 class="h2s">Winners</h2>'+(none?'<p class="lead" style="margin:0">No winners yet. Enter and you could be first.</p>'
     :'<ul class="wl">'+RP.wall.map(function(w){return '<li><span>'+w+'</span><small>Won a free night</small></li>';}).join('')+'</ul>')+rfoot()+'</div>'+
   '<div class="stick">'+(inn?'<div class="inl" role="status">'+TICK+'You\u2019re in for every night</div>'
     :'<div>Free \u00b7 One phone number</div><button class="go" data-to="'+to+'">Enter the raffle '+AR+'</button>')+'</div></div>';
  return h;
};
B.cant=function(st){
  var p=cp(st),h='<div class="d b">'+hd('Bachata Calendar');
  if(st==='saved')return h+'<div class="in"><h1>'+p.st2+'</h1><p class="lead">'+p.sb+'</p></div><button class="go" data-toast="Opens the list of events to pick from.">'+p.sgo+' '+AR+'</button><div class="in"><p class="fine">'+p.sby+'</p></div></div>';
  if(st==='cancelled')return h+'<div class="in"><p class="ey">Hi Ana</p><h1 style="margin-top:8px">'+p.ct+'</h1><p class="lead">'+p.cb+'</p></div><button class="go" data-toast="Opens the list of events to pick from.">'+p.sgo+' '+AR+'</button><div class="in"><p class="fine">'+p.sby+'</p></div></div>';
  if(st==='none'||st==='scanned'||st==='used')return h+'<div class="in"><h1>'+p.nt+'</h1><p class="lead">'+p.nb+'</p></div><button class="go" data-toast="Goes to the dancer\u2019s home.">'+p.ngo+' '+AR+'</button></div>';
  return h+'<div class="in"><h1>'+p.t+'</h1><p class="lead">'+p.b+'</p></div>'+(p.err?'<div class="band" role="alert">'+p.err+'</div>':'')+
    '<button class="go" data-to="5/saved">'+p.go+' '+AR+'</button><button class="quiet" data-toast="Nothing changes. Goes back to their home.">'+p.keep+' '+AR+'</button></div>';
};

function screenHTML(){
  var s=S.scr,st=S.st,tall=false,h;
  if(s<=3){
    if(st==='ask'||st==='hand'){h=B.ask(st);tall=true;}
    else h=B.org(st);
  }else if(s===4){
    if(st==='box'||st==='bad')h=B.box(st);
    else if(st==='fest')h=B.fest('enter');
    else if(st==='nobox')h=B.nobox();
    else if(st==='raffles')h=B.raffles(st);
    else h=B.form(st);
  }else if(s===5)h=B.cant(st);
  else if(s===6)h=(st==='list'||st==='nolist')?B.pastList(st):B.past(st);
  else if(s===7)h=B.box(st);
  else if(s===8)h=B.form(st);
  else if(s===9)h=B.raffles(st);
  else if(s===10)h=B.fest(st);
  else{if(st==='ask'){h=B.adminAsk();tall=true;}else h=B.admin(st);}
  return '<div class="scr'+(tall?' tall':'')+'">'+h+'</div>';
}
function render(){
  var c='<p class="cl">Screen</p><div class="cr sc">'+SCREENS.map(function(s){return '<button id="scr-'+s[0]+'" data-scr="'+s[0]+'" aria-pressed="'+(S.scr===s[0])+'">'+s[1]+'</button>';}).join('')+'</div>';
  c+='<p class="cl">Situation</p><div class="cr st">'+STATES[S.scr].map(function(s){return '<button id="st-'+s[0]+'" data-st="'+s[0]+'" aria-pressed="'+(S.st===s[0])+'">'+s[1]+'</button>';}).join('')+'</div>';
  c+='<p class="cap">'+(CAPS[S.scr+'/'+S.st]||CAP[S.scr])+' <span style="opacity:.7">Names, dates and numbers are made up.</span></p>'+(S.toast?'<p class="toast">'+S.toast+'</p>':'');
  document.getElementById('ctl').innerHTML=c;
  document.getElementById('frame').innerHTML=screenHTML();
}
var timer=null;
function go(scr,st){
  if(scr!==S.scr)S.idx=0;
  S.scr=scr;S.st=st;S.more=false;S.toast='';S.saved=null;
  clearTimeout(timer);
  if(scr===4&&st==='sending')timer=setTimeout(function(){if(S.scr===4&&S.st==='sending'&&S.auto){go(4,'done');render();}},1400);
}
document.addEventListener('input',function(e){if(e.target&&e.target.id==='ph')S.phone=e.target.value;});
document.addEventListener('click',function(e){
  var t=e.target.closest('button');if(!t||t.disabled)return;
  var d=t.dataset;
  if(d.scr){S.auto=false;go(+d.scr,DEF[+d.scr]);S.ans={};S.phone='';S.role=null;}
  else if(d.st){S.auto=false;go(S.scr,d.st);S.ans={};}
  else if(d.to){var p=d.to.split('/');S.auto=true;go(+p[0],p[1]);}
  else if(d.more){S.more=true;}
  else if(d.idx){S.idx=Math.max(0,Math.min(RP.nights.length-1,S.idx+(+d.idx)));S.toast='';}
  else if(d.who){S.who=d.who;}
  else if(d.role){S.role=d.role;}
  else if(d.ans){var a=d.ans.split(':');S.ans[a[0]]=a[1];S.saved=a[0];}
  else if(d.toast){S.toast='In the real app: '+d.toast;}
  else return;
  render();
});
render();
})();
</script>

````
