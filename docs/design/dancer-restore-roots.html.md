<title>Roots question</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{color-scheme:light}
body{margin:0;background:#eef0f4;color:#111;font:14px/1.45 system-ui,sans-serif}
.pick{padding:14px 16px}
.pick p{margin:0 0 10px}
.tabs{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.tabs button{min-height:44px;border-radius:8px;border:1px solid #c5c9d3;background:#eef0f4;font:600 14px system-ui;color:#111}
.tabs button[aria-pressed=true]{background:#ffa500;border-color:#ffa500}
.scr{display:flex;flex-direction:column;height:720px;background:#f7f3ef;color:#1d0a03;font-family:Inter,system-ui,sans-serif}
.top{height:56px;display:flex;align-items:center;gap:8px;padding:0 12px}
.bar{flex:1;height:4px;border-radius:2px;background:#e4dbd2;overflow:hidden}
.bar i{display:block;width:30%;height:100%;background:#f0703a}
.pct{font-size:14px;font-weight:700;color:#a8461a;min-width:44px;text-align:right}
.main{flex:1;min-height:0;padding:4px 16px 16px;display:flex;flex-direction:column;gap:12px}
h1{margin:4px 0 0;font-size:24px;font-weight:800;line-height:1.2;color:#a8461a}
.search{position:relative}
.search input{box-sizing:border-box;width:100%;min-height:52px;padding:0 20px 0 48px;border-radius:999px;border:1px solid #8a7d71;background:#fff;font:17px Inter,system-ui,sans-serif;color:#1d0a03}
.search input::placeholder{color:#5f5248}
.search svg{position:absolute;left:18px;top:16px;width:20px;height:20px;color:#5f5248}
.chips{display:flex;flex-wrap:wrap;gap:8px;align-content:flex-start}
.chip{min-height:48px;padding:0 16px;border-radius:999px;border:1px solid #8a7d71;background:#fff;font:600 17px Inter,system-ui,sans-serif;color:#1d0a03;display:inline-flex;align-items:center;gap:8px}
.chip[aria-checked=true]{background:#fdeee4;border-color:#f0703a}
.flag{width:22px;height:15px;border-radius:2px;flex:none;box-shadow:0 0 0 1px rgba(0,0,0,.12)}
.x{width:22px;height:22px;border-radius:50%;background:#f0703a;display:inline-flex;align-items:center;justify-content:center;font-size:12px}
.all{align-self:flex-start;margin-top:auto;min-height:44px;padding:0 14px;border-radius:999px;border:1px solid #8a7d71;background:transparent;font:700 14px Inter,system-ui,sans-serif;color:#1d0a03}
.foot{padding:10px 16px 14px;border-top:1px solid #e4dbd2;display:flex;flex-direction:column;gap:8px}
.why{margin:0;font-size:14px;color:#5f5248}
.go{min-height:52px;border:0;border-radius:999px;background:#f0703a;color:#1d0a03;font:700 17px Inter,system-ui,sans-serif}
.go[aria-disabled=true]{background:#f1ebe5;color:#5f5248}
.note{padding:12px 16px 24px;color:#444}
</style>
<div class="pick">
  <p><b>The question when someone makes a dancer profile.</b> Only the words change. Flags, buttons and saved answers stay the same.</p>
  <div class="tabs"><button data-v="now">Today</button><button data-v="new">New</button></div>
</div>
<div class="scr">
  <div class="top">
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M15 5l-7 7 7 7" stroke-linecap="round" stroke-linejoin="round"/></svg>
    <div class="bar"><i></i></div><span class="pct">30%</span>
  </div>
  <div class="main">
    <h1 id="t"></h1>
    <div class="search"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg><input placeholder="Type to search"></div>
    <div class="chips" id="chips"></div>
    <button class="all">All countries</button>
  </div>
  <div class="foot"><p class="why" id="why"></p><button class="go" id="go">Continue</button></div>
</div>
<p class="note">The progress number is an example. The same new wording also goes on the edit profile screen and the other places that ask this.</p>
<script>
const flag=c=>'<svg class="flag" viewBox="0 0 3 2" preserveAspectRatio="none">'+({
GB:'<rect width="3" height="2" fill="#012169"/><path d="M0 0L3 2M3 0L0 2" stroke="#fff" stroke-width=".4"/><path d="M0 0L3 2M3 0L0 2" stroke="#c8102e" stroke-width=".16"/><path d="M1.5 0V2M0 1H3" stroke="#fff" stroke-width=".6"/><path d="M1.5 0V2M0 1H3" stroke="#c8102e" stroke-width=".36"/>',
ES:'<rect width="3" height="2" fill="#aa151b"/><rect y=".5" width="3" height="1" fill="#f1bf00"/>',
DO:'<rect width="3" height="2" fill="#fff"/><rect width="1.25" height=".8" fill="#002d62"/><rect x="1.75" width="1.25" height=".8" fill="#ce1126"/><rect y="1.2" width="1.25" height=".8" fill="#ce1126"/><rect x="1.75" y="1.2" width="1.25" height=".8" fill="#002d62"/>',
IT:'<rect width="3" height="2" fill="#fff"/><rect width="1" height="2" fill="#009246"/><rect x="2" width="1" height="2" fill="#ce2b37"/>',
PL:'<rect width="3" height="2" fill="#fff"/><rect y="1" width="3" height="1" fill="#dc143c"/>',
BR:'<rect width="3" height="2" fill="#009b3a"/><path d="M1.5 .2L2.8 1L1.5 1.8L.2 1Z" fill="#fedf00"/><circle cx="1.5" cy="1" r=".42" fill="#002776"/>'}[c])+'</svg>';
const list=[['GB','United Kingdom'],['ES','Spain'],['DO','Dominican Republic'],['IT','Italy'],['PL','Poland'],['BR','Brazil']];
let v='new',on='';
function draw(){
  document.querySelectorAll('.tabs button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===v));
  t.textContent=v==='new'?'Where are your roots?':'Nationality';
  chips.innerHTML=list.map(([c,n])=>'<button class="chip" data-c="'+c+'" aria-checked="'+(on===c)+'">'+flag(c)+n+(on===c?'<span class="x">&#10005;</span>':'')+'</button>').join('');
  why.textContent=on?'':(v==='new'?'Pick a country to continue.':'Pick your nationality to continue.');
  why.hidden=!!on;
  go.setAttribute('aria-disabled',!on);
}
document.addEventListener('click',e=>{
  const tab=e.target.closest('[data-v]'),chip=e.target.closest('[data-c]');
  if(tab)v=tab.dataset.v;
  if(chip)on=on===chip.dataset.c?'':chip.dataset.c;
  if(tab||chip)draw();
});
draw();
</script>

<!-- Reference file. Workers: the brief holds the "Inventory first" step (INVENTORY.md in the PR body, with a coverage count). -->
