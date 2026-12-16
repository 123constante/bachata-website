INVENTORY.md first: the worker writes docs/handover/years-dancing-w2-INVENTORY.md (every field, state and option from the admin app, the current Website and the public page, file:line cited, GAPs listed) BEFORE building, ending with a coverage count.

# Mockup source (FROZEN v7). The CSS and markup are the spec.
```html
<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"><title>Years dancing ladder</title><style>
:root{--bg:#efe9da;--panel:#fdf8ee;--fd:"Space Grotesk",system-ui,sans-serif}
*{box-sizing:border-box}body{background:var(--bg);color:#141414;font-family:system-ui;margin:0;padding:20px max(16px,env(safe-area-inset-left)) 48px}
main{max-width:860px;margin:0 auto}h1{font:700 26px var(--fd);margin:0 0 6px}.lede{color:#6b6557;margin:0 0 20px;max-width:62ch}
.phone{width:min(390px,100%);background:var(--panel);border:3px solid #141414;border-radius:14px;padding:16px;font-family:var(--fd)}
.lbl{font:700 15px var(--fd);margin:0 0 4px}.hint{font:500 13px var(--fd);margin:0 0 10px;color:#5a5446}
.list{border:2.5px solid #141414;border-radius:6px;background:#fff;padding:6px;-webkit-overflow-scrolling:touch}
.row{display:flex;justify-content:space-between;align-items:center;width:100%;min-height:48px;border:2.5px solid #141414;border-radius:4px;background:#f0e9d6;padding:0 12px;margin:0 0 6px;font:700 16px var(--fd);color:#141414;text-align:left;cursor:pointer}
.row i{font:500 14px var(--fd);font-style:normal;opacity:.75}.row.on{background:#141414;color:#fdf8ee}.row.on::before{content:"\2713\00a0"}.row.on span{flex:1}
.shows{margin:12px 0 0;padding:10px 12px;background:#141414;color:#fdf8ee;border-radius:4px;font:500 14px var(--fd)}.shows b{color:#ffd56a}
.note{font-size:13px;color:#6b6557;margin-top:10px;max-width:62ch}
</style></head><body><main>
<h1>Years dancing: the ladder, all the way</h1>
<div class="phone"><p class="lbl">How long have you been dancing?</p><p class="hint">Right side is the year you started.</p>
<div class="list" id="l"></div>
<p class="shows">Your profile shows: <b id="sh">5 years</b></p></div>
</main><script>
var NOW=2026,cur=5,l=document.getElementById('l');
function w(n){return n<1?'Under 1 year':n===1?'1 year':n+' years'}
function lab(n){return n<1?'Less than a year':n===1?'1 year ago':n+' years ago'}
function paint(){l.innerHTML='';for(var n=0;n<=76;n++){(function(n){var b=document.createElement('button');b.type='button';b.className='row'+(cur===n?' on':'');b.innerHTML='<span>'+lab(n)+'</span><i>'+(NOW-n)+'</i>';b.onclick=function(){cur=n;paint()};l.appendChild(b)})(n)}
document.getElementById('sh').textContent=cur===null?'nothing yet':w(cur)}
paint();
</script></body></html>
```
