# Approved mockup (owner 2027-01-01): who needs what, job 3a

The code below is the mockup file, unchanged.

```html
<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Finish-profile reminder: tap it through</title>
<style>
*{box-sizing:border-box}
body{margin:0;padding:8px;overflow-x:hidden;background:#e9ecf1;color:#0f172a;font:15px/1.4 system-ui,-apple-system,"Segoe UI",Arial,sans-serif}
button{font:inherit;cursor:pointer;color:inherit}
button:disabled{opacity:.55;cursor:default}
[hidden]{display:none!important}
.demo{max-width:390px;margin:0 auto 8px;font-size:12px;color:#475569}
.demo div{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 0}
.demo button{border:1px solid #94a3b8;border-radius:99px;background:#fff;padding:6px 11px;min-height:34px;font-size:12px}
.demo button.on{background:#0f172a;border-color:#0f172a;color:#fff}
.phone{max-width:390px;margin:0 auto;border:2px solid #0f172a;border-radius:26px;overflow:hidden;background:#fff;overflow-wrap:anywhere}

/* admin: light, slate */
.adm{background:#f1f5f9;font-size:14px;padding-bottom:4px}
.bar{background:#fff;border-bottom:1px solid #e2e8f0;padding:12px 14px;font-weight:700;display:flex;justify-content:space-between}
.bar span{color:#64748b;font-weight:400}
.stuck{margin:10px 10px 0;padding:10px;border:1px dashed #94a3b8;border-radius:10px;color:#64748b;font-size:12px}
.tabs{display:flex;flex-wrap:wrap;gap:0 4px;background:#fff;border-bottom:1px solid #e2e8f0;padding:0 8px;margin-top:10px}
.tabs button{border:0;border-bottom:2px solid transparent;background:none;padding:12px 6px;font-size:13px;color:#64748b}
.tabs button.on{color:#0f172a;font-weight:700;border-bottom-color:#0f172a}
.head{padding:14px}
.big{font-size:26px;font-weight:800;line-height:1.1}
.sub{color:#475569;margin-top:2px}
.sec{padding:10px 14px 6px;font-size:12px;font-weight:700;letter-spacing:.04em;color:#475569}
.row{background:#fff;border:1px solid #e2e8f0;border-radius:12px;margin:0 10px 8px;padding:12px}
.quiet .row{background:#f8fafc}
.nm{font-weight:700;font-size:15px}
.jn{color:#64748b;font-size:13px}
.ms{margin:4px 0 0;color:#334155}
.act{margin-top:10px}
.go,.ghost{display:block;width:100%;min-height:46px;border-radius:10px;font-weight:700;font-size:15px}
.go{border:0;background:#2563eb;color:#fff}
.ghost{border:1px solid #cbd5e1;background:#fff}
.link{background:none;border:0;padding:8px 0 0;color:#2563eb;font-weight:600;min-height:44px}
.ask{border:2px solid #2563eb;border-radius:10px;padding:12px;background:#eff6ff}
.ask p{margin:0;font-weight:800;font-size:16px}
.ask small{display:block;color:#475569;margin:2px 0 10px}
.two{display:flex;gap:8px}
.two>*{flex:1}
.word{font-weight:600;color:#475569}
.ok{color:#15803d}
.warn{background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:10px;color:#78350f;margin-bottom:8px;font-weight:600}
.more{margin:6px 10px 16px}
.state{padding:28px 18px;text-align:center;color:#475569}
.state .ghost{margin-top:12px;color:#0f172a}
.close{margin:10px}
.close .ghost{width:calc(100% - 0px)}

/* email: dancer colours */
.subj{padding:12px 14px;border-bottom:1px solid #e5e7eb;font-size:13px;color:#475569;background:#fff}
.subj small{display:block;font-size:11px;letter-spacing:.06em;color:#94a3b8;font-weight:700}
.subj b{display:block;color:#111;font-size:17px;line-height:1.25;margin:1px 0 3px}
.em{color:#1a1713;font-family:Arial,Helvetica,sans-serif;background:#f2eadb}
.band{background:#1a1713;color:#fffaf0;padding:16px 18px 22px}
.brand{font-weight:800;font-size:12px;letter-spacing:2px;opacity:.75}
.count{display:flex;align-items:center;gap:14px;margin-top:14px}
.count .n{flex:none;font-weight:900;font-size:138px;line-height:.82;color:#FA7B22;letter-spacing:-4px}
.count .w{min-width:0;font-weight:900;font-size:34px;line-height:.98;text-transform:uppercase;letter-spacing:-.5px}
.band .then{margin:16px 0 0;font-size:17px;line-height:1.35}
.in{padding:16px 14px 0}
.tiles{display:flex;gap:10px}
.tile:disabled{opacity:1}
.tile{flex:1;min-width:0;background:#fffaf0;border:1px solid #cdbfa6;border-radius:16px;padding:16px 8px;text-align:center}
.tile small{display:block;font-size:11px;font-weight:800;letter-spacing:1.5px;color:#7a7166;margin-bottom:4px}
.tile b{display:block;font-size:17px;font-weight:900;line-height:1.15}
.in p{margin:16px 0 0;font-size:16px;line-height:1.45;text-align:center}
.btn2{display:block;width:100%;margin:18px 0 0;padding:17px;background:#FA7B22;color:#1a1713;border:0;border-radius:14px;font-weight:900;font-size:19px}
.in .signin{margin-top:12px;font-size:14px;color:#5c544a}
.in .foot{margin:0;padding:16px 6px 22px;font-size:12px;line-height:1.5;color:#7a7166}
.foot button{background:none;border:0;padding:6px 2px;color:#7a7166;text-decoration:underline;font-size:12px}

/* member site */
.site{background:#f2eadb;color:#1a1713;min-height:420px;font-family:Arial,Helvetica,sans-serif}
.site-bar{background:#1a1713;color:#fffaf0;padding:14px;font-weight:900;letter-spacing:1px;font-size:13px}
.poster{background:#FA7B22;padding:22px 18px;font-weight:900;font-size:40px;line-height:.98;text-transform:uppercase}
.pad{padding:18px}
.pad p{margin:0 0 14px;font-size:16px}
.line{display:block;width:100%;min-height:52px;border:2px solid #1a1713;border-radius:10px;background:#fffaf0;font-weight:900;font-size:17px;box-shadow:4px 4px 0 #1a1713}
.err{border:2px solid #b91c1c;color:#b91c1c;border-radius:10px;padding:10px;margin-bottom:14px;font-weight:700}
.stand{border:2px dashed #7a7166;border-radius:12px;padding:12px;margin-bottom:14px;font-size:13px;color:#5c544a}
</style>
</head>
<body>
<div class="demo" data-demo>Example people, not real members. These grey buttons are only for this drawing.
  <div id="who">
    <button type="button" data-view="list" class="on">Helper's list</button>
    <button type="button" data-view="mail">Member's email</button>
    <button type="button" data-view="stop">Member's stop page</button>
  </div>
  <div id="kinds"></div>
</div>
<div class="phone" id="phone"></div>
<script>
const $ = s => document.querySelector(s);
const LABEL = {photo:'photo',first:'first name',city:'city',role:'lead or follow',nat:'nationality',year:'start year',partner:'dance partner',wa:'WhatsApp'};
const TILE = {photo:'A photo',first:'Your first name',city:'Your city',role:'Lead or follow',nat:'Your nationality',year:'Year you started',partner:'Dance partner?',wa:'Your WhatsApp number'};
const P = (id,name,joined,miss,s='ready') => ({id,name,joined,miss:miss.split(' '),s});
const fresh = () => [
  P(1,'Maya Okafor','29 Dec','photo city'),
  P(2,'Daniel Kowalski','27 Dec','partner','unsure'),
  P(3,'sam.dancer@example.com','22 Dec','photo first city nat year'),
  P(4,'Aisha Bello','18 Dec','nat partner'),
  P(5,'Leo Marsh','16 Dec','nat year partner'),
  P(6,'Chloe Martin','26 Dec','year','sent'),
  P(7,'Rafael Costa','20 Dec','photo nat','auto'),
  P(8,'Hannah Lee','30 Dec','photo city role','coming'),
  P(9,'Omar Haddad','12 Dec','partner wa','stopped')
];
let people, left, view='list', kind='normal', tab=0, more=false, preview=null, mailer=0, step='mail', stop='ask', tries={};
const reset = () => { people=fresh(); left=117; more=false; preview=null; tries={3:0}; };
reset();

const first = p => p.name.includes('@') ? '' : p.name.split(' ')[0];
const missing = p => 'Missing: ' + p.miss.map(k=>LABEL[k]).join(', ');
const DONE = {sent:'<span class="word ok">&#10003; Email sent 31 Dec</span>',auto:'<span class="word">Automatic email sent 28 Dec</span>',coming:'<span class="word">Automatic email coming</span>',stopped:'<span class="word">Asked us to stop</span>'};

function row(p){
  const read = `<button class="link" type="button" data-read="${p.id}">Read the email</button>`;
  let act;
  if (DONE[p.s]) act = DONE[p.s];
  else if (p.s==='ask') act = `<div class="ask"><p>Send to ${first(p)||p.name}?</p><small>One email. It cannot be taken back.</small><div class="two"><button class="ghost" type="button" data-no="${p.id}">Cancel</button><button class="go" type="button" data-yes="${p.id}">Send</button></div></div>${read}`;
  else if (p.s==='sending') act = '<button class="go" type="button" disabled>Sending&hellip;</button>';
  else if (p.s==='unsure') act = `<div class="warn">We are not sure it went. Try again: they will not get it twice.</div><button class="go" type="button" data-again="${p.id}">Try again</button>${read}`;
  else if (p.s==='failed') act = `<div class="warn">The email was not sent.</div><button class="go" type="button" data-again="${p.id}">Try again</button>${read}`;
  else act = `<button class="go" type="button" data-send="${p.id}">Send email</button>${read}`;
  return `<div class="row" data-row="${p.id}"><div class="nm">${p.name}</div><div class="jn">Joined ${p.joined}</div><div class="ms">${missing(p)}</div><div class="act">${act}</div></div>`;
}

function listView(){
  const tabs = ['Who needs what','Missing fields','Possible duplicates'].map((t,i)=>`<button type="button" data-tab="${i}" class="${i===tab?'on':''}">${t}</button>`).join('');
  const top = `<div class="adm"><div class="bar">Needs attention <span>Admin</span></div><div class="stuck">Stuck deletions stay here, as today.</div><div class="tabs">${tabs}</div>`;
  if (tab) return top + '<div class="state">This tab stays as it is today.</div></div>';
  if (kind==='loading') return top + '<div class="state">Loading&hellip;</div></div>';
  if (kind==='error') return top + '<div class="state">The list did not load. Check your signal.<button class="ghost" type="button" data-retry>Try again</button></div></div>';
  if (kind==='empty') return top + '<div class="state">Every member has finished their profile. Nothing to do here.</div></div>';
  /* rows keep their place when sent, so the next person does not jump under a thumb */
  const main = people.filter(p=>p.id<6 || p.id>9), quiet = people.filter(p=>p.id>=6 && p.id<=9).sort((a,b)=>parseInt(b.joined)-parseInt(a.joined));
  return top + `<div class="head"><div class="big">${left} still to email</div><div class="sub">You can send each person one email.</div></div>
    <div class="sec">STILL TO EMAIL</div>${main.map(row).join('')}
    <div class="more"><button class="ghost" type="button" data-more>Show 50 more</button></div>
    <div class="sec">NOTHING TO DO FOR THESE</div><div class="quiet">${quiet.map(row).join('')}</div></div>`;
}

function email(p, live){
  const n = p.miss.length, few = n>3, f = first(p);
  const head = few ? 'A few details left' : n===1 ? '1 answer left' : n+' answers left';
  const tiles = few ? [...(p.miss.includes('photo')?['A photo']:[]),'A few details'] : p.miss.map(k=>TILE[k]);
  const going = p.miss.some(k=>['photo','first','city','role'].includes(k));
  const says = [few?'':'It takes about a minute.', going?'Then you can tap Going on events.':''].join(' ').trim();
  const words = few ? `a few<br>details<br>left${f?',<br>'+f:''}` : `answer${n===1?'':'s'}<br>left${f?',<br>'+f:''}`;
  const dis = live ? '' : 'disabled';
  return `<div class="subj"><small>SUBJECT</small><b>${f?f+', '+head.charAt(0).toLowerCase()+head.slice(1):head}</b>Bachata Calendar</div>
  <div class="em"><div class="band"><div class="brand">BACHATA CALENDAR</div><div class="count">${few?'':`<div class="n">${n}</div>`}<div class="w">${words}</div></div><p class="then">Then your dancer profile is finished.</p></div>
  <div class="in"><div class="tiles">${tiles.map((t,i)=>`<button type="button" data-finish ${dis} class="tile">${few?'':`<small>ANSWER ${i+1}</small>`}<b>${t}</b></button>`).join('')}</div>
  ${says?`<p>${says}</p>`:''}<button class="btn2" type="button" data-finish ${dis}>Finish my profile</button>
  <p class="signin">Sign in with this email address.</p>
  <p class="foot">About your Bachata Calendar profile. <button type="button" data-unsub ${dis}>Stop profile reminders</button></p></div></div>`;
}

const SAMPLES = [{name:'Maya Okafor',miss:['photo','city']},{name:'Daniel Kowalski',miss:['partner']},{name:'Leo Marsh',miss:['nat','year','partner']},{name:'sam.dancer@example.com',miss:['photo','first','city','nat','year']}];

function mailView(){
  const p = SAMPLES[mailer>3?0:mailer];
  const addr = p.name.includes('@') ? p.name : first(p).toLowerCase()+'@example.com';
  const site = body => `<div class="site"><div class="site-bar">BACHATA CALENDAR</div>${body}</div>`;
  if (step==='signin') return site('<div class="pad"><div class="stand">Today&rsquo;s sign-in screen. It is not changing.</div><p>Sign in with the email address we wrote to: <b>'+addr+'</b></p><button class="line" type="button" data-step="'+(mailer===4?'done':'asks')+'">Continue</button></div>');
  if (step==='asks') return site(`<div class="pad"><div class="stand">Today&rsquo;s profile screens, not redrawn. Only these are asked: ${p.miss.map(k=>LABEL[k]).join(', ')}.</div><button class="line" type="button" data-step="done">Answers given</button></div>`);
  if (step==='done') return site('<div class="pad"><div class="stand">Today&rsquo;s Home screen. It is not changing.</div></div>');
  return email(p, true);
}

function stopView(){
  let body;
  if (kind==='loading') body = '<div class="pad"><p>Loading&hellip;</p></div>';
  else if (kind==='invalid') body = '<div class="pad"><p><b>This link does not work</b></p><p>Use Unsubscribe in your email app, next to our name.</p></div>';
  else if (stop==='done') body = '<div class="pad"><p><b>Stopped</b></p><p>You will get no more profile reminders. Ticket emails and sign-in emails still arrive.</p></div>';
  else body = `<div class="poster">Stop<br>reminders?</div><div class="pad"><p>We emailed you about your dancer profile.</p>${stop==='failed'?'<div class="err">That did not work. Check your connection and try again.</div>':''}<button class="line" type="button" data-stopnow ${stop==='saving'?'disabled':''}>Stop profile reminders</button><p style="font-size:14px;text-align:center;margin-top:14px">Ticket emails and sign-in emails still arrive.</p></div>`;
  return `<div class="site"><div class="site-bar">BACHATA CALENDAR</div>${body}</div>`;
}

function kinds(){
  const set = view==='list' ? [['normal','Normal'],['loading','Loading'],['error','Load failed'],['empty','Nobody left'],['again','Start again']]
    : view==='mail' ? [['m0','2 missing'],['m1','1 missing'],['m2','3 missing'],['m3','Many missing'],['m4','Already finished']]
    : [['normal','Normal'],['loading','Loading'],['nosignal','No signal'],['invalid','Bad link']];
  $('#kinds').innerHTML = set.map(([k,t])=>`<button type="button" data-kind="${k}" class="${(view==='mail'?'m'+mailer:kind)===k?'on':''}">${t}</button>`).join('');
}

function draw(){
  document.querySelectorAll('#who button').forEach(b=>b.classList.toggle('on',b.dataset.view===view));
  kinds();
  $('#phone').innerHTML = view==='list'
    ? (preview ? `<div class="close"><button class="ghost" type="button" data-back>&larr; Back to the list</button></div>${email(preview,false)}<div class="close"><button class="ghost" type="button" data-back>&larr; Back to the list</button></div>` : listView())
    : view==='mail' ? mailView() : stopView();
}

let listAt = 0;
function send(p, result){
  p.s='sending'; draw();
  setTimeout(()=>{ p.s=result; if(result==='sent') left--; draw(); }, 200);
}

document.addEventListener('click', e=>{
  const b = e.target.closest('button'); if(!b || b.disabled) return;
  const d = b.dataset, who = id => people.find(p=>p.id===+id);
  if (d.view) { view=d.view; kind='normal'; step='mail'; stop='ask'; preview=null; tab=0; }
  else if (d.kind) {
    if (d.kind==='again') { reset(); kind='normal'; tab=0; }
    else if (/^m\d/.test(d.kind)) { mailer=+d.kind[1]; step='mail'; }
    else { kind=d.kind; preview=null; tab=0; stop='ask'; }
  }
  else if (d.tab) tab=+d.tab;
  else if ('retry' in d) kind='normal';
  else if (d.send) {
    const sel=`[data-row="${d.send}"]`, y=$(sel).getBoundingClientRect().top;
    people.forEach(p=>{ if(p.s==='ask') p.s='ready'; }); who(d.send).s='ask'; draw(); const yes=$(sel+' [data-yes]'); yes.disabled=true; setTimeout(()=>{ yes.disabled=false; },250);
    return scrollBy(0,$(sel).getBoundingClientRect().top-y);
  }
  else if (d.no) who(d.no).s='ready';
  else if (d.yes) { const p=who(d.yes); return send(p, p.id===3 && !tries[3]++ ? 'failed' : 'sent'); }
  else if (d.again) return send(who(d.again), 'sent');
  else if (d.read) { listAt=scrollY; preview=who(d.read); draw(); return scrollTo(0,0); }
  else if ('back' in d) { preview=null; draw(); return scrollTo(0,listAt); }
  else if ('more' in d) { if(!more) people.push(P(10,'Nadia Rahman','9 Dec','city'), P(11,'Ben Carter','7 Dec','nat year')); more=true; }
  else if ('finish' in d) step = 'signin';
  else if ('unsub' in d) { view='stop'; kind='normal'; stop='ask'; }
  else if (d.step) step=d.step;
  else if ('stopnow' in d) {
    stop='saving'; draw();
    return void setTimeout(()=>{ stop = kind==='nosignal' ? 'failed' : 'done'; draw(); }, 200);
  }
  draw();
});
draw();
</script>
</body>
</html>
```
