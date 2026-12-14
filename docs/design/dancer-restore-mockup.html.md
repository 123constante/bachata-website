<title>Dancer profile buttons</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<style>
:root{--page:#eef0f4;--pageink:#111827;--pagemuted:#4b5563}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--page:#05080f;--pageink:#f1f4fa;--pagemuted:#8f9bb5}}
:root[data-theme="dark"]{--page:#05080f;--pageink:#f1f4fa;--pagemuted:#8f9bb5}
*{box-sizing:border-box}
body{margin:0;background:var(--page);color:var(--pageink);font:13px/1.45 Inter,system-ui,sans-serif}
.wrap{max-width:390px;margin:0 auto;padding:0 0 32px}
.copybox{margin:0 12px 4px;padding:10px 12px;border:1px solid #ffffff24;border-radius:12px;background:#ffffff0d;display:flex;flex-direction:column;gap:4px;color:#F1F4FA;font-size:13px}.copybox span{font-size:15px;font-weight:600;user-select:all;overflow-wrap:anywhere}.copybox small{color:#9DAAC4;font-size:12px}.copybox.hide{display:none}
.note{padding:12px 16px;margin:0;color:var(--pagemuted)}.note b{color:var(--pageink)}
.tabs{display:flex;gap:6px;padding:0 16px 10px}
.tabs button{flex:1;min-height:44px;border-radius:8px;border:1px solid #8886;background:transparent;color:var(--pageink);font:600 11px Inter,system-ui,sans-serif;cursor:pointer}
.tabs button[aria-pressed="true"]{background:#FFA600;border-color:#FFA600;color:#0B1426}
.screen{background:#0B1426;color:#F1F4FA;padding:12px;display:flex;flex-direction:column;gap:14px}
.phone{padding-top:0;padding-bottom:24px}
.bar{display:flex;justify-content:space-between;align-items:center;height:48px;margin:0 -12px;padding:0 12px;border-bottom:1px solid #22314F;font-weight:700}
.row1{display:flex;justify-content:space-between;align-items:center;height:44px}
.act{display:inline-flex;align-items:center;gap:4px;min-height:44px;min-width:44px;background:none;border:0;padding:0;color:#FFB84D;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}
.act svg{width:16px;height:16px}
.top{display:flex;flex-direction:column;align-items:center;gap:4px;text-align:center}
.avwrap{position:relative;width:104px;height:104px}
.av{width:104px;height:104px;border-radius:50%;border:3px solid #13203A;background:#FFA600;color:#0B1426;display:flex;align-items:center;justify-content:center;font:700 34px 'Space Grotesk',sans-serif}
.flagimg{position:absolute;top:-2px;right:-8px;width:36px;height:26px;border:3px solid #fff;border-radius:6px;transform:rotate(12deg);box-shadow:0 3px 8px #000a}
h1{margin:0;font:700 22px/28px 'Space Grotesk',sans-serif}
.city{color:#BAC4D8;font-size:12px;margin:0}
.status{margin:-10px 0 0;text-align:right;color:#8F9BB5;font-size:12px}
.card{background:linear-gradient(180deg,#ffffff0f,#ffffff08);border:1px solid #ffffff14;border-radius:18px;box-shadow:inset 0 1px 0 #ffffff12,0 6px 20px #0004;padding:4px 16px 6px}
h2{margin:0;padding:12px 0 6px;text-align:center;color:#FFB84D;font:700 16px 'Space Grotesk',sans-serif}
.r{display:grid;grid-template-columns:92px 1fr 30px;column-gap:10px;align-items:center;min-height:52px;padding:8px 0;border-top:1px solid #ffffff12;color:#F1F4FA;text-decoration:none}
h2+.r{border-top:0}
.r .lab{font-size:13px;font-weight:600;color:#9DAAC4}
.r .val{font-size:15px;font-weight:600;overflow-wrap:anywhere}
.r .go{width:30px;height:30px;border-radius:9px;border:1px solid #ffffff2e;color:#C3CCE0;display:flex;align-items:center;justify-content:center}
.r .go svg{width:16px;height:16px}
.r.col{display:flex;flex-direction:column;align-items:stretch;padding:10px 0 12px}
.mid{text-align:center;font-size:13px;font-weight:600;color:#9DAAC4}
.fam{display:grid;grid-template-columns:92px 1fr;column-gap:10px;padding:5px 0 0;font-size:15px;font-weight:600}
.fam em{font-style:normal;color:#FFB84D}
.bio{margin:0;padding:2px 0 12px;font-size:15px;line-height:1.6;color:#E3E8F2}
.join-rule{border:0;border-top:1px solid #22314F;margin:4px -12px -14px;width:calc(100% + 24px)}
.glow{margin:0 -12px -24px;padding:16px 0 28px;display:flex;justify-content:center}
.big{width:272px;display:flex;flex-direction:column;gap:6px;text-align:center;padding:10px 12px 12px;border-radius:14px;background:#ffffff1a;border:1px solid #ffffff4d;box-shadow:inset 0 1px 0 #ffffff40,0 8px 24px #0006;-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px)}
.big b{font:700 14px 'Space Grotesk',sans-serif;color:#F1F4FA}
.big a{min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px;background:#FFA600;color:#0B1426;font:800 14px Inter,system-ui,sans-serif;text-decoration:none}
.hide{display:none!important}
.card h2+.r{border-top:0}
.two{display:grid;grid-template-columns:1fr 1fr;padding:8px 0 12px;text-align:center}.two div{display:flex;flex-direction:column;gap:4px;font-size:15px}.two div+div{border-left:1px solid #ffffff12}.two .lab{font-size:13px;font-weight:600;color:#9DAAC4}
.two+.r{border-top:1px solid #ffffff12}
.r.one{grid-template-columns:24px 1fr}.r.one svg{width:20px;height:20px;color:#FFB84D}
.nf{display:flex;flex-direction:column;align-items:center;gap:10px;text-align:center;padding:20px 16px 24px}.nf h2{padding:0}.nf p{margin:0;font-size:14px;color:#BAC4D8}
.cta{min-height:44px;display:flex;align-items:center;justify-content:center;padding:0 22px;border-radius:10px;background:#FFA600;color:#0B1426;font-weight:800;font-size:14px;text-decoration:none}
.roles{display:flex;gap:4px;margin:0;padding:4px;border-radius:14px;background:#ffffff0d;border:1px solid #ffffff14}
.roles span{flex:1;min-height:44px;display:flex;align-items:center;justify-content:center;border-radius:10px;font-weight:600;color:#9DAAC4}
.roles span.on{background:#ffffff1f;color:#F1F4FA}
.sub{margin:-4px 0 4px;text-align:center;font-size:12px;color:#9DAAC4}
.list{display:flex;flex-direction:column;gap:4px;text-align:center;font-size:15px;font-weight:600;padding-top:5px}
.note2{margin:0;padding:6px 0 0;font-size:15px;line-height:1.6;color:#E3E8F2}
.empty{margin:0;padding:6px 0 14px;text-align:center;color:#9DAAC4;font-size:14px}
.clamp{display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;padding-bottom:0}
.more{display:block;margin:0 auto;min-height:44px;background:none;border:0;color:#FFB84D;font:600 13px Inter,system-ui,sans-serif;cursor:pointer}
.sk{background:#ffffff14;border-radius:10px}
.tabs.who{flex-wrap:wrap}.tabs.who button{flex:1 0 28%}
.r.cls{grid-template-columns:44px 1fr 30px;min-height:64px}.date{width:44px;height:44px;border-radius:10px;background:#ffffff14;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1.1;font-weight:700;font-size:16px}.date small{font-size:10px;letter-spacing:.5px;color:#FFB84D}.r.cls .val small{display:block;font-size:12px;font-weight:400;color:#9DAAC4}
</style>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=Space+Grotesk:wght@600;700&display=swap" rel="stylesheet">
<div class="wrap">
  <p class="note"><b>New on the DJ page:</b> the name shows once (at the top), "events" wording, and About me above the events. Tap "DJ page" below. The people, classes and events are examples.</p>
  <div class="tabs pg"><button data-p="dancer" aria-pressed="true">Dancer page</button><button data-p="teacher" aria-pressed="false">Teacher page</button><button data-p="dj" aria-pressed="false">DJ page</button></div>
  <div class="tabs who tea hide"><button data-t="full" aria-pressed="true">Visitor</button><button data-t="tsigned" aria-pressed="false">Signed in</button><button data-t="noclass" aria-pressed="false">No classes coming</button><button data-t="tempty" aria-pressed="false">Nothing filled in</button><button data-t="tload" aria-pressed="false">Loading</button><button data-t="terr" aria-pressed="false">Classes failed to load</button><button data-t="tmissing" aria-pressed="false">Not found</button></div>
  <div class="tabs who djs hide"><button data-d="full" aria-pressed="true">Visitor</button><button data-d="dsigned" aria-pressed="false">Signed in</button><button data-d="nogig" aria-pressed="false">No events coming</button><button data-d="dempty" aria-pressed="false">Nothing filled in</button><button data-d="dload" aria-pressed="false">Loading</button><button data-d="derr" aria-pressed="false">Events failed to load</button><button data-d="dmissing" aria-pressed="false">Not found</button></div>
  <div class="tabs who dan"><button data-v="visitor" aria-pressed="true">Visitor</button><button data-v="signed" aria-pressed="false">Signed in</button><button data-v="private" aria-pressed="false">No WhatsApp or Facebook</button><button data-v="nobio" aria-pressed="false">Nothing written</button><button data-v="long" aria-pressed="false">Long About text</button><button data-v="empty" aria-pressed="false">New, empty profile</button><button data-v="load" aria-pressed="false">Loading</button><button data-v="loaderr" aria-pressed="false">Failed to load</button><button data-v="missing" aria-pressed="false">Not found</button><button data-v="copy" aria-pressed="false">Share cannot copy</button><button data-v="noname" aria-pressed="false">No name saved</button></div>
  <div class="screen phone" id="phone">
    <div class="bar"><span>Bachata Calendar</span><span>&#9776;</span></div>
    <div class="row1">
      <button class="act" type="button"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 12H5M12 19l-7-7 7-7"/></svg> Back</button>
      <button class="act" type="button" data-f="share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg> Share</button>
    </div>
    <p class="status hide" role="status">Link copied. Paste it anywhere to share this page.</p>
    <div class="copybox hide" role="status"><b>Copy this link</b><span>example.com/dancers/example-dancer</span><small>Press and hold the link to copy it.</small></div>
    <div class="top">
      <div class="avwrap" data-flag="4"><div class="av">EX</div><svg class="flagimg f4" viewBox="0 0 3 2" role="img" aria-label="Spain flag"><rect width="3" height="2" fill="#AA151B"/><rect y=".5" width="3" height="1" fill="#F1BF00"/></svg></div>
      <h1>Example dancer</h1>
      <p class="city"><span>London</span></p>
    </div>
    <div id="cards" style="display:contents"></div>
    <hr class="join-rule"><div class="glow join"><div class="big"><b>Do you dance, teach or DJ?</b><a href="#" onclick="return false">Create your profile</a></div></div>
  </div>
  <p class="note dan">WhatsApp shows only when the dancer switched it on. Signed-in people see "Do you teach or DJ?" in that box; it is hidden if they already have both. Email and phone stay private.</p>
</div>
<script>
const q=s=>document.querySelectorAll(s);
const go='<span class="go"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 6 6 6-6 6"/></svg></span>';
const row=(l,v)=>'<div class="r"><span class="lab">'+l+'</span><span class="val">'+v+'</span></div>';
const link=(l,v,x)=>'<a class="r '+(x||'')+'" href="#" onclick="return false"><span class="lab">'+l+'</span><span class="val">'+v+'</span>'+go+'</a>';
const box=(t,inner)=>'<div class="card"><h2>'+t+'</h2>'+inner+'</div>';
const mid=(t,inner)=>'<div class="r col"><span class="mid">'+t+'</span>'+inner+'</div>';
function cards(){
  const v=state.v;
  if(v==='load') return '<div class="sk" style="height:52px"></div><div class="sk" style="height:220px"></div><div class="sk" style="height:110px"></div>';
  if(v==='loaderr') return '<div class="card nf" role="alert"><h2>This page did not load</h2><p>Check your connection and try again.</p><a class="cta" href="#" onclick="return false">Try again</a></div>';
  if(v==='missing') return '<div class="card nf"><h2>We could not find this dancer</h2><p>The page may have moved or been removed.</p><a class="cta" href="#" onclick="return false">See all dancers</a></div>';
  if(v==='empty') return box('Dancer','<p class="empty">No dancing details added yet.</p>');
  const roles='<div class="roles"><span class="on">Dancer</span><span>Teacher</span><span>DJ</span></div>';
  const styles=mid('Styles','<div>'+[['Bachata','Sensual, Moderna'],['Salsa','On1'],['Other','Zouk']].map(([g,x])=>'<div class="fam"><em>'+g+'</em><span>'+x+'</span></div>').join('')+'</div>');
  const cup='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 20h8"/></svg>';
  const awards=['Example social award, 2025','Example Jack and Jill finalist','Example team show'].map(x=>'<div class="r one">'+cup+'<span class="val">'+x+'</span></div>').join('');
  const two='<div class="two"><div><span class="lab">Dances as</span><b>Follower</b></div><div><span class="lab">Years dancing</span><b>5</b></div></div>';
  const partner=box('Looking for a dance partner',row('Role','Leader')+row('Level','Improver')+row('Experience','1 to 3 years')+row('Goals','Socials')+row('Message','I would like to practise on weekends. (example)'));
  const dancer=box('Dancer',row('Years dancing','5')+row('Dances as','Follower')+row('Favourite songs','Example song'))+box('Styles',styles.replace('<span class="mid">Styles</span>',''))+box('Achievements',awards);
  const short='I love social dancing. I go out most Fridays and I am always happy to dance with beginners. (example)';
  const long=short+' '+'I started at a beginners class in London and now I go to classes twice a week. I like slow songs and fast songs. Come and say hello at the next social, even if it is your first time. I also travel to festivals when I can and I am happy to share tips.';
  const bio=v==='long'?'<p class="bio'+(state.open?'':' clamp')+'">'+long+'</p><button class="more" type="button">'+(state.open?'Show less':'Read more')+'</button>':'<p class="bio">'+short+'</p>';
  const rows=row('Roots','Spain')+row('Languages','English, Spanish')+link('Instagram','@example.dancer')+link('Website','example.com')+link('WhatsApp','+44 7700 900123','extra')+link('Facebook','example.dancer','extra');
  return roles+dancer+(v==='nobio'?'':box('About me',bio))+partner+box('Details',rows);
}
function tcards(){
  const t=state.t;
  if(t==='tload') return '<div class="sk" style="height:52px"></div><div class="sk" style="height:110px"></div><div class="sk" style="height:220px"></div>';
  if(t==='tmissing') return '<div class="card nf"><h2>We could not find this teacher</h2><p>The page may have moved or been removed.</p><a class="cta" href="#" onclick="return false">See all teachers</a></div>';
  const roles='<div class="roles"><span>Dancer</span><span class="on">Teacher</span><span>DJ</span></div>';
  const bio=box('About me','<p class="bio">I teach beginners and improvers every week. Come on your own, we swap partners. (example)</p>');
  const rows=box('Details',row('Roots','Spain')+row('Languages','English, Spanish')+link('Instagram','@example.teacher')+link('Website','example.com'));
  if(t==='tempty') return roles+box('Teacher','<p class="empty">Styles, levels and years teaching not filled in yet.</p>');
  const fam=box('Styles','<div style="padding-bottom:10px">'+[['Bachata','Sensual, Moderna'],['Salsa','On1']].map(([g,x])=>'<div class="fam"><em>'+g+'</em><span>'+x+'</span></div>').join('')+'</div>');
  const cls=[['DEC','18','Example Beginners Class','19:00','Example Studio'],['DEC','23','Example Improvers Class','20:15','Example Studio'],['JAN','8','Example Sensual Workshop','18:30','Example Hall']]
    .map(([m,d,n,h,w])=>'<a class="r cls" href="#" onclick="return false"><span class="date"><small>'+m+'</small>'+d+'</span><span class="val">'+n+'<small>'+h+' &middot; '+w+'</small></span>'+go+'</a>').join('');
  const next=box('Next classes',t==='noclass'?'<p class="empty">No classes coming up</p>':t==='terr'?'<p class="empty" role="status">Classes could not load.</p>':cls);
  return roles+box('Teacher',row('Years teaching','3'))+fam+bio+next+rows;
}
function dcards(){
  const d=state.d;
  if(d==='dload') return '<div class="sk" style="height:52px"></div><div class="sk" style="height:160px"></div><div class="sk" style="height:220px"></div>';
  if(d==='dmissing') return '<div class="card nf"><h2>We could not find this DJ</h2><p>The page may have moved or been removed.</p><a class="cta" href="#" onclick="return false">See all DJs</a></div>';
  const roles='<div class="roles"><span>Dancer</span><span>Teacher</span><span class="on">DJ</span></div>';
  if(d==='dempty') return roles+box('DJ','<p class="empty">No DJ details or events added yet.</p>');
  const gigs=[['DEC','19','Example Friday Social','21:00','Example Club'],['DEC','31','Example New Year Party','20:00','Example Hall'],['JAN','10','Example Saturday Social','21:30','Example Club']]
    .map(([m,n,t,h,w])=>'<a class="r cls" href="#" onclick="return false"><span class="date"><small>'+m+'</small>'+n+'</span><span class="val">'+t+'<small>'+h+' &middot; '+w+'</small></span>'+go+'</a>').join('');
  const head=box('DJ',row('Genres','Bachata, Salsa, Kizomba')+row('Events coming up',d==='nogig'?'0':'5'));
  const next=box('Next events',d==='nogig'?'<p class="empty">No events coming up</p>':d==='derr'?'<p class="empty" role="status">Events could not load.</p>':gigs);
  const bio=box('About me','<p class="bio">I play bachata and salsa at socials in London. Requests are welcome. (example)</p>');
  const rows=box('Details',row('Roots','Spain')+row('Languages','English, Spanish')+link('Instagram','@example.dj')+link('Website','example.com'));
  return roles+head+bio+next+rows;
}
const state={v:'visitor',open:false,page:'dancer',t:'full',d:'full'};
function draw(){
  const p=document.getElementById('phone');
  const teacher=state.page==='teacher', dj=state.page==='dj';
  q('.tea').forEach(e=>e.classList.toggle('hide',!teacher));
  q('.djs').forEach(e=>e.classList.toggle('hide',!dj));
  q('.dan').forEach(e=>e.classList.toggle('hide',teacher||dj));
  p.querySelector('h1').textContent=teacher?'Example teacher':dj?'Example DJ':state.v==='noname'?'Dancer':'Example dancer';
  p.querySelector('.av').textContent=!teacher&&!dj&&state.v==='noname'?'DA':'EX';
  p.querySelector('.city span').innerHTML=dj?'Example person<br>London':'London';
  if(teacher||dj){
    document.getElementById('cards').innerHTML=teacher?tcards():dcards();
    const k=teacher?state.t:state.d;
    const load=/^[td]load$/.test(k), missing=/^[td]missing$/.test(k);
    p.querySelector('.flagimg').classList.toggle('hide',load||missing||/^[td]empty$/.test(k));
    p.querySelector('.city').classList.remove('hide');
    p.querySelector('.top').classList.toggle('hide',load||missing);
    p.querySelector('.status').classList.add('hide');
    p.querySelector('[data-f=share]').classList.toggle('hide',missing);
    p.querySelector('.copybox').classList.add('hide');
    joinBox(/^[td]signed$/.test(k),load||missing);
    return;
  }
  document.getElementById('cards').innerHTML=cards();
  p.querySelector('.flagimg').classList.toggle('hide',state.v==='empty'||state.v==='load'||state.v==='loaderr'||state.v==='missing');
  p.querySelector('.city').classList.toggle('hide',state.v==='empty');
  p.querySelector('.top').classList.toggle('hide',state.v==='load'||state.v==='loaderr'||state.v==='missing');
  p.querySelector('[data-f=share]').classList.toggle('hide',state.v==='missing');
  p.querySelector('.copybox').classList.toggle('hide',state.v!=='copy');
  const m=p.querySelector('.more'); if(m) m.onclick=()=>{state.open=!state.open;draw()};
  document.querySelectorAll('.extra').forEach(e=>e.classList.toggle('hide',state.v==='private'));
  joinBox(state.v==='signed',state.v==='load'||state.v==='loaderr'||state.v==='missing');
}
function joinBox(signed,off){
  document.querySelector('.join b').textContent=signed?'Do you teach or DJ?':'Do you dance, teach or DJ?';
  document.querySelector('.join a').textContent=signed?'Add your profile':'Create your profile';
  document.querySelectorAll('.join,.join-rule').forEach(e=>e.classList.toggle('hide',off));
}
const press=(sel,key,attr)=>q(sel).forEach(b=>b.onclick=()=>{
  q(sel).forEach(x=>x.setAttribute('aria-pressed',x===b));
  state[key]=b.dataset[attr];draw();
});
press('.dan button','v','v');press('.tea button','t','t');press('.djs button','d','d');press('.pg button','page','p');
document.querySelector('[data-f=share]').onclick=()=>q('.status')[0].classList.remove('hide');
draw();
</script>

<!-- Reference file. Workers: the brief holds the "Inventory first" step (INVENTORY.md in the PR body, with a coverage count). -->
