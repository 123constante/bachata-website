# Tonight mockup (frozen 2026-12-30, version 1798609028-2275)

Source of exact CSS and copy. Made-up data only.

````html
<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Tonight: dark soft list, four title styles (example page)</title>
<style>
*{box-sizing:border-box}
html{font-size:16px;-webkit-text-size-adjust:100%}
body{margin:0;background:#000;color:#fff;font-family:Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;line-height:1.35;overflow-x:hidden}
button,input{font:inherit;color:inherit}
button{cursor:pointer}
h1,h2,h3,p,ol,ul{margin:0;padding:0}
ol,ul{list-style:none}
a{color:inherit;text-decoration:none}
svg{display:block}

/* ---------- mockup switcher (not part of the design) ---------- */
#ctl{position:sticky;top:0;z-index:90;background:#2b2f36;border-bottom:1px solid #454b55;padding:5px 6px 6px;max-width:430px;margin:0 auto}
#ctl .r{display:flex;gap:5px;flex-wrap:wrap;padding:2px 0}
#ctl .r::-webkit-scrollbar{display:none}
#ctl button{flex:1 0 auto;min-height:32px;padding:0 10px;border-radius:7px;border:1px solid #5a616d;background:#3a3f48;color:#e7e9ee;font-size:12px;font-weight:600;white-space:nowrap}
#ctl button[aria-pressed=true]{background:#e7e9ee;color:#15181d;border-color:#e7e9ee}
#ctl .looks button{flex:1 1 0}
#note{max-width:430px;margin:0 auto;background:#1b1e24;color:#aab1bd;font-size:11px;text-align:center;padding:4px 8px}

#page{max-width:430px;margin:0 auto;position:relative;overflow-x:clip;min-height:100vh}

/* ---------- real site header (phone, nav v3) ---------- */
.hdr{background:rgba(0,0,0,.92);border-bottom:1px solid rgba(255,166,0,.1);position:relative}
.hdr .top{height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 6px}
.hdr .ic{width:44px;height:44px;display:grid;place-items:center;background:none;border:0;color:#f3ead2;border-radius:8px}
.hdr .ic svg{width:23px;height:23px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.hdr nav{display:flex;height:66px;padding:0 12px 6px}
.hdr nav a{flex:1 1 0;height:58px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:5px;border-radius:8px}
.hdr nav i{font-style:normal;font-size:24px;line-height:1;height:24px;display:grid;place-items:center}
.hdr nav b{font-size:11px;font-weight:700;letter-spacing:.01em;line-height:1;color:#fff}
.hdr .ln{height:2px;background:linear-gradient(90deg,transparent,#ffa600,transparent)}

/* ---------- real site footer ---------- */
.ftr{background:#ffa600;color:#000;padding:40px 16px 24px;margin-top:40px}
.ftr .g{display:grid;grid-template-columns:repeat(2,minmax(0,max-content));justify-content:center;gap:32px 40px}
.ftr h2{font-size:14px;font-weight:600}
.ftr ul{margin-top:12px;display:grid;gap:10px;font-size:14px}
.ftr a{color:rgba(0,0,0,.85)}
.ftr small{font-size:10px;opacity:.6;margin-left:2px}
.ftr .c{margin-top:32px;border-top:1px solid rgba(0,0,0,.15);padding-top:20px;text-align:center;font-size:12px;color:rgba(0,0,0,.75)}

/* ---------- shared bits ---------- */
.fc{border-radius:50%;flex:0 0 auto}
.lnk{background:none;border:0;padding:0;min-height:44px;font-weight:700}
.toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);background:#111;color:#fff;border:1px solid #444;padding:10px 14px;border-radius:10px;font-size:13px;z-index:120;max-width:300px;text-align:center}
.ov{position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:100;display:flex;align-items:flex-end;justify-content:center}
.sheet{width:100%;max-width:430px;background:#fff;color:#14161a;border-radius:20px 20px 0 0;padding:10px 16px 22px;max-height:86vh;overflow:auto}
.sheet .grab{width:40px;height:4px;border-radius:4px;background:#d5d8de;margin:0 auto 12px}
.sheet h3{font-size:20px;font-weight:800;letter-spacing:-.01em}
.sheet p{font-size:14px;color:#565c66;margin-top:4px}
.sheet .x{float:right;width:44px;height:44px;margin:-6px -10px 0 0;background:none;border:0;font-size:22px;color:#565c66}
.sheet .pri{display:block;width:100%;min-height:48px;border:0;border-radius:12px;background:#ffa600;color:#000;font-weight:800;font-size:16px;margin-top:14px}
.sheet .sec{display:block;width:100%;min-height:44px;border:0;background:none;color:#14161a;font-weight:700;font-size:14px;margin-top:4px}
.sheet input{display:block;width:100%;height:48px;border:1.5px solid #c9cdd4;border-radius:12px;padding:0 12px;font-size:16px;margin-top:12px;background:#fff;color:#14161a}
.sheet .who{margin-top:10px}
.sheet .who button{display:flex;width:100%;align-items:center;gap:12px;min-height:60px;background:none;border:0;border-bottom:1px solid #eceef1;padding:6px 0;text-align:left}
.sheet .who b{display:block;font-size:16px;font-weight:700}
.sheet .who span span{display:block;font-size:13px;color:#565c66}
.sheet .who button>span:first-of-type,.sheet .who .me>span{flex:1 1 0;min-width:0}
.sheet .who .ch{margin-left:auto;flex:0 0 auto;width:28px;height:28px;border:1px solid #c9cdd4;border-radius:8px;display:grid;place-items:center;color:#565c66;font-size:15px}
.sheet .who .me{display:flex;align-items:center;gap:12px;min-height:60px;border-bottom:1px solid #eceef1;padding:6px 0}
.sheet .err{color:#c62816;font-weight:700;margin-top:10px}
.sheet .big{display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:6px}
.sheet .big h3{margin-top:10px}
.sheet .eg{font-size:11px;color:#8a909a;text-align:center;margin-top:12px}

.evh{display:flex;align-items:center;gap:6px;flex-wrap:wrap}
.evh h2{flex:1 1 100%}
.ev{display:grid;grid-template-columns:64px minmax(0,1fr) auto;gap:10px;align-items:start;width:100%;text-align:left;border:0;padding:10px}
.ev .th{width:64px;height:64px;border-radius:10px;overflow:hidden;position:relative}
.ev .th svg{width:100%;height:100%}
.ev h3{font-size:15px;font-weight:800;line-height:1.2;overflow-wrap:anywhere}
.ev .vn{font-size:12px;margin-top:2px}
.ev .tm{font-size:12px;margin-top:3px;font-variant-numeric:tabular-nums}
.ev .tm b{font-weight:800;margin-right:4px}
.ev .tm s{opacity:.55;margin-right:4px}
.ev .by{font-size:11px;margin-top:3px}
.ev .rt{display:flex;flex-direction:column;align-items:flex-end;gap:4px}
.bdg{font-size:11px;font-weight:800;padding:3px 7px;border-radius:999px;white-space:nowrap}
.ev.canc .th svg{filter:brightness(.55) saturate(.6)}
.ev.canc h3{text-decoration:line-through;opacity:.8}
.ev.canc .tm span{text-decoration:line-through}
.cx{display:inline-block;background:#dc2626;color:#fff;font-size:11px;font-weight:900;letter-spacing:.12em;padding:3px 7px;margin-top:4px}
.cxs{font-size:11px;margin-top:2px}
.wk h2{font-size:16px;font-weight:800}
.wk a{display:block;padding:9px 0}
.wk a b{display:block;font-size:14px;font-weight:700}
.wk a span{font-size:12px}
.noev{text-align:center}
.noev .two{display:flex;gap:8px;justify-content:center;margin-top:12px}
.tiny{font-size:12px}
.tiny .lnk{min-height:0;padding:10px 0 10px 6px;text-decoration:underline}

/* ============================================================
   Dark soft list: slate ground, raised cards, sunken tracks, one orange.
   ============================================================ */
.L3{--g:#22262d;--hi:rgba(255,255,255,.055);--lo:rgba(0,0,0,.6);--tx:#eef1f5;--mu:#9aa3b2;--or:#ff7f1f;
 --up:-6px -6px 14px var(--hi),8px 8px 18px var(--lo);
 --up-s:-3px -3px 7px var(--hi),4px 4px 9px var(--lo);
 --in:inset 3px 3px 7px rgba(0,0,0,.62),inset -2px -2px 5px rgba(255,255,255,.05);
 --gloss:linear-gradient(180deg,#ffb45c 0%,#ff7f1f 52%,#ee5f0c 100%);
 background:var(--g);color:var(--tx)}
.L3 .hdr{background:#1a1d23;border-bottom:0;box-shadow:0 10px 22px rgba(0,0,0,.45);z-index:2}
.L3 .hdr .ic{width:40px;height:40px;border-radius:50%;background:var(--g);box-shadow:var(--up-s)}
.L3 .hdr .top{padding:2px 10px 0;height:46px}
.L3 .hdr .ln{opacity:.55}
.L3 .ftr{margin:36px 12px 0;border-radius:28px 28px 0 0;box-shadow:-6px -6px 14px var(--hi),inset 0 2px 0 rgba(255,255,255,.35)}
.L3 .hero{padding:20px 16px 0}
.L3 .hero p{font-size:14px;font-weight:600;color:var(--mu)}
.L3 .hero h1{font-size:54px;font-weight:800;letter-spacing:-.035em;line-height:1;margin-top:2px}
.L3 .wrap{padding:16px 12px 0}
.L3 .list,.L3 .pt,.L3 .noev{background:var(--g);border-radius:28px;box-shadow:var(--up);padding:16px 14px;margin-bottom:20px}
.L3 .list h2,.L3 .pt h2,.L3 .evh h2{font-size:22px;font-weight:800;letter-spacing:-.015em;line-height:1.1}
.L3 .sub{font-size:13px;margin-top:3px;color:var(--mu)}
.L3 .stamp{display:inline-flex;align-items:center;gap:7px;margin-top:10px;font-size:12px;font-weight:700;color:var(--tx);border-radius:999px;padding:6px 12px;box-shadow:var(--in)}
.L3 .stamp:before{content:"";width:8px;height:8px;border-radius:50%;background:var(--or);box-shadow:0 0 8px rgba(255,127,31,.8)}
.L3 .track{height:30px;border-radius:15px;box-shadow:var(--in);background:#1c1f25;margin-top:14px;padding:4px;display:flex}
.L3 .fill{height:22px;border-radius:11px;background:var(--gloss);box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -2px 3px rgba(120,40,0,.45),3px 0 8px rgba(0,0,0,.5),0 0 12px rgba(255,127,31,.35);transition:width .8s cubic-bezier(.2,.8,.2,1);min-width:0}
.L3 .fill.z{box-shadow:none}
.L3 .cnt{font-size:16px;font-weight:800;margin-top:10px}
.L3 ol{margin-top:12px;display:grid;gap:8px}
.L3 ol li{display:flex;align-items:center;gap:10px;height:40px;border-radius:20px;padding:0 12px 0 5px;box-shadow:var(--in);background:#1e2127;font-size:14px}
.L3 ol li>b{width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:14px;font-weight:800;flex:0 0 auto;background:var(--g);box-shadow:var(--up-s);color:var(--mu)}
.L3 ol li.in>b,.L3 ol li.youin>b{background:var(--gloss);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.45),2px 2px 6px rgba(0,0,0,.5)}
.L3 ol li svg{flex:0 0 auto}
.L3 ol li em{margin-left:auto;font-style:normal;font-size:12px;font-weight:700;color:var(--mu)}
.L3 ol li.me{height:58px;border-radius:29px;background:var(--g);box-shadow:var(--up);padding:0 7px 0 7px;margin:4px 0}
.L3 ol li.me>b{box-shadow:var(--in);background:#1e2127;color:var(--or)}
.L3 ol li.me span{font-size:15px;font-weight:700;color:var(--tx);min-width:0}
.L3 ol li.youin span{font-weight:800;color:var(--tx);font-size:15px}
.L3 ol li.youin em{color:var(--or)}
.L3 .btn{margin-left:auto;flex:0 0 auto;min-height:44px;padding:0 22px;border:0;border-radius:22px;background:var(--gloss);color:#fff;font-size:15px;font-weight:800;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 -2px 3px rgba(120,40,0,.4),4px 4px 10px rgba(0,0,0,.55);transition:transform .12s,box-shadow .12s,filter .12s}
.L3 .btn:active{transform:translateY(1px) scale(.97);filter:brightness(.92);box-shadow:inset 3px 3px 7px rgba(110,35,0,.7)}
.L3 .after{display:flex;margin-top:12px}
.L3 .after .btn{margin-left:0}
.L3 .list .tiny{color:var(--mu);margin-top:4px}
.L3 .list .tiny .lnk{color:var(--tx)}
.L3 .strip{display:flex;gap:8px;margin-top:12px}
.L3 .strip .fc{border-radius:16px;flex:1 1 0;min-width:0;height:auto;aspect-ratio:1;box-shadow:var(--up-s);border:3px solid var(--g)}
.L3 .you{flex:0 0 64px;height:64px;border-radius:16px;box-shadow:var(--in);color:var(--or);display:grid;place-items:center;font-size:14px;font-weight:800}
.L3 .prow{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:12px}
.L3 .pc{font-size:14px;font-weight:700;min-width:0}
.L3 .obtn,.L3 .chip{flex:0 0 auto;min-height:44px;padding:0 18px;border:0;border-radius:22px;background:var(--g);color:var(--tx);font-size:14px;font-weight:800;box-shadow:var(--up-s);transition:box-shadow .12s,transform .12s}
.L3 .obtn{color:var(--or)}
.L3 .obtn:active,.L3 .chip:active,.L3 .hdr .ic:active,.L3 .ev:active{box-shadow:var(--in);transform:translateY(1px)}
.L3 .evh{gap:10px;padding:0 4px}
.L3 .evs{margin-top:14px;display:grid;gap:14px}
.L3 .ev{background:var(--g);color:var(--tx);border-radius:24px;box-shadow:var(--up);padding:12px;grid-template-columns:56px minmax(0,1fr) 54px;transition:box-shadow .12s,transform .12s}
.L3 .ev .t0{display:block;font-size:19px;font-weight:800;letter-spacing:-.02em;line-height:1;font-variant-numeric:tabular-nums}
.L3 .ev .lead{display:grid;gap:6px;justify-items:start;padding-top:2px}
.L3 .ev .th{width:54px;height:54px;border-radius:16px;grid-column:3;grid-row:1;box-shadow:var(--up-s)}
.L3 .ev .bd{grid-column:2;grid-row:1}
.L3 .ev .vn,.L3 .ev .by,.L3 .cxs{color:var(--mu)}
.L3 .tm.cl{color:#6cc8ff}.L3 .tm.pa{color:#ff86bd}.L3 .tm.pf{color:#f5cf4a}
.L3 .bdg{padding:3px 9px;font-size:11px}
.L3 .bdg.soon{box-shadow:var(--in);color:var(--tx)}
.L3 .bdg.live{background:var(--gloss);color:#fff}
.L3 .bdg.km{box-shadow:var(--in);color:var(--or)}
.L3 .cx{border-radius:999px;padding:3px 9px;letter-spacing:.08em}
.L3 .ev.canc .t0{text-decoration:line-through;opacity:.5}
.L3 .wk{margin-top:26px;padding:0 4px}
.L3 .wk h2{font-size:18px;font-weight:800}
.L3 .wk a{border-bottom:1px solid rgba(255,255,255,.07)}
.L3 .wk span{color:var(--mu)}
.L3 .noev h3{font-size:20px;font-weight:800}
.L3 .noev p{font-size:13px;color:var(--mu);margin-top:3px}
.L3 .noev .btn{margin-left:0}
.L3~#layer .sheet{background:#22262d;color:#eef1f5;box-shadow:0 -10px 30px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.07)}
.L3~#layer .sheet .grab{background:#3a404a}
.L3~#layer .sheet p,.L3~#layer .sheet .x,.L3~#layer .sheet .who span span{color:#9aa3b2}
.L3~#layer .sheet .pri{background:linear-gradient(180deg,#ffb45c,#ff7f1f 52%,#ee5f0c);color:#fff;border-radius:24px;box-shadow:inset 0 1px 0 rgba(255,255,255,.5),4px 4px 10px rgba(0,0,0,.55)}
.L3~#layer .sheet .pri:active{transform:translateY(1px);filter:brightness(.92)}
.L3~#layer .sheet .sec{color:#eef1f5}
.L3~#layer .sheet input{background:#1c1f25;border:0;border-radius:24px;color:#eef1f5;box-shadow:inset 3px 3px 7px rgba(0,0,0,.62),inset -2px -2px 5px rgba(255,255,255,.05);padding:0 16px}
.L3~#layer .sheet input::placeholder{color:#8891a0}
.L3~#layer .sheet .who button{border-bottom:1px solid rgba(255,255,255,.07);color:#eef1f5}
.L3~#layer .sheet .who .ch{border:0;border-radius:50%;color:#ff7f1f;box-shadow:-3px -3px 7px rgba(255,255,255,.055),4px 4px 9px rgba(0,0,0,.6)}
.L3~#layer .sheet .who .me{border-bottom-color:rgba(255,255,255,.07)}
.L3~#layer .sheet .err{color:#ff9a8a}
.ev .t0,.ev .lead .bdg{display:none}
.L3 .ev .lead .bdg.km{display:inline-block}
.L3 .ev .rt{display:none}
.ev .bd .bdg.t{display:inline-block;margin-bottom:4px}
/* ---- two columns: chat left, dance partner right ---- */
.L3 .duo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:12px;margin-bottom:20px;align-items:stretch}
.L3 .duo>section{background:var(--g);border-radius:24px;box-shadow:var(--up);padding:14px 12px 12px;margin:0;display:flex;flex-direction:column;min-width:0}
.L3 .duo h2{font-size:17px;font-weight:800;letter-spacing:-.01em;line-height:1.15}
.L3 .duo .sub{font-size:12px}
.L3 .duo .stamp{display:flex;align-items:flex-start;font-size:11px;line-height:1.25;border-radius:14px;padding:6px 9px;margin-top:8px}
.L3 .duo .stamp:before{flex:0 0 auto;margin-top:3px}
.L3 .duo .cnt{font-size:13px;line-height:1.3;margin-top:8px}
.L3 .duo .pc{font-size:13px;line-height:1.3;margin-top:8px}
.L3 .duo .tiny{font-size:11px;line-height:1.3;color:var(--mu);margin-top:8px}
.L3 .duo .tiny .lnk{display:block;width:100%;min-height:44px;padding:0;text-align:left;color:var(--tx);font-size:13px}
.L3 .duo .grow{flex:1 1 auto;min-height:8px}
.L3 .duo .pv.open .bb{opacity:1}
.L3 .duo .cb .btn{line-height:1.1}
.L3 .duo .btn,.L3 .duo .obtn{display:block;width:100%;margin:0;padding:0 6px;min-height:44px;font-size:14px}
.L3 .duo .inn{display:flex;align-items:center;min-height:44px;font-size:14px;font-weight:800;color:var(--or)}
.L3 .fgrid{display:grid;grid-template-columns:repeat(5,1fr);gap:3px;margin-top:10px}
.L3 .fgrid .fc{width:100%;height:auto;aspect-ratio:1;border:2px solid var(--g);box-shadow:var(--up-s)}
.L3 .fgrid .ph{display:block;overflow:hidden;background:#2b3038}
.L3 .fgrid .ph svg{display:block;width:100%;height:100%;opacity:.45}
.L3 .duo .you{flex:1 1 auto;min-height:44px;height:auto;margin-top:10px;border-radius:16px}
.L3 .duo .track{height:24px;border-radius:12px;margin-top:10px;padding:3px}
.L3 .duo .fill{height:18px;border-radius:9px}
.L3 .duo ol{margin-top:10px;gap:6px}
.L3 .duo ol li{height:32px;border-radius:16px;padding:0 8px 0 4px;gap:6px;font-size:13px;min-width:0}
.L3 .duo ol li>b{width:24px;height:24px;font-size:12px}
.L3 .duo ol li svg{flex:1 1 auto;min-width:0;max-width:70px}
.L3 .duo ol li.me{height:52px;border-radius:26px;padding:0 4px;margin:2px 0}
.L3 .duo ol li.me .btn{flex:1 1 auto;width:auto;min-width:0}
.L3 .duo ol li.youin span{font-size:13px}
.L3 .duo ol li.youin em{font-size:13px}
@font-face{font-family:"Tonight Script";font-style:normal;font-weight:400;font-display:block;src:url(data:font/woff2;base64,d09GMgABAAAAAAYgAAwAAAAACWwAAAXSAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAGhYGVgBUEQgKiQCHagsUAAE2AiQDJAQgBYUAByAb7wcR1aQeyDRSFs7f7ypX6xWdOzSo+RSzBS9R6YBnwE9EMJEmjcvjaTGgTpuggLdS0qagt2LETY0D7Jfw/987/gEGNo8HGlL4Z+u29qX2sLUBF2AinR5Gk8a0xLcAZgpes19smhtZDi4AiALD5waXagimc90prt3gA/C18SUKTld1vcjDMNVd5i+nz/N/AAEaSK7BEKw0cmq/ydATasJi/9T/U+F04KZ7hmzZB6dFloUGeApNGeCFnoVvEgQ3eKEmSJgB82Cx4wA8iKfBXILz0TnopDgJTgynJUCX4yBpEUIpVaY2DOBaCeCuS7FEUcHVQCG+fps20Z1CNXuWK9lrUUWM1RX4Nbdg9WG7fdWsks0azwPumMRCNytEGkiSXmi3kRS2bJMf6d+sm10akK9jU2MxJsZ4EWEVL3QqJhBJYfH+sOUyFXMFVkS3IPMk+kwG1I9Y8apU3E9dtYeOj69AX2TMaasobJmsXs9idU3oRDTklwgr1s8B5QsUWnGTeKFXIVkmC124HA2ikhzA5kWTWT/BSMz+hIr7ATX3YKHnoTgXYUeSx+2/7sxVyh//QPK8ZceZ6cmH+HUTbnJNaEDZk9U9/QSJKGZ/wv6C/QkVU/7c83CyYqEbxQLEy7DlatxJqJnZXNVOJyKRwTr3QCHerkt16YdMKNwP2LXZ/vK2zf4bUG0pHLbumsUVkvnUqVsVFHO8MLr19ReWGhBz41rTcTsKB8zpPza6T+tN9Xe3qdBqfo/B5b2Bmg+bdC3Wa8YcrNKxZ4dJk+psMToOfNxmyKyCsqtu95uw8878Fn1aLVhdkG58iFv396WNeUimg3NwhpnOwgt4GP161qfrByp36RnPze4vChkuyQza0UWNm7UzXtYRoRRLRcq84mExmSHruSBWnB/mzBsUCG+sWv2wkrK+oBocYCeX96WZmKwQkwlRcyci8pmnNMQjPvWElKRWTe992NHtnh2y/WlaY9lXu6dMA5PU1RGdi0siXKVHYvL2CizLHWtEq2O+LE1ZcGg6ryK+MsM+zDy+93hviWuQsCEvM3mvrhn8ZmZGCFVUW5Mkxu6vruuQY1VA462OxUqhTHpNus1ogkVhWQsZZ8X6NM997fvpYXYuVQ2xIdVNBrZIm+cXTdTFcfk8Q9vZHyb35dgdFtL45f1JK1LV/PkuJnTm33UHmhfq+qTa/ra+fvpJ2fw9QU7uCd1nxdaObLJ/8cYjLZy51fUx3sU+iSncspFtBw0mfFFdRwDn1yt5ztbR3cuXHuTNr6rbVHxteGlO3PKBzrD9c7U0r6UOabkGpVstaY0t6F1BU4QXLhMvPpM7PQSsV9rjdK4Ze6eEl5nlaCS0vZ3p43f8jaUiv9NFXzshxsyzsDF2prxR27Yi8HQTOa40xeh4nmEmiRnk9YQW8THxumJK30zHgXS54sWtCLm+LOFqOaOoOzZtthHoAP4f/v+YcZDBBg0LmDh44n6rf61R9FdtPe1ZHTyf8fDZackt34vP/un/naMj0zoNbCls8HsaoHX67xzs1V78T/8PpSPbQgw6CCttnbgXcxwtk1H+/zvD/f8l2hLoMoj/h+mfYUHbCw6jUgdD0MIEMLEiGreBAf3i10LFxlbD1AFoNTjrKmgwx04FHYZYrWAgFgIFE25I9mmA0HlRr6mtApSDCwkkkKMVatRDKCr7oxBc8NGcqIcKpI4qUNsnSQYCAQhAIFin6RwQfFVEG/qzR6EEWShFLqIKb/PQkaxPEiUKtEOV4EMAtVzphUZ4gwCnWFIgCDSgHQQSCVDfDMwE64VtFApBwVOtoCAm6ZP1wgQQSAAls1CUov4CjWhSAvKQgmJkwBsBCVUaJioA1ANyQXVfpgVcNJFMLZVeVo8GSMAFgWbI0OSkCKgheKVFSmFqfABO5yEBSeHIhSxFFnSLIamhQCTYYKM1HGWhnqmeBTlU4IPNVmgXCmxkIwNJSEEuipAC/yKABYxIIcGRPOs/E94IAAA=) format("woff2")}
[hidden]{display:none!important}
/* ---- title area: neon, with room under the site header ---- */
.L3 .hero{padding:0}
.L3 .hero h1{margin:0}
.L3 .hC{padding:46px 16px 26px;text-align:center}
.L3 .hC h1{font-family:"Tonight Script","Segoe Script","Brush Script MT","Snell Roundhand","Apple Chancery",cursive;font-weight:400;font-size:84px;line-height:1.05;letter-spacing:0;color:#ffc79a;transform:rotate(-5deg);
 text-shadow:0 0 4px #ffb066,0 0 11px #ff7f1f,0 0 24px rgba(255,127,31,.85),0 0 48px rgba(255,90,0,.6),0 0 90px rgba(255,90,0,.35)}
.L3 .hC p{font-size:11px;font-weight:700;color:var(--mu);margin-top:22px;letter-spacing:.2em;text-transform:uppercase}
@keyframes lvp{50%{opacity:.35}}
.L3 .wrap{padding-top:22px}
/* ---- party box (tall) beside the compact partner box ---- */
.L3 .duo{align-items:start}
.L3 .duo .eb{display:flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:var(--or);margin-bottom:6px}
.L3 .duo .eb:before{content:"";width:7px;height:7px;border-radius:50%;background:var(--or);box-shadow:0 0 8px rgba(255,127,31,.8)}
.L3 .duo .cb h2{font-size:21px;line-height:1.06;letter-spacing:-.02em;overflow-wrap:anywhere}
.L3 .duo .cb .sub{margin-top:6px;line-height:1.35}
.L3 .duo .cb .stamp{margin-top:10px}
.L3 .duo .after{margin-top:8px}
.L3 .duo .pb .btn{margin-top:10px;white-space:normal;line-height:1.15;padding:6px}
.L3 .duo .pb .you{display:grid;width:100%;height:52px;flex:0 0 auto}
.L3 .evh h2{flex:1 1 auto}
/* ---- profile step: the app's sign-up look (cream, black, red) ---- */
#page.PS{background:#f2eadb;color:#151311;font-family:"Bricolage Grotesque",Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.ps{display:flex;flex-direction:column;min-height:700px;padding:12px 18px 18px 16px}
.ps .top{display:flex;align-items:center;gap:10px;min-height:44px}
.ps .bk{display:grid;place-items:center;width:44px;height:44px;flex:none;padding:0;border:2px solid #151311;border-radius:999px;background:#fffaf0;box-shadow:3px 3px 0 #151311;color:#151311}
.ps .bk svg{width:22px;height:22px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.ps .n{font-size:13px;color:#6b645b}
.ps .out{margin-left:auto;min-height:44px;padding:0 2px;background:none;border:0;font-size:14px;font-weight:600;color:#151311;text-decoration:underline}
.ps .rem{display:flex;align-items:center;gap:10px;margin-top:14px;padding:11px 14px;border-radius:14px;background:#151311;color:#fffaf0;font-size:13px;line-height:1.3}
.ps .rem:before{content:"";flex:0 0 auto;width:10px;height:10px;border-radius:50%;background:#ff7f1f;box-shadow:0 0 8px rgba(255,127,31,.9)}
.ps .rem b{display:block;font-size:15px;font-weight:800}
.ps h1{margin:20px 0 8px;font-size:30px;line-height:33px;font-weight:800}
.ps .ln{margin:0 0 18px;font-size:16px;color:#6b645b}
.ps .o,.ps .f{display:block;width:100%;min-height:56px;margin:0 0 10px;padding:8px 16px;text-align:left;border:2px solid #151311;border-radius:14px;background:#fffaf0;color:#151311;font-family:inherit;font-size:17px;font-weight:600;box-shadow:3px 3px 0 #151311}
.ps .f{outline:none}
.ps .f:focus-visible{box-shadow:3px 3px 0 #151311,0 0 0 3px #fde3dd}
.ps .f::placeholder{color:#6b645b;opacity:1}
.ps textarea.f{min-height:112px;padding-top:14px;resize:none}
.ps .o[aria-checked=true]{background:#fde3dd;border-color:#e23a24}
.ps .o small{display:block;font-size:13px;font-weight:400;color:#6b645b}
.ps .chips{display:flex;flex-wrap:wrap;gap:10px}
.ps .chips .o{width:auto;min-height:46px;margin:0;border-radius:999px}
.ps .face{width:176px;height:176px;margin:0 auto 16px;border:2px dashed #151311;border-radius:50%;display:grid;place-items:center;text-align:center;font-size:14px;line-height:1.35;color:#6b645b;background:#fffaf0;overflow:hidden}
.ps .face.on{border-style:solid;border-color:#e23a24;background:#fde3dd}
.ps .face svg{width:100%;height:100%;border-radius:0}
.ps .foot{margin-top:auto;padding-top:14px}
.ps .go{display:block;width:100%;min-height:54px;border:2px solid #151311;border-radius:999px;background:#e23a24;color:#fff;font-size:17px;font-weight:800;box-shadow:3px 3px 0 #151311}
.ps .go:disabled{box-shadow:none;cursor:not-allowed;border-color:#b9b0a0;background:#d8d0c1;color:#6b645b}
.ps .why{min-height:18px;margin-top:6px;font-size:13px;color:#6b645b}
/* partner step: the live sign-up "Your ideal partner" sheet (PosterPartnerSheet) */
.ps .o[aria-pressed=true]{background:#fde3dd;border-color:#e23a24}
.ps:has(.pt){padding-bottom:0}
#page.PS:has(.pt){background:linear-gradient(#f2eadb 120px,#fffaf0 120px)}
.ps .pt{flex:1 1 auto;display:flex;flex-direction:column;margin:4px -18px 0 -16px;padding:10px 18px 18px;border-top:2px solid #151311;border-radius:22px 22px 0 0;background:#fffaf0;color:#151311}
.ps .pt .cl{align-self:flex-end;min-height:38px;margin:0;padding:1px 6px;border:0;background:transparent;color:#6b645b;font-size:14px;font-weight:400}
.ps .pt h2{margin:4px 0;font-size:22px;font-weight:700}
.ps .pt h3{margin:12px 0 8px;font-size:14px;font-weight:700}
.ps .pt .f{margin-bottom:0}
.ps .pt .err{margin:14px 0 4px;font-size:14px;font-weight:600;color:#b3200f}
.ps .pt .go{margin-top:8px}
.ps .pt .why{text-align:center}
.ps .q{display:block;margin:4px auto 0;min-height:38px;padding:1px 6px;background:none;border:0;color:#6b645b;font-size:14px;text-decoration:underline}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}

/* ---------- dancer app: Edit my profile (real EditScreen, poster look; values from posterEdit.css, gigPoster.css, organiser/ui) ---------- */
#page.ED{background-color:#f2eadb;background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1.2px);background-size:5px 5px;color:#151311;font-family:"Bricolage Grotesque",Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color-scheme:light}
.ed-h{display:flex;align-items:center;justify-content:space-between;gap:4px;min-height:52px;padding:0 10px 0 14px;border-bottom:3px solid #151311;background-color:#f2eadb;background-image:radial-gradient(rgba(0,0,0,.05) 1px,transparent 1.2px);background-size:5px 5px}
.ed-h .site{height:44px;min-width:44px;display:inline-flex;align-items:center;justify-content:center;gap:4px;padding:0;border:0;background:transparent;color:#151311}
.ed-h .site svg{flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ed-h .r{display:flex;align-items:center;gap:4px;flex-shrink:0}
.ed-h .ty{display:inline-flex;align-items:center;height:44px;padding:0 6px;font-weight:800;font-size:13px}
.ed-h .sw{display:grid;place-items:center;width:44px;height:44px;padding:0;border:0;background:transparent}
.ed-h .sw svg{border-radius:50%;border:2px solid #151311}
.ed-c{padding:12px 12px 106px}
.ed{display:grid;gap:12px;min-width:0}
.ed>*{min-width:0}
.ed .head{display:flex;align-items:center;gap:4px}
.ed .head .bk{display:inline-flex;flex:0 0 44px;min-height:44px;align-items:center;justify-content:center;padding:0;border:0;background:transparent;color:#151311}
.ed .head .bk svg{width:24px;height:24px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ed h1{font-size:28px;font-weight:800;line-height:1.15;letter-spacing:-.03em;color:#151311}
.ed .card{display:grid;gap:14px;padding:16px;border:3px solid #151311;border-radius:4px;background:#fffaf0;box-shadow:5px 5px 0 #151311;color:#151311}
.ed .card>*{min-width:0}
.ed .pho{display:flex;align-items:center;gap:12px}
.ed .pho>svg{flex:none;border-radius:50%;border:2px solid #151311}
.ed .pho p{font-size:15px;font-weight:700;overflow-wrap:anywhere}
.ed .ta{display:inline-flex;min-height:44px;align-items:center;padding:0;border:0;background:transparent;font-size:14px;font-weight:800;color:#b3261e}
.ed .fld{display:grid;gap:4px}
.ed .fld>label,.ed .fld>.lb{display:block;font-size:13px;font-weight:700;color:#151311}
.ed .in,.ed .pick{display:block;width:100%;min-height:48px;padding:0 12px;border:2px solid #151311;border-radius:4px;background:#f2eadb;color:#151311;font-family:inherit;font-size:16px;outline:none}
.ed .in::placeholder{color:#6b6257;opacity:1}
.ed .pick{display:flex;align-items:center;justify-content:space-between;gap:8px;text-align:left;font-weight:400}
.ed .pick svg{flex:none;width:16px;height:16px;fill:none;stroke:#151311;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;opacity:.5}
.ed .pick.go{padding-top:8px;padding-bottom:8px}
.ed .pick.go svg{width:20px;height:20px;opacity:1}
.ed .pick .v{min-width:0;overflow-wrap:anywhere}
.ed .pick .v.no{color:#6b6257}
.ed .in:focus-visible,.ed .card button:focus-visible{outline:3px solid #e23a24;outline-offset:2px}
.ed .nt{font-size:14px;color:#6b6257}
.ed .city{font-size:14px;color:#151311}
.ed .city button{display:inline-flex;min-height:44px;align-items:center;padding:0;border:0;background:transparent;color:#151311;font-size:14px;text-decoration:underline}
.ed .chips{display:flex;flex-wrap:wrap;gap:8px}
.ed .chip{display:inline-flex;min-height:44px;align-items:center;gap:6px;padding:0 12px;border:2px solid #151311;border-radius:4px;background:#f2eadb;color:#151311;font-size:14px;font-weight:600}
.ed .chip svg{display:none;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
.ed .chip[aria-pressed=true]{background:#151311;color:#fffaf0;font-weight:800}
.ed .chip[aria-pressed=true] svg{display:block}
.ed .hs{padding:10px;border:2px solid #151311;border-radius:4px;background:#f2eadb}
.ed .hs .rw{display:flex;min-height:44px;align-items:center;justify-content:space-between;gap:10px}
.ed .hs .rw span{font-size:12px;font-weight:700}
.ed .hs [role=switch]{position:relative;flex:none;width:72px;height:44px;padding:0;border:2px solid #151311;border-radius:999px;background:#f2eadb}
.ed .hs [role=switch] i{position:absolute;left:1px;top:1px;width:38px;height:38px;border-radius:50%;background:#151311;transition:transform .15s}
.ed .hs [role=switch][aria-checked=true]{background:#151311}
.ed .hs [role=switch][aria-checked=true] i{background:#fffaf0;transform:translateX(30px)}
.ed .hs p{font-size:10px;color:#6b6257}
.ed .lg{display:flex;flex-wrap:wrap;gap:8px}
.ed .lg span{display:inline-flex;align-items:center}
.ed .lg .chip{font-weight:600}
.ed .lg .rm{display:flex;width:44px;height:44px;margin-right:-8px;align-items:center;justify-content:center;padding:0;border:0;background:transparent;color:#151311}
.ed .lg .rm b{display:flex;width:28px;height:28px;align-items:center;justify-content:center;border:2px solid #151311;border-radius:4px;background:#f2eadb;font-size:14px;font-weight:400;line-height:1}
.ed .bar{padding:0}
.ed .bar.on{position:sticky;bottom:90px;z-index:5;max-height:72px;padding:8px 0;background:#f2eadb}
.ed .save{display:flex;width:100%;height:52px;min-height:48px;align-items:center;justify-content:center;padding:0 20px;border:2px solid #151311;border-radius:24px;background:#151311;color:#fffaf0;font-size:16px;font-weight:800}
.ed .save:disabled{background:#6b6257;border-color:#6b6257;cursor:not-allowed}
.ed .sv{display:grid;gap:6px}
.ed .sv .rs{font-size:14px;font-weight:600;color:#6b6257}
.ed .sv .ok{font-size:14px;font-weight:700;color:#1d6b3a}
.ed .sv .gh{display:flex;width:100%;min-height:52px;align-items:center;justify-content:center;padding:0 20px;border:2px solid #151311;border-radius:24px;background:transparent;color:#151311;font-size:16px;font-weight:800}
.ed-bbw{position:fixed;left:0;right:0;bottom:0;z-index:40;max-width:430px;margin:0 auto;filter:drop-shadow(0 -2px 0 #151311) drop-shadow(0 -6px 10px rgba(0,0,0,.12))}
.ed-bb{display:flex;justify-content:space-around;align-items:center;padding:14px 10px 24px;background:#fffaf0;clip-path:polygon(0 9px,3% 4px,7% 10px,11% 3px,16% 8px,21% 2px,26% 9px,31% 5px,36% 10px,41% 2px,46% 7px,51% 3px,56% 10px,61% 4px,66% 8px,71% 1px,76% 9px,81% 4px,86% 10px,90% 3px,95% 8px,100% 4px,100% 100%,0 100%)}
.ed-bb button{display:grid;place-items:center;height:52px;min-width:0;flex:1 1 0;padding:0 4px;border:0;border-radius:0;background:transparent;color:#6b6257;font-family:inherit;font-size:22px;font-weight:800;letter-spacing:-.035em;overflow:hidden;white-space:nowrap}
.ed-bb button[aria-current=page]{height:46px;color:#e23a24;border:3px solid #e23a24;border-radius:6px;background:rgba(226,58,36,.06);transform:rotate(-3deg)}
#page.ED~.toast{bottom:100px}
.ps .perr{margin:4px 0;font-size:14px;font-weight:600;color:#b3200f}
</style>
</head>
<body>

<div id="ctl" aria-label="Mockup switcher (not part of the page)">
  <div class="r">
    <button data-f="st-some" aria-pressed="true">Some joined</button>
    <button data-f="st-none">First to join</button>
    <button data-f="st-open">Chat open</button>
    <button data-f="st-you">You joined</button>
    <button data-f="st-nolook">Quiet for partners</button>
    <button data-f="st-quietpro">Quiet, has profile</button>
    <button data-f="st-quietout">Quiet, signed out</button>
    <button data-f="st-one">One looking</button>
    <button data-f="st-out">Signed out</button>
    <button data-f="st-notlook">Not looking</button>
    <button data-f="st-look">Looking</button>
    <button data-f="st-fail">Save fails</button>
    <button data-f="st-noev">Quiet night</button>
    <button data-f="st-prof">Profile step</button>
    <button data-f="st-edit">Edit profile</button>
    <button data-f="st-editno">Edit, not looking</button>
    <button data-f="st-editfail">Edit, save fails</button>
    <button data-f="st-editnew">Edit, never asked</button>
    <button data-f="st-editbare">Edit, looking, no answers</button>
    <button data-f="st-editdirty">Edit, name typed</button>
  </div>
</div>
<div id="note">Example page. People and events are made up.</div>

<div id="page"></div>
<div id="layer"></div>

<script>
(function(){
var S={pn:0,st:'some',n:4,you:false,looking:5,signed:true,profile:false,events:true,sheet:null,who:0,pstep:0,sy:0,pf:null,plook:false,want:'chat',fail:false,err:false,saving:false,saves:0,tok:0,pa:null,pd:null,psheet:false,newsign:false,ep:null,estage:'q',edirty:false,pq:null,ef:null,hist:false};S.pf=newPf();S.pa=blankPa();S.ef=newEf();
var PRE={some:{n:4},none:{n:0,profile:true},open:{n:7,profile:true},you:{n:5,you:true,profile:true},nolook:{n:4,looking:0},quietpro:{n:4,looking:0,profile:true},quietout:{n:4,looking:0,signed:false},one:{n:4,looking:1,profile:true},fail:{n:4,profile:true,fail:true},out:{n:4,signed:false},notlook:{n:4,profile:true},look:{n:4,profile:true,plook:true,pa:{kinds:['Classes'],role:'Leader',years:'2-5',note:''}},noev:{n:4,events:false},prof:{n:4},edit:{n:4,profile:true,plook:true,pa:{kinds:['Classes'],role:'Leader',years:'2-5',note:''},sheet:'edit'},editno:{n:4,profile:true,pq:'no',sheet:'edit'},editnew:{n:4,profile:true,sheet:'edit'},editbare:{n:4,profile:true,plook:true,sheet:'edit'},editdirty:{n:4,profile:true,plook:true,pa:{kinds:['Classes'],role:'Leader',years:'2-5',note:''},sheet:'edit',edirty:true,ef:{dn:'Samuel Okafor',fn:'Samuel',sn:'Okafor',lq:'',role:'Follower',hide:false}},editfail:{n:4,profile:true,plook:true,fail:true,pa:{kinds:['Classes'],role:'Leader',years:'2-5',note:''},sheet:'edit'}};
/* w = the role they want, k = the kinds they want; Aisha is an older row with no answers */
var D=[{n:'Maya',r:'Follower',s:'Sensual',w:'Leader',k:['Classes']},{n:'Daniel',r:'Leader',s:'Dominican',w:'Follower',k:['Social dancing','Classes']},{n:'Priya',r:'Follower',s:'Moderna',w:'Either',k:['Performance','Competition']},{n:'Tom\u00e1s',r:'Leader',s:'Sensual',w:'Follower',k:['Social dancing','Classes','Performance']},{n:'Aisha',r:'Follower',s:'Traditional'}];
var E=[
 {name:'Bachata Basics',venue:'Studio Twelve, Brixton',t0:'18:30',rows:[['cl','Class','18:30 &ndash; 19:30']],by:'Paso Uno',badge:['live','On now']},
 {name:'Sensual Thursdays',venue:'The Loft, Camden',t0:'19:30',rows:[['cl','Class','19:30 &ndash; 20:30'],['pa','Party','20:30 &ndash; 00:00']],by:'Luna Events',badge:['soon','Starts in 40min']},
 {name:'Rooftop Social',venue:'Sky Garden Bar, Peckham',t0:'20:00',rows:[['pa','Party','20:00 &ndash; 01:00']],by:'Peckham Bachata',canc:true},
 {name:'New Year Bachata Ball',venue:'Sala Azul, Shoreditch',t0:'21:00',rows:[['pa','Party','21:00 &ndash; 03:00','20:00 &ndash; 02:00']],by:'Noche Azul',badge:['soon','Starts in 2hr 10min']}
];
var W=[['Friday Bachata Fever','The Loft, Camden \u00b7 Friday 1 Jan, 20:00'],['Saturday Sensual Social','Sala Azul, Shoreditch \u00b7 Saturday 2 Jan, 21:00'],['Sunday Practice Class','Studio Twelve, Brixton \u00b7 Sunday 3 Jan, 16:00']];

function face(i,sz){
  var bg=['#f59e0b','#38bdf8','#f472b6','#34d399','#a78bfa'][i%5],sk=['#e8b48a','#c98d62','#8d5a3b','#f1c9a5','#6f4428'][i%5],hr=['#2b1b12','#111111','#3a2416','#6b4423','#0d0d0d'][i%5],sh=['#7c2d12','#0c4a6e','#831843','#064e3b','#4c1d95'][i%5];
  var long=(i%2===0)?'<rect x="10.5" y="15" width="19" height="16" rx="6" fill="'+hr+'"/>':'';
  return '<svg class="fc" width="'+sz+'" height="'+sz+'" viewBox="0 0 40 40" aria-hidden="true"><rect width="40" height="40" fill="'+bg+'"/>'+long+'<ellipse cx="20" cy="41" rx="15" ry="12" fill="'+sh+'"/><rect x="17" y="22" width="6" height="8" fill="'+sk+'"/><circle cx="20" cy="17" r="8" fill="'+sk+'"/><path d="M11.4 17.5a8.6 8.6 0 0 1 17.2 0c-2.2-3.6-5-5-8.6-5s-6.4 1.400-8.600 5z" fill="'+hr+'"/></svg>';
}
function anon(){return '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="16" r="7" fill="#8fa0c4"/><ellipse cx="20" cy="38" rx="13" ry="11" fill="#8fa0c4"/></svg>';}
function thumb(i){
  var g=[['#7c2d12','#f59e0b'],['#4c1d95','#f472b6'],['#0c4a6e','#fbbf24'],['#134e4a','#38bdf8']][i%4];
  return '<svg viewBox="0 0 64 64" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="g'+i+'" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="'+g[0]+'"/><stop offset="1" stop-color="'+g[1]+'"/></linearGradient></defs><rect width="64" height="64" fill="url(#g'+i+')"/><circle cx="'+(18+i*9)+'" cy="20" r="9" fill="rgba(255,255,255,.28)"/><path d="M0 50 Q16 '+(34+i*3)+' 32 46 T64 42 V64 H0z" fill="rgba(0,0,0,.35)"/><rect x="8" y="52" width="30" height="3" fill="rgba(255,255,255,.7)"/><rect x="8" y="57" width="18" height="2" fill="rgba(255,255,255,.5)"/></svg>';
}
function sig(i){
  var p=['M2 14c6-12 9-12 10-2s5-12 9-6 3 8 8 2 6-6 10-2 6 2 12-1','M2 10c4 6 8-10 12-2s3 8 7 0 6-6 9 2 8 2 12-4 6 2 10 2','M3 16c2-14 6-14 8-4s6-10 10-4 4 6 8 0 8-4 12 2 5 0 9-2','M2 12c5-8 8 8 12 0s6-8 9 0 5 6 9-2 7-2 10 2 6 0 10-3'][i%4];
  return '<svg width="96" height="22" viewBox="0 0 64 22" aria-hidden="true"><path d="'+p+'" fill="none" stroke="#c5ccd6" stroke-width="1.6" stroke-linecap="round"/></svg>';
}

/* ---- header / footer ---- */
function hdr(){
  return '<header class="hdr"><div class="top"><button class="ic" data-f="search" aria-label="Search events, venues, people"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.500-3.500"/></svg></button>'+
  '<a data-f="home" aria-label="Bachata Calendar home"><svg width="170" height="20" viewBox="0 0 170 20" role="img" aria-label="Bachata Calendar"><rect x="0.5" y="2.500" width="21" height="17" rx="3" fill="#f3e4c0"/><rect x="2.500" y="7" width="17" height="10.500" rx="1" fill="#0b0b0b" opacity=".12"/><g fill="#fbf3dd"><rect x="3" y="8" width="3" height="2.200"/><rect x="7" y="8" width="3" height="2.200"/><rect x="3" y="11.200" width="3" height="2.200"/><rect x="7" y="11.200" width="3" height="2.200"/><rect x="3" y="14.400" width="3" height="2.200"/><rect x="7" y="14.400" width="3" height="2.200"/></g><g fill="#ff9330"><rect x="11.500" y="8" width="3" height="2.200"/><rect x="15.500" y="8" width="3" height="2.200"/><rect x="11.500" y="11.200" width="3" height="2.200"/><rect x="15.500" y="11.200" width="3" height="2.200"/><rect x="11.500" y="14.400" width="3" height="2.200"/><rect x="15.500" y="14.400" width="3" height="2.200"/></g><rect x="5" y="0" width="2" height="5" rx="1" fill="#f3e4c0"/><rect x="15" y="0" width="2" height="5" rx="1" fill="#f3e4c0"/><text x="27" y="16" font-family="Inter,system-ui,sans-serif" font-weight="800" font-size="16.500" fill="#f3e4c0">Bachata Calendar</text></svg></a>'+
  '<button class="ic" data-f="menu" aria-label="Open menu"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16"/></svg></button></div>'+
  '<nav aria-label="Main"><a data-f="nav"><i>\ud83c\udf81</i><b>Raffles</b></a><a data-f="nav"><i>\ud83d\udc83</i><b>Dancers</b></a><a data-f="nav"><i><svg width="24" height="24" viewBox="0 0 24 24" fill="#25D366"><path d="M12 1.500A10.500 10.500 0 0 0 2.900 17.200L1.500 22.500l5.400-1.400A10.500 10.500 0 1 0 12 1.500zm0 2a8.500 8.500 0 1 1-4.300 15.800l-.400-.200-3 .800.800-2.900-.250-.400A8.500 8.500 0 0 1 12 3.500zm-3.300 4c-.200 0-.500.100-.750.350-.250.300-1 .950-1 2.300s1 2.700 1.150 2.900c.150.200 2 3 4.800 4.200 2.350 1 2.800.800 3.300.750.500-.050 1.650-.650 1.900-1.300.250-.650.250-1.200.150-1.300-.050-.150-.250-.200-.550-.350l-1.900-.900c-.250-.100-.450-.150-.650.150-.200.300-.700.900-.900 1.100-.150.200-.300.200-.600.050a7.200 7.200 0 0 1-3.800-3.300c-.150-.300 0-.450.100-.550l.450-.500c.100-.150.150-.300.250-.450.100-.200.050-.350 0-.500l-.850-2.050c-.200-.550-.450-.500-.600-.500z"/></svg></i><b>Community</b></a><a data-f="nav"><i>\ud83d\ude0e</i><b>Profile</b></a></nav><div class="ln"></div></header>';
}
function ftr(){
  function col(h,a){return '<div><h2>'+h+'</h2><ul>'+a.map(function(x){return '<li><a data-f="foot">'+x+'</a></li>';}).join('')+'</ul></div>';}
  return '<footer class="ftr"><nav class="g" aria-label="Footer">'+
   col('Find events',['Parties','Bachata classes in London','Festivals','Tonight','Venues','Beginners'])+
   col('By day',['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'])+
   col('Organisers',['For organisers','Add your events','Organisers'])+
   col('Connect',['WhatsApp<small>\u2197</small>','Instagram<small>\u2197</small>','Privacy','Terms'])+
   '</nav><div class="c">\u00a9 2026 Bachata Calendar</div></footer>';
}

function open(){return S.n>=7;}
function cnt(){
  if(open())return 'The chat is open';
  if(S.n===0)return '7 people open the chat';
  return (7-S.n)+' more and the chat opens';
}
function tiny2(){
  var t='Closes tomorrow 12:00. No phone number shared.';
  if(S.you&&open())return t+' Mute or report anytime.';
  if(S.you)return t+' We&rsquo;ll email you when it opens.<button class="lnk" data-f="leave">Leave</button>';
  return t;
}
function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');}

/* ---- partner seekers: the list and the number both come from the same data ---- */
var ME=6;
function seekers(){var a=D.slice(0,S.looking).map(function(d,i){return {d:d,i:i};});if(S.signed&&S.profile&&S.plook)a.unshift({me:true});return a;}
function pcount(){var n=seekers().length;return n+(n===1?' dancer':' dancers')+' in London looking for a partner';}

/* ---- what a seeker wants, from the partner step's answers; '' = no answers (older row) ---- */
var KINDS=[['Social dancing','social dancing'],['Classes','classes'],['Performance','performances'],['Competition','competitions']];
var PROLES=['Leader','Follower','Either'],PYEARS=['0-2','2-5','5+','Any'];
function blankPa(){return {kinds:[],role:null,years:null,note:''};}
function cpPa(a){return {kinds:a.kinds.slice(),role:a.role,years:a.years,note:a.note};}
function paOk(a){return a.kinds.length>0&&a.role!==null&&a.years!==null;}
function wants(role,kinds,you){
  if(!role||!kinds||!kinds.length)return '';
  var k=KINDS.filter(function(x){return kinds.indexOf(x[0])>=0;}).map(function(x){return x[1];});
  var f=k.length===KINDS.length?'any kind of dancing':k.length===1?k[0]:k.slice(0,-1).join(', ')+' and '+k[k.length-1];
  return (you?'Looking for a ':'Wants a ')+(role==='Either'?'partner':role.toLowerCase())+' for '+f;
}

/* ---- party box (7 signature lines) beside the compact partner box ---- */
function duo(){
  var n=Math.min(S.n,7),sk=seekers(),q=sk.length===0,can=S.signed&&S.profile&&S.plook,i,li='',others=S.you?n-1:n,k,after='';
  for(i=0;i<others;i++)li+='<li class="in"><b>'+(i+1)+'</b>'+sig(i)+'</li>';
  k=others+1;
  if(S.you){li+='<li class="youin"><b>'+k+'</b><span>You</span><em>&#10003;</em></li>';k++;}
  else if(k<=7){li+='<li class="me"><b>'+k+'</b><button class="btn" data-f="join">Join the chat</button></li>';k++;}
  else after='<div class="after"><button class="btn" data-f="join">Join the chat</button></div>';
  for(;k<=7;k++)li+='<li><b>'+k+'</b></li>';
  if(S.you&&open())after='<div class="after"><button class="btn" data-f="openchat">Open the chat</button></div>';
  var L='<p class="eb">Tonight&rsquo;s meet-up</p><h2>Drinks before? After-party?</h2><p class="sub">Chat tonight with who&rsquo;s going out.</p>'+
    '<p class="cnt">'+(S.you&&!open()?'You&rsquo;re in. ':'')+cnt()+'</p><ol>'+li+'</ol>'+after+
    '<p class="tiny">'+tiny2()+'</p>';
  var R='<h2>Find a Dance Partner</h2>'+
    (q?'<span class="you" style="margin-top:10px">You?</span><p class="pc">Be the first face dancers in London see here. Other dancers will see you.</p><button class="btn" data-f="saylooking">Say you are looking</button>'
      :'<div class="fgrid">'+sk.slice(0,5).map(function(x){return can?face(x.me?ME:x.i,40):'<span class="fc ph">'+anon()+'</span>';}).join('')+'</div><p class="pc">'+pcount()+'</p><button class="btn" data-f="seewho">See who</button>');
  return '<div class="duo"><section class="cb" data-f="chatbox">'+L+'</section><section class="pb" data-f="partnerbox">'+R+'</section></div>';
}

/* ---- events ---- */
function evRow(e,i){
  var rows=e.rows.map(function(r){return '<p class="tm '+r[0]+'"><b>'+r[1]+'</b>'+(r[3]?'<s>'+r[3]+'</s>':'')+'<span>'+r[2]+'</span></p>';}).join('');
  var bdg=(!e.canc&&e.badge)?'<span class="bdg t '+e.badge[0]+'">'+e.badge[1]+'</span>':'';
  return '<button class="ev'+(e.canc?' canc':'')+'" data-f="event" aria-label="Open '+e.name+'">'+
   '<div class="lead"><span class="t0">'+e.t0+'</span></div>'+
   '<div class="th">'+thumb(i)+'</div><div class="bd">'+bdg+'<h3>'+e.name+'</h3>'+(e.canc?'<span class="cx">CANCELLED</span><p class="cxs">Event cancelled by organiser</p>':'')+'<p class="vn">'+e.venue+'</p>'+rows+'<p class="by">Hosted by '+e.by+'</p></div></button>';
}
function events(){
  var wk='<section class="wk"><h2>Bachata in London this week</h2>'+W.map(function(w){return '<a data-f="event"><b>'+w[0]+'</b><span>'+w[1]+'</span></a>';}).join('')+'</section>';
  if(!S.events)return wk;
  return '<section data-f="events"><div class="evh"><h2>Tonight&rsquo;s line-up</h2></div><div class="evs">'+E.map(evRow).join('')+'</div></section>'+wk;
}

/* ---- title area: neon ---- */
function hero(){return '<div class="hero hC"><h1>Tonight</h1><p>Thursday 31 December &middot; London</p></div>';}

/* ---- profile step: the app's own sign-up questions (9), one per screen ---- */
var PQ=[
 {k:'roles',t:'Who&rsquo;s hitting the floor?',l:'Pick all that fit. Change anytime.',why:'Pick at least one to continue.'},
 {k:'name',t:'What do we call you?',l:'Your first name is enough.',why:'Type your first name to continue.'},
 {k:'city',t:'Where do you dance?',l:'Every city is open. Type to search.',why:'Pick your city from the list to continue.'},
 {k:'lead',t:'Lead, follow, or both?',l:'Helps partners find you.',why:'Pick Leader, Follower or Both to continue.'},
 {k:'styles',t:'Which styles do you dance?',l:'Pick at least one.',why:'Pick at least one style to continue.'},
 {k:'band',t:'How long have you danced?',l:'Required. We store the year you started.',why:'Pick one to continue.'},
 {k:'partner',t:'Looking for a dance partner?',l:'Say yes and we show you to dancers who want a partner.',why:'Pick one to continue.'},
 {k:'photo',t:'Show us your face',l:'A photo is required. Partners and organisers need to know who you are.',why:'Add a photo to continue.'},
 {k:'bio',t:'Tell us about you',l:'Optional. Skip any time.',why:''}
];
var ROLES=[['Dancer','Find nights and partners'],['Organiser','Run events and classes'],['Teacher','Share your classes'],['DJ','Play at nights']];
var CITIES=['London','Manchester','Birmingham','Bristol'];
var STYLES=['Bachata Sensual','Bachata Moderna','Bachata Tradicional','Salsa On1','Salsa On2','Kizomba','Zouk'];
var BANDS=['Under 1 year','1 to 2 years','3 to 5 years','6 to 10 years','Over 10 years'];
function newPf(){return {roles:[],name:'',cityq:'',city:null,lead:null,styles:[],band:null,partner:null,photo:false,bio:'',link:''};}
function pOk(){
  var p=S.pf,k=PQ[S.pstep].k;
  if(k==='roles'||k==='styles')return p[k].length>0;
  if(k==='name')return p.name.replace(/\s/g,'').length>0;
  if(k==='photo')return p.photo;
  if(k==='bio')return true;
  return p[k]!==null;
}
function opt(k,v,multi,sub){
  var on=multi?S.pf[k].indexOf(v)>=0:S.pf[k]===v;
  return '<button class="o" role="'+(multi?'checkbox':'radio')+'" aria-checked="'+on+'" data-f="po" data-k="'+k+'" data-v="'+v+'"'+(multi?' data-m="1"':'')+'>'+v+(sub?'<small>'+sub+'</small>':'')+'</button>';
}
/* the partner step: same sheet in sign-up (after Yes, Continue) and from Tonight (I'm looking / Say you are looking) */
function pill(k,v,multi){
  var d=S.pd,on=multi?d.kinds.indexOf(v)>=0:d[k]===v;
  return '<button class="o" '+(multi?'aria-pressed':'role="radio" aria-checked')+'="'+on+'" data-f="pp" data-k="'+k+'" data-v="'+v+'"'+(multi?' data-m="1"':'')+'>'+v+'</button>';
}
function pills(label,k,opts,multi){return '<h3>'+label+'</h3><div class="chips" role="'+(multi?'group':'radiogroup')+'" aria-label="'+label+'">'+opts.map(function(v){return pill(k,v,multi);}).join('')+'</div>';}
function psheet(){
  var d=S.pd,ok=paOk(d);
  return '<div class="pt" role="dialog" aria-label="Your ideal partner" data-f="partnersheet"><button class="cl" data-f="pclose">Close &#10005;</button>'+
   '<h2>Your ideal partner</h2>'+pills('What kind','kinds',KINDS.map(function(x){return x[0];}),true)+pills('Their role','role',PROLES)+pills('Years dancing','years',PYEARS)+
   '<h3>Message</h3><input class="f" data-pn="1" maxlength="300" aria-label="A line to potential partners" placeholder="A line to potential partners" value="'+esc(d.note)+'">'+
   (S.err?'<p class="err" role="alert">Couldn&rsquo;t save. Try again.</p><button class="q" data-f="pwa">Message us on WhatsApp</button>':'')+
   '<div class="foot"><button class="go" data-f="psave"'+(ok?'':' disabled')+'>'+(S.err?'Try again':'Save')+'</button><p class="why">'+(ok?'':'Pick a kind, their role and years dancing to save.')+'</p></div></div>';
}
function pstepPage(){return '<main class="ps" data-f="partnerstep"><div class="top"><button class="out" data-f="pclose">Back to Tonight</button></div>'+psheet()+'</main>';}
function prof(){
  var q=PQ[S.pstep],p=S.pf,b='';
  if(q.k==='roles')b='<div role="group" aria-label="Who you are">'+ROLES.map(function(r){return opt('roles',r[0],true,r[1]);}).join('')+'</div>';
  if(q.k==='name')b='<input class="f" data-p="name" aria-label="First name" placeholder="First name" autocomplete="given-name" enterkeyhint="next" value="'+esc(p.name)+'">';
  if(q.k==='city')b='<input class="f" data-p="cityq" aria-label="Search for your city" placeholder="Search your city" autocomplete="off" enterkeyhint="search" value="'+esc(p.cityq)+'"><div role="radiogroup" aria-label="Your city" data-f="citylist">'+CITIES.map(function(c){return opt('city',c);}).join('')+'</div>';
  if(q.k==='lead')b='<div role="radiogroup" aria-label="How you dance">'+['Leader','Follower','Both'].map(function(c){return opt('lead',c);}).join('')+'</div>';
  if(q.k==='styles')b='<div class="chips" role="group" aria-label="Styles you dance">'+STYLES.map(function(c){return opt('styles',c,true);}).join('')+'</div>';
  if(q.k==='band')b='<div role="radiogroup" aria-label="How long you have danced">'+BANDS.map(function(c){return opt('band',c);}).join('')+'</div>';
  if(q.k==='partner')b='<div role="radiogroup" aria-label="Looking for a dance partner">'+opt('partner','Yes, I am')+opt('partner','No, just social dancing')+'</div>';
  if(q.k==='photo')b='<div class="face'+(p.photo?' on':'')+'">'+(p.photo?face(2,176):'Your face,<br>looking at the camera')+'</div>'+(p.photo?'<button class="o" data-f="pphoto">Take another</button>':'<button class="o" data-f="pphoto">Take photo</button><button class="o" data-f="pphoto">Choose from my photos</button>');
  if(q.k==='bio')b='<textarea class="f" data-p="bio" aria-label="A short bio (optional)" placeholder="A short bio (optional)">'+esc(p.bio)+'</textarea><input class="f" data-p="link" inputmode="url" autocapitalize="none" aria-label="Instagram or other link (optional)" placeholder="Instagram or other link (optional)" value="'+esc(p.link)+'">';
  var ok=pOk();
  var top='<main class="ps" data-f="profstep"><div class="top">'+(S.pstep?'<button class="bk" data-f="pback" aria-label="Back"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>':'')+
   '<span class="n" aria-label="Step '+(S.pstep+1)+' of 9">'+(S.pstep+1)+' of 9</span><button class="out" data-f="pout">Back to Tonight</button></div>';
  if(q.k==='partner'&&S.psheet)return top+psheet()+'</main>';
  return top+
   '<div class="rem"><span>'+(S.want==='partner'?'<b>Finding a dance partner</b>Finish your profile to see who is looking.':'<b>Joining tonight&rsquo;s chat</b>Finish your profile to join. Only people in the chat see your name.')+'</span></div>'+
   '<h1>'+q.t+'</h1><p class="ln">'+q.l+'</p>'+b+
   '<div class="foot"><button class="go" data-f="pgo"'+(ok?'':' disabled')+'>'+(q.k==='photo'?'Use this photo':'Continue')+'</button><p class="why">'+(ok?'':q.why)+'</p>'+(q.k==='bio'?'<button class="q" data-f="pskip">Skip for now</button>':'')+'</div></main>';
}
function pFoot(){var g=document.querySelector('[data-f=pgo]');if(!g)return;var ok=pOk();g.disabled=!ok;g.nextElementSibling.textContent=ok?'':PQ[S.pstep].why;}
function pCities(){var q=S.pf.cityq.trim().toLowerCase();[].forEach.call(document.querySelectorAll('[data-k=city]'),function(b){b.hidden=q&&b.getAttribute('data-v').toLowerCase().indexOf(q)<0;});}


/* ---- dancer app: Edit my profile (real EditScreen look) with the new "Dance partner" row, and the partner step it opens ---- */
var YES='Yes, I am',NO='No, just social dancing';
function chev(d){return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';}
/* what is typed on Edit and not saved yet: kept while the partner step is open, and over a reload */
function newEf(){return {dn:'Sam Okafor',fn:'Sam',sn:'Okafor',lq:'',role:'Follower',hide:false};}
function efld(l,b){return '<div class="fld"><span class="lb">'+l+'</span>'+b+'</div>';}
function echip(g,v,on){return '<button type="button" class="chip" data-f="echip" data-g="'+g+'" aria-pressed="'+on+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>'+v+'</button>';}
function editPage(){
  var e=S.ef,val=S.plook?(wants(S.pa.role,S.pa.kinds,true)||'Looking for a partner'):S.pq==='no'?'Not looking':'';
  var ud='M7 15l5 5 5-5M7 9l5-5 5 5';
  return '<header class="ed-h"><button class="site" data-f="ehome" aria-label="Bachata Calendar home"><svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9"/></svg></button>'+
   '<div class="r"><span class="ty">Dancer</span><button class="sw" data-f="eswitch" aria-label="Switch profile">'+face(ME,32)+'</button></div></header>'+
   '<div class="ed-c"><main class="ed" data-f="editscreen">'+
   '<div class="head"><button class="bk" data-f="eme" aria-label="Back">'+chev('M15 5l-7 7 7 7')+'</button><h1>Edit my profile</h1></div>'+
   '<div class="card">'+
    '<div class="pho">'+face(ME,64)+'<div><p>Sam Okafor</p><button class="ta" data-f="ephoto"><u>Change photo</u></button></div></div>'+
    efld('Display name (shown on your page)','<input class="in" data-e="dn" aria-label="Display name" value="'+esc(e.dn)+'" autocomplete="off">')+
    efld('First name','<input class="in" data-e="fn" aria-label="First name" value="'+esc(e.fn)+'" autocomplete="off">')+
    efld('Surname (optional)','<input class="in" data-e="sn" aria-label="Surname" value="'+esc(e.sn)+'" autocomplete="off">')+
    '<div class="hs"><div class="rw"><span id="hsl">Hide my surname from the public</span><button type="button" role="switch" aria-checked="'+e.hide+'" aria-labelledby="hsl" data-f="esw"><i></i></button></div><p>'+(e.hide?'Anyone viewing your profile or a line-up sees only your first name.':'Anyone viewing your profile or a line-up sees your first name and surname.')+'</p></div>'+
    efld('City','<button type="button" class="pick" data-f="epick" data-t="city list"><span class="v">London</span>'+chev(ud)+'</button><p class="city">City not in the list? <button type="button" data-f="pwa">Message us to add your city</button></p>')+
    efld('I dance as','<div class="chips">'+echip('role','Leader',e.role==='Leader')+echip('role','Follower',e.role==='Follower')+echip('role','Both',e.role==='Both')+'</div>')+
    '<div class="fld" data-f="partnerfield"><span class="lb" id="dpl">Dance partner</span><button type="button" class="pick go" data-f="erow" aria-labelledby="dpl dpv"><span class="v'+(val?'':' no')+'" id="dpv">'+(val||'Pick an answer')+'</span>'+chev('M9 5l7 7-7 7')+'</button>'+(S.plook?'<p class="nt">Dancers looking for a partner can see you.</p>':'')+'</div>'+
    efld('Where are your roots?','<button type="button" class="pick" data-f="epick" data-t="country list"><span class="v">Nigeria</span>'+chev(ud)+'</button>')+
    efld('Languages','<div class="lg"><span><button type="button" class="chip" data-f="enoop">English</button><button type="button" class="rm" data-f="enoop" aria-label="Remove English"><b>&times;</b></button></span><span><button type="button" class="chip" data-f="enoop">Spanish</button><button type="button" class="rm" data-f="enoop" aria-label="Remove Spanish"><b>&times;</b></button></span></div><input class="in" data-e="lq" aria-label="Search languages" placeholder="Search languages" value="'+esc(e.lq)+'" autocomplete="off">')+
   '</div>'+
   '<div class="bar'+(S.edirty?' on':'')+'"><button class="save" data-f="esave"'+(S.edirty?'':' disabled')+'>Save changes</button></div>'+
   '<div class="sv"><p class="rs"'+(S.edirty?' hidden':'')+'>Nothing has changed yet. Edit a field above to save.</p><p class="ok" role="status" hidden>Your changes are live.</p><button class="gh" data-f="eme">Back to Me</button></div>'+
   '</main></div>'+
   '<div class="ed-bbw"><nav class="ed-bb" aria-label="Dancer app"><button data-f="etab">Home</button><button data-f="etab">Nights</button><button data-f="etab" aria-current="page">Me</button><button data-f="etab">Options</button></nav></div>';
}
function edBar(dirty,done){
  S.edirty=dirty;var e=document.querySelector('.ed');if(!e)return;
  e.querySelector('.bar').className='bar'+(dirty?' on':'');e.querySelector('.save').disabled=!dirty;
  e.querySelector('.rs').hidden=dirty;e.querySelector('.ok').hidden=!done;
}
function eopt(v){return '<button class="o" role="radio" aria-checked="'+(S.ep===v)+'" data-f="eo" data-v="'+v+'">'+v+'</button>';}
function epartPage(){
  var top='<main class="ps" data-f="editpartner"><div class="top"><button class="out" data-f="eback">Back to my profile</button></div>';
  if(S.estage==='sheet')return top+psheet()+'</main>';
  var same=S.ep===NO&&!S.plook&&S.pq==='no',none=!S.ep;
  return top+'<h1>Looking for a dance partner?</h1><p class="ln">Say yes and we show you to dancers who want a partner.</p>'+
   '<div role="radiogroup" aria-label="Looking for a dance partner">'+eopt(YES)+eopt(NO)+'</div>'+
   (S.err?'<p class="perr" role="alert">Couldn&rsquo;t save. Try again.</p>':'')+
   '<div class="foot"><button class="go" data-f="ego"'+(same||none?' disabled':'')+'>'+(S.ep===YES?'Continue':S.err?'Try again':'Save')+'</button><p class="why">'+(none?'Pick an answer to save.':same?'You are not looking now. Nothing to save.':'')+'</p></div></main>';
}
function backToEdit(){S.sheet='edit';S.err=false;S.hist=false;render();var r=document.querySelector('[data-f=erow]');if(r)r.scrollIntoView({block:'center'});}

/* ---- sheets ---- */
function sheet(){
  if(!S.sheet||S.sheet==='profile'||S.sheet==='pstep'||S.sheet==='edit'||S.sheet==='epart')return '';
  var b='';
  if(S.sheet==='signin')b='<h3>'+(S.want==='partner'?'Sign in to see who':'Sign in to join')+'</h3><p>Enter your email. We send you a code.</p><input type="email" inputmode="email" autocomplete="email" placeholder="Email" aria-label="Email" data-f="email"><button class="pri" data-f="sendcode">Send me a code</button><p class="eg">By continuing you accept the terms.</p>';
  if(S.sheet==='who'){var sk=seekers(),solo=sk.length===1&&sk[0].me;
    b='<h3>'+pcount()+'</h3><p>'+(solo?'You are the only one so far.':'Tap a dancer to see more.')+'</p><div class="who">'+sk.map(function(x){
      if(x.me)return '<div class="me">'+face(ME,44)+'<span><b>You</b><span>'+(wants(S.pa.role,S.pa.kinds,true)||'Looking for a partner')+'</span></span></div>';
      return '<button data-f="person" data-i="'+x.i+'">'+face(x.i,44)+'<span><b>'+x.d.n+'</b><span>'+(wants(x.d.w,x.d.k)||x.d.r+' &middot; '+x.d.s)+'</span></span><span class="ch">&rsaquo;</span></button>';
    }).join('')+'</div><p class="eg">Example dancers</p>';}
  if(S.sheet==='ask')b='<h3>Looking for a partner too?</h3><p>You see who is looking once you say you are looking too. They will then see you.</p><button class="pri" data-f="imlooking">I&rsquo;m looking for a partner</button><button class="sec" data-f="close">Not now</button>';
  return '<div class="ov" data-f="ov"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div><button class="x" data-f="close" aria-label="Close">&times;</button>'+b+'</div></div>';
}

var keep='';
function render(){
  var em=document.querySelector('[data-f=email]');if(em)keep=em.value;
  var p=document.getElementById('page'),ps=S.sheet==='profile'||S.sheet==='pstep';
  if(S.sheet==='edit'){p.className='ED';p.innerHTML=editPage();}
  else if(S.sheet==='epart'){p.className='PS';p.innerHTML=epartPage();}
  else if(ps){p.className='PS';p.innerHTML=S.sheet==='pstep'?pstepPage():prof();pCities();}
  else{p.className='L3';p.innerHTML=hdr()+hero()+'<main class="wrap">'+duo()+events()+'</main>'+ftr();}
  document.getElementById('layer').innerHTML=sheet();
  em=document.querySelector('[data-f=email]');if(em)em.value=keep;
  if(!ps)S.pn=Math.min(S.n,7);
  Object.keys(PRE).forEach(function(k){document.querySelector('[data-f=st-'+k+']').setAttribute('aria-pressed',S.st===k);});
  document.querySelector('[data-f=st-prof]').textContent=ps&&S.st==='prof'?'Next question ('+(S.pstep+1)+' of 9)':'Profile step';
  document.getElementById('note').textContent='Example page. People and events are made up. Viewer: '+(!S.signed?'signed out':S.profile?'signed in, has a dancer profile':'signed in, no dancer profile yet')+(S.signed&&S.profile?(S.plook?', looking for a partner':', not looking for a partner'):'')+'.'+(S.fail?' The next partner save fails.':'')+(S.saves?' Partner saves sent: '+S.saves+'.':'')+(S.sheet==='edit'?' Edit screen: fields below Languages are as today and not drawn. Unsaved edits stay while the partner step is open.':'')+(S.sheet==='epart'?' Opened from Edit profile: reload or phone Back lands on Edit profile, unsaved edits kept.':'');
  keepEdit();
}
/* reload on Edit or on the step opened from it lands on Edit, with what was typed; phone Back on the step does the same */
var EK='tonight-edit';
function keepEdit(){try{
  if(S.sheet==='edit'||S.sheet==='epart'){sessionStorage.setItem(EK,JSON.stringify({st:S.st,plook:S.plook,pq:S.pq,pa:S.pa,ef:S.ef,edirty:S.edirty,saves:S.saves}));if(location.hash!=='#edit')history.replaceState(history.state,'','#edit');}
  else{sessionStorage.removeItem(EK);if(location.hash==='#edit')history.replaceState(null,'',location.pathname+location.search);}
}catch(x){}}
function restoreEdit(){try{
  if(location.hash!=='#edit')return;var k=JSON.parse(sessionStorage.getItem(EK)||'null');if(!k||!PRE[k.st])return;
  setState(k.st);S.plook=k.plook;S.pq=k.pq;S.pa=k.pa;S.ef=k.ef;S.edirty=k.edirty;S.saves=k.saves;S.sheet='edit';
}catch(x){}}
window.addEventListener('popstate',function(){if(S.sheet==='epart'){S.hist=false;S.tok++;S.saving=false;backToEdit();}});
var tt;
function toast(m){var o=document.querySelector('.toast');if(o)o.remove();var t=document.createElement('div');t.className='toast';t.setAttribute('role','status');t.textContent=m;document.body.appendChild(t);clearTimeout(tt);tt=setTimeout(function(){t.remove();},2200);}
function setState(k){S.st=k;S.n=4;S.you=false;S.looking=5;S.signed=true;S.profile=false;S.events=true;S.sheet=null;S.plook=false;S.want='chat';S.fail=false;S.err=false;S.saving=false;S.saves=0;S.psheet=false;S.newsign=false;S.pd=null;S.ep=null;S.estage='q';S.edirty=false;S.pq=null;S.tok++;var o=PRE[k];for(var x in o)S[x]=o[x];S.pa=o.pa?cpPa(o.pa):blankPa();S.ef=o.ef?JSON.parse(JSON.stringify(o.ef)):newEf();}
/* one save at a time: a second tap while it runs is ignored; the Save fails switch makes the next one fail */
function save(btn,ok,bad){
  if(S.saving)return;S.saving=true;S.saves++;S.err=false;btn.innerHTML='Saving&hellip;';var tk=S.tok;
  setTimeout(function(){if(tk!==S.tok)return;S.saving=false;if(S.fail){S.fail=false;bad();}else ok();},250);
}
function openProf(){S.sy=window.scrollY;S.sheet='profile';render();window.scrollTo(0,0);}
/* the partner step from Tonight: nothing is saved until Save; the draft starts from the saved answers and is kept on close */
function openStep(){if(!S.pd)S.pd=cpPa(S.pa);S.err=false;if(S.sheet!=='ask')S.sy=window.scrollY;S.sheet='pstep';render();window.scrollTo(0,0);}
function closeProf(){S.sheet=null;render();window.scrollTo(0,S.sy||0);}

document.addEventListener('input',function(ev){
  if(ev.target.closest&&ev.target.closest('.ed')){var ek=ev.target.getAttribute('data-e');if(ek)S.ef[ek]=ev.target.value;edBar(true,false);keepEdit();return;}
  if(ev.target.getAttribute&&ev.target.getAttribute('data-pn')){S.pd.note=ev.target.value;return;}
  var k=ev.target.getAttribute&&ev.target.getAttribute('data-p');if(!k)return;
  S.pf[k]=ev.target.value;
  if(k==='name')pFoot();
  if(k==='cityq')pCities();
});
document.addEventListener('click',function(ev){
  var t=ev.target.closest('[data-f]');if(!t)return;var f=t.getAttribute('data-f');
  if(f==='ov'){if(ev.target===t){S.sheet=null;S.want='chat';S.err=false;render();}return;}
  if(f==='st-prof'){
    if(S.st==='prof'&&S.sheet==='profile'){S.psheet=false;S.pstep=(S.pstep+1)%9;render();window.scrollTo(0,0);return;}
    setState('prof');S.pstep=0;openProf();return;
  }
  if(/^st-/.test(f)){setState(f.slice(3));render();return;}
  switch(f){
    case 'join':
      if(!S.signed){S.want='chat';S.sheet='signin';break;}
      if(!S.profile){S.want='chat';openProf();return;}
      S.you=true;if(S.n<7)S.n++;break;
    case 'leave':S.you=false;S.n=Math.max(0,S.n-1);break;
    case 'openchat':toast('Opens tonight\u2019s chat');return;
    case 'seewho':
      if(!S.signed){S.want='partner';S.sheet='signin';break;}
      if(!S.profile){S.want='partner';openProf();return;}
      S.err=false;S.sheet=S.plook?'who':'ask';break;
    case 'imlooking':openStep();return;
    case 'erow':if(!S.pd)S.pd=cpPa(S.pa);S.ep=S.plook?YES:S.pq==='no'?NO:null;S.estage='q';S.err=false;S.sheet='epart';try{history.pushState({step:1},'','#edit');S.hist=true;}catch(x){}render();window.scrollTo(0,0);return;
    case 'eo':S.ep=t.getAttribute('data-v');S.err=false;render();return;
    case 'ego':
      if(t.disabled)return;
      if(S.ep===YES){S.estage='sheet';S.err=false;render();window.scrollTo(0,0);return;}
      save(t,function(){var was=S.plook;S.plook=false;S.pq='no';backToEdit();toast(was?'Saved. Dancers no longer see you as looking.':'Saved. You are not looking.');},function(){S.err=true;render();});return;
    case 'eback':backToEdit();return;
    case 'ehome':S.sheet=null;S.err=false;render();window.scrollTo(0,0);return;
    case 'eme':toast('Opens the Me screen');return;
    case 'etab':toast('App tab');return;
    case 'eswitch':toast('Opens the profile switcher');return;
    case 'ephoto':toast('Opens the photo step');return;
    case 'epick':toast('Opens the '+t.getAttribute('data-t'));return;
    case 'enoop':return;
    case 'echip':[].forEach.call(document.querySelectorAll('.ed [data-g='+t.getAttribute('data-g')+']'),function(b){b.setAttribute('aria-pressed',b===t&&t.getAttribute('aria-pressed')!=='true');});var cp=document.querySelector('.ed [data-g=role][aria-pressed=true]');S.ef.role=cp?cp.textContent:null;edBar(true,false);return;
    case 'esw':var on=t.getAttribute('aria-checked')!=='true';S.ef.hide=on;t.setAttribute('aria-checked',on);t.closest('.hs').querySelector('p').textContent=on?'Anyone viewing your profile or a line-up sees only your first name.':'Anyone viewing your profile or a line-up sees your first name and surname.';return;
    case 'esave':if(t.disabled)return;edBar(false,true);return;
    case 'pp':
      var pk=t.getAttribute('data-k'),pv=t.getAttribute('data-v');
      if(t.getAttribute('data-m')){var pa=S.pd.kinds,pi=pa.indexOf(pv);if(pi>=0)pa.splice(pi,1);else pa.push(pv);}else S.pd[pk]=pv;
      render();return;
    case 'pclose':
      if(S.sheet==='epart'){S.estage='q';S.err=false;render();window.scrollTo(0,0);return;}
      if(S.sheet==='pstep'){S.sheet=null;S.want='chat';S.err=false;render();window.scrollTo(0,S.sy||0);return;}
      S.psheet=false;render();window.scrollTo(0,0);return;
    case 'psave':
      if(t.disabled)return;
      if(S.sheet==='epart'){save(t,function(){S.pa=cpPa(S.pd);S.plook=true;S.pq='yes';backToEdit();toast('Saved. Dancers looking for a partner can see you now.');},function(){S.err=true;render();});return;}
      if(S.sheet!=='pstep'){S.pa=cpPa(S.pd);S.psheet=false;S.pstep++;render();window.scrollTo(0,0);return;}
      save(t,function(){S.pa=cpPa(S.pd);S.plook=true;S.sheet='who';render();window.scrollTo(0,S.sy||0);toast('Saved. Dancers looking for a partner can see you now.');},function(){S.err=true;render();});return;
    case 'pwa':toast('Opens WhatsApp');return;
    case 'person':toast('Opens '+D[+t.getAttribute('data-i')].n+'\u2019s profile');return;
    case 'saylooking':
      if(!S.signed){S.want='partner';S.sheet='signin';break;}
      if(!S.profile){S.want='partner';openProf();return;}
      openStep();return;
    case 'close':S.sheet=null;S.want='chat';S.err=false;break;
    case 'sendcode':S.signed=true;S.sheet=null;toast('Example: you typed the code from your email');if(S.profile){if(S.want==='partner'){S.want='chat';break;}S.you=true;if(S.n<7)S.n++;break;}S.newsign=true;S.pf.name='Sam';openProf();return;
    case 'po':
      var k=t.getAttribute('data-k'),v=t.getAttribute('data-v');
      if(t.getAttribute('data-m')){var a=S.pf[k],ix=a.indexOf(v);if(ix>=0)a.splice(ix,1);else a.push(v);}else S.pf[k]=v;
      render();return;
    case 'pphoto':S.pf.photo=true;render();return;
    case 'pback':if(S.psheet){S.psheet=false;render();window.scrollTo(0,0);return;}S.pstep=Math.max(0,S.pstep-1);render();window.scrollTo(0,0);return;
    case 'pout':S.psheet=false;closeProf();return;
    case 'pgo':case 'pskip':
      if(f==='pgo'&&t.disabled)return;
      if(f==='pgo'&&PQ[S.pstep].k==='partner'&&S.pf.partner==='Yes, I am'){if(!S.pd)S.pd=cpPa(S.pa);S.psheet=true;render();window.scrollTo(0,0);return;}
      if(S.pstep<8){S.pstep++;render();window.scrollTo(0,0);return;}
      var pw=S.want==='partner',yes=S.pf.partner==='Yes, I am',nw=S.newsign;S.want='chat';S.newsign=false;
      S.profile=true;if(yes)S.plook=true;if(!pw){S.you=true;if(S.n<7)S.n++;}S.pstep=0;S.pf=newPf();if(S.st==='prof')S.st='some';closeProf();if(pw&&yes&&!nw){S.sheet='who';render();}toast(pw?'Profile done.':'Profile done. You joined tonight\u2019s chat.');return;
    case 'event':toast('Opens the event page');return;
    case 'parties':toast('Opens the parties listing');return;
    case 'classes':toast('Opens the classes listing');return;
    case 'search':toast('Opens search');return;
    case 'menu':toast('Opens the menu');return;
    case 'home':case 'nav':case 'foot':toast('Site link');return;
    default:return;
  }
  render();
});
restoreEdit();
render();
})();
</script>
</body>
</html>
````
