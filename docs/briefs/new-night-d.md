# New event page: part D, price, flyer and video sheets

Size: 5 files, 400 lines
Repo 123constante/bachata-website, base main. Flag `organiserMatchCreate` (already exists) stays off.

## Design (frozen mockup, 390x844, px exact)
On this brief branch: `docs/briefs/new-night/sheet-price.json`, `docs/briefs/new-night/sheet-flyer.json`, `docs/briefs/new-night/sheet-video.json` (every element: box, font, colour, border, radius, padding, margin, gap). Read with `git show origin/brief/new-night-d:docs/briefs/new-night/<name>.json`. Build from these values, not from a description.

## Inventory first
BEFORE building, write INVENTORY.md (in the PR body, not a sixth file): every field, state and option of these sheets from the admin app, the current Website and the public event page, each with file:line, GAPs listed. End with a coverage count.

## Files (all under src/modules/organiser/p3/new/)
1. New `sheetsD.tsx`: Tickets sheet (orange hero "Set my price" + rows; web link saves the ticket url; door/free set `payment_methods`; "Set my price" opens today's existing sell flow or sheet: NO new money code, no Stripe calls), Flyer sheet (cover via the existing `lib/uploadToR2`, same hold-in-draft rule as CreateStepsV2), Video sheet (upload with the 50 MB cap, or YouTube/Vimeo link).
2. New `sheetsD.css`, every rule scoped.
3. `newNightSheets.tsx`: register the three ids (check SheetId names in NewNightPage).
4. `model.ts`: only if needed, add `videoUrls` to CreateDraft and to the create payload `default_video_urls` (already an allowed key). Additive only.
5. New `__tests__/newNightSheetsD.test.tsx`.

## Rules
A sheet edits a local copy. Done writes the draft (existing save sends it). Close discards. Unchanged = just close. Typed input is never lost on a failed save. HTML entities in JSX. Font stack says "Inter Variable". px sizes. 44px minimum tap targets. Do not touch density-excluded files or ui/dialog.tsx. Do not edit a file outside the list. In newNightSheets.tsx add only your import and your own case line(s) under the comment line, plus your title in TITLE: other workers add theirs in parallel. PR body from the template; both body check scripts exit 0.

## Mockup source (behaviour only; CSS comes from the spec json)
```js
const newTickets=()=>({link:'',door:false,free:false,online:false,types:[{name:'',price:'',qty:''}],more:false,early:false,ep:'',ec:'',open:'',close:'',code:'',off:''});
const getWords=v=>{if(String(v).trim()==='')return'Type your price. 0 is free.';const p=parseFloat(v);return p>0?'You get about £'+Math.max(0,p-p*.015-.2).toFixed(2)+' per ticket. No booking fee.':'Free ticket. Nothing to pay.'};
let PAY='none';
const EVLIVE=false;
const PAYL5='Takes about 5 minutes. Your ticket is saved meanwhile.';
const PAYW={none:['Connect payments to sell this',PAYL5],started:['Finish connecting payments',PAYL5],waiting:['Stripe is checking your details','Stripe is still checking your details. Paid tickets can go on sale as soon as it is done.']};
  const ty=(t,i,k,l,more)=>'<label>'+l+'<input data-ty="'+i+'.'+k+'" '+(more||'')+' value="'+esc(t[k])+'"></label>';
  const back='<button class="link" data-tv="start">‹ Back</button>';
  const warn=t=>err?'<p class="why" role="alert" style="color:var(--red)">'+t+'</p>':'';
  const row=(v,l,on)=>'<button data-tv="'+v+'">'+l+'<span>'+(on?'✓':'›')+'</span></button>';
  if(view==='sell'){
    const t=p.types[0];
    let h='<p class="tk-q">What does a ticket cost?</p><label class="tk-price">£<input id="price" data-ty="0.price" inputmode="decimal" placeholder="0" aria-label="Ticket price in pounds" value="'+esc(t.price)+'"></label><div class="tk-get" id="get">'+getWords(t.price)+'</div><p class="tk-q">How many can you sell?</p><div class="tk-nums">'+['30','50','100','200'].map(n=>'<button data-q="'+n+'" aria-pressed="'+(t.qty===n)+'">'+n+'</button>').join('')+'</div>'+warn('Type your price first.')+payBlock(p);
    if(stripe&&PAY==='none')h+='<p class="why" style="text-align:center">Stripe takes its card fee.</p>';
    h+='<button class="ghost" data-x="more" aria-expanded="'+p.more+'">'+(p.more?'Less':'More: ticket types, early bird, dates, codes')+'</button>';
    if(p.more)h+='<div class="box">'+ty(t,0,'name','Ticket name','placeholder="For example Class and party"')+ty(t,0,'qty','How many','inputmode="numeric"')+'</div>'+p.types.slice(1).map((x,i)=>'<div class="box">'+ty(x,i+1,'name','Ticket name')+'<div class="two">'+ty(x,i+1,'price','Price (£)','inputmode="decimal"')+ty(x,i+1,'qty','How many','inputmode="numeric"')+'</div></div>').join('')+'<button class="add" data-x="addtype">+ Add a ticket</button><div class="box">'+tick('early','Cheaper early tickets')+(p.early?'<div class="two">'+inp('ep','Early bird price (£)','inputmode="decimal"')+inp('ec','How many at this price','inputmode="numeric"')+'</div>':'')+inp('open','Sales open','type="datetime-local"')+inp('close','Sales close','type="datetime-local"')+'<div class="two">'+inp('code','Promo code')+inp('off','Money off (£ or %)')+'</div></div>';
    return h+back;
  }
  if(view==='web')return'<label>Ticket link<input data-tk="link" type="url" placeholder="Paste your ticket page" value="'+esc(p.link)+'"></label>'+warn('Paste your link first.')+'<div class="tk-nudge">'+(taps?'Example: 12 dancers tapped your ticket link last month and left to buy.':'Sell here with no booking fee.')+'<button class="main tk-go" data-tv="sell">Sell here instead</button></div><button class="ghost" data-x="tklink">Save my link</button>'+back;
  if(view==='door'||view==='free')return'<div class="tk-get">'+(p[view]?'Saved. Dancers see: '+(view==='door'?'Pay at the door.':'Free entry.'):'Taken off.')+'</div>'+(p[view]?'<button class="quiet" data-off="'+view+'">Take it off</button>':'')+back;
  const card=p.online
    ?'<span class="tk-tag">'+(p.held&&PAY?'Not on sale':'On sale')+'</span><b>'+(p.held&&PAY?'Saved':'Selling here')+'</b><ul class="tk-ticks">'+p.types.map(t=>'<li>'+esc(t.name||'Ticket')+', £'+esc(t.price||'0')+'</li>').join('')+'</ul><button class="main tk-go" data-tv="sell">Change tickets</button>'
    :'<span class="tk-tag">Best for you</span><b>Sell tickets here</b><ul class="tk-ticks"><li>No booking fee</li><li>Money goes to your own Stripe</li><li>Buyer list and door check-in</li></ul><button class="main tk-go" data-tv="sell">Set my price</button>';
  return'<div class="tk-hero">'+card+'</div><div class="tk-rows">'+row('web','I use another website',p.link.trim())+row('door','Pay at the door',p.door)+row('free','Free entry',p.free)+'</div>';
}
const hasVideo=()=>n.video||n.pics.some(p=>p.video);
function videoSheet(){
  sheet('Video',hasVideo()
function pictures(){
  const i=draft.sel,p=i==null?null:n.pics[i];
  const back='<button class="ghost" data-x="pback">Back to all pictures</button>';
  if(draft.adding)return sheet('Add',`<button class="main" data-x="addphoto">Photos from your phone</button><label>Or paste a video link<input id="video" type="url"></label><button class="ghost" data-x="addvideo">Add the video</button>${draft.err?'<p class="why" style="color:var(--red)">Add a picture first. A video cannot be the main one.</p>':''}${back}`);
  if(p)return sheet(i===0?'Main picture':p.video?'Video':'Photo',`<div class="preview" style="background:${art(p)}">${p.video?'▶':''}</div>${i===0?'<p class="why" style="text-align:center">Dancers see this one first.</p>':`<button class="main" data-x="pmain" ${p.video?'disabled':''}>★ Make it the main picture</button>${p.video?'<p class="why" style="text-align:center">A video cannot be the main picture.</p>':''}`}<div class="two"><button class="ghost" data-x="pleft" ${can(i,i-1)?'':'disabled'}>← Move earlier</button><button class="ghost" data-x="pright" ${can(i,i+1)?'':'disabled'}>Move later →</button></div><button class="quiet" data-x="premove">Remove</button>${back}`);
  sheet('Flyer and photos',`<p class="why">${n.pics.length?'Tap a picture to move it, remove it or make it the main one.':'Start with your flyer.'}</p><div class="pics">${n.pics.map((p,k)=>`<button data-pic="${k}" style="background:${art(p)}" aria-label="${k?p.video?'Video':'Photo '+(k+1):'Main picture'}">${p.video?'▶':''}${k?'':'<span class="badge">★ Main</span>'}</button>`).join('')}<button class="addtile" data-x="addpic">+ Add</button></div><button class="main" data-x="close">Done</button>`);
}
// form() and click branches:
function form(){
  if(draft.who)return picker();
  const f=draft.f,top=$('sheet').scrollTop;
  if(f==='name')sheet('Name',`<input id="name" data-in="v" aria-label="What is your event called?" placeholder="Name your event" value="${esc(draft.v)}" maxlength="120" style="font-size:27px;font-weight:800;min-height:80px;text-align:center">${n.repeat==='Every week'&&n.date?`<p class="why">The name is the same for every ${weekday(n.date)}.</p>`:''}${done}`);
  else if(f==='date')sheet('When',`${chips(REPEATS,draft.repeat,'rep')}<label>${draft.repeat==='One event'?'Date':'First date'}<input id="date" data-in="v" type="date" value="${draft.v}" style="font-size:24px;font-weight:800;min-height:80px;text-align:center"></label><div id="monthly" style="display:contents">${monthlyPick()}</div>${done}`);
  else if(f==='music')sheet('Music',`<div class="sq" style="grid-template-columns:1fr 1fr">${['Bachata','Sensual','Dominican','Salsa','Kizomba'].map(m=>`<button data-fm="${m}" aria-pressed="${draft.v.includes(m)}">${m}</button>`).join('')}</div>${done}`);
  else if(f==='org'){const v=draft.v;sheet('Organisers',`<div class="sq" style="grid-template-columns:1fr 1fr">${PAGES.map(p=>{const on=v.includes(p);return`<button ${on?(v.length>1?`data-frem="${p}"`:''):`data-fadd="${p}"`} aria-pressed="${on}">${p}</button>`}).join('')}</div>${v.length>1?'':'<p class="why">An event needs at least one organiser.</p>'}${PAGES.every(p=>v.includes(p))?'<div style="border:2px solid var(--line);border-radius:18px;padding:14px"><b style="font-size:17px">All your pages are on</b><p class="why" style="margin:6px 0 10px">Every live organiser page you run is already linked. To add another page, ask the Bachata Calendar team.</p><button class="ghost" data-x="orgask">Ask the team</button></div>':''}${done}`)}
  else if(f==='session'){
    const s=draft.s;
    let h='<div><span class="lab">Type</span>'+chips(['Class','Masterclass','Party','Performance'],s.type,'type')+'</div>';
    h+=`<label>Name<input id="title" data-in="title" value="${esc(s.title)}" placeholder="${s.type}"></label><div class="two"><label>Starts<input id="start" data-in="start" type="time" value="${s.start}"></label><label>Ends (you can leave this)<input id="end" data-in="end" type="time" value="${s.end}"></label></div>`;
    if(s.type==='Class'||s.type==='Masterclass')h+=`<div><span class="lab">Level</span>${chips(LEVELS,s.level,'level')}</div>`;
    if(role(s.type))h+=`<div><span class="lab">${role(s.type)==='DJ'?'DJs':'Teachers'}</span>${(s.who||[]).map((w,i)=>`<div class="row">${face(w.name)}<span><b>${esc(w.name)}</b>${w.invited?'<small>Invited</small>':''}</span><button class="link" data-rm="${i}">Remove</button></div>`).join('')}<button class="add" data-x="addwho">+ Add a ${role(s.type)}</button></div>`;
    if(draft.err)h+='<p class="why" style="color:var(--red)">Add the start time.</p>';
    h+=`<button class="main" data-x="done">${draft.k<0?'Add it':'Done'}</button>`;
    if(draft.k>=0)h+='<button class="quiet" data-x="remove">Remove this one</button>';
    sheet(draft.k<0?'Add a class or party':s.type,h);
  }
  else if(f==='place'){V=blankVenue();return venue('start',{})}
  else if(f==='price'){
    sheet('Tickets',ticketBody(draft.p,draft.view,true,'done',draft.err,false));
  }
  else if(f==='flyer')pictures();
  else if(f==='video')videoSheet();
  else if(f==='guests')guestSheet();
  else if(f==='raffle')raffleSheet();
  else if(f==='words')describe();
  $('sheet').scrollTop=top;
}
function monthlyPick(){
  if(draft.repeat!=='Every month'||!draft.v)return'';
  const[y,m,d]=draft.v.split('-').map(Number),M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const ord=d+(d%100>=11&&d%100<=13?'th':({1:'st',2:'nd',3:'rd'})[d%10]||'th'),nth=Math.ceil(d/7),dow=new Date(Date.UTC(y,m-1,d)).getUTCDay();
  const next=byDay=>[0,1,2,3].map(i=>{const first=new Date(Date.UTC(y,m-1+i,1)),mo=M[first.getUTCMonth()],len=new Date(Date.UTC(y,m+i,0)).getUTCDate();
    if(byDay)return d<=len?d+' '+mo:'<s style="color:#8a5a00">no '+mo+'</s>';
    const a=1+(dow-first.getUTCDay()+7)%7;return(nth>4?a+7*Math.floor((len-a)/7):a+7*(nth-1))+' '+mo}).join(', ');
  const choice=(by,label,dates)=>'<button data-by="'+by+'" aria-pressed="'+(draft.by===by)+'">'+label+'<span style="display:block;font-size:14px;font-weight:600;margin-top:4px">'+dates+'</span></button>';
  return'<div class="sq" style="grid-template-columns:1fr">'+choice('week',(['First','Second','Third','Fourth'][nth-1]||'Last')+' '+weekday(draft.v),next(false))+choice('day','The '+ord,next(true))+'</div>'
    +(draft.by==='day'&&d>=29?'<p role="status" style="margin:0;border:2px solid #b97309;background:#fdf1d8;border-radius:14px;padding:12px;font-weight:700;text-align:center">Not every month has a '+ord+'. Those months get no date.</p>':'');
}
function open(f,k){
  draft={f,k:-1};
  if(f==='name'||f==='words')draft.v=n[f];
  if(f==='music'||f==='org')draft.v=[...n[f]];
  if(f==='date'){draft.v=n.date;draft.repeat=n.repeat;draft.by=n.by||'week'}
  if(f==='price')draft.p=JSON.parse(JSON.stringify(n.pay));
  if(f==='session'){draft.k=k??-1;draft.s=k===undefined?{type:'Class',title:'',start:'',end:'',level:'',who:[]}:{...n.s[k]}}
  $('sheet').scrollTop=0;form();
}
function changed(){n.touched=true;saved=!!n.name.trim();close();render()}
function list(){
  const d=b.dataset;
  if(d.vx){const top=d.vx==='fact'||d.vx==='stepfree'?$('sheet').scrollTop:0;venue(d.vx,d);$('sheet').scrollTop=top;return}
  if(d.tv){draft.view=d.tv;draft.err=false;if(d.tv==='sell'&&!draft.p.types[0].qty)draft.p.types[0].qty='50';if(d.tv==='door'||d.tv==='free'){draft.p[d.tv]=true;n.pay=JSON.parse(JSON.stringify(draft.p));n.touched=true;saved=!!n.name.trim();render()}form();$('sheet').scrollTop=0;return}
  if(d.off){draft.p[d.off]=false;n.pay=JSON.parse(JSON.stringify(draft.p));n.touched=true;saved=!!n.name.trim();render();return form()}
  if(d.q){draft.p.types[0].qty=d.q;return form()}
  if(d.x==='tkback')return form();
  if(d.x==='tkhold'||d.x==='tkholdpay'){if(!String(draft.p.types[0].price).trim()){draft.err=true;return form()}draft.p.online=true;draft.p.held=true;n.pay=JSON.parse(JSON.stringify(draft.p));n.touched=true;saved=!!n.name.trim();render();
    const kept='<div class="note" style="margin:0;text-align:center">Saved. Not on sale until payments are connected.</div>';
    return d.x==='tkhold'?sheet('Tickets',kept+payWords()+'<button class="ghost" data-x="tkback">Back to the ticket</button>'):sheet('Stripe',kept+'<p class="why">Stripe opens here. Your ticket is kept.</p><button class="ghost" data-x="tkback">Back to the ticket</button>')}
  if(d.x==='tksell'){if(!String(draft.p.types[0].price).trim()){draft.err=true;return form()}draft.p.online=true;n.pay=draft.p;changed();return}
  if(d.x==='tklink'){if(!draft.p.link.trim()){draft.err=true;return form()}n.pay=draft.p;changed();return}
  if(d.tab){if(d.tab!=='Events')sheet(d.tab,'<p class="why">Same as today. Not redrawn.</p>');return}
  if(d.x==='more'){draft.p.more=!draft.p.more;return form()}
  if(d.x==='addtype'){draft.p.types.push({name:'',price:'',qty:''});return form()}
  if(d.f)open(d.f);
  else if(d.sw){n[d.sw]=!n[d.sw];kept()}
  else if(d.role){n.r.role=d.role;kept()}
  else if(d.aud){n.r.who=d.aud;kept()}
  else if(d.win){n.r.winners+=+d.win;kept()}
  else if(d.x==='gadd'){const name=(draft.name||'').trim();if(name){n.g.names.push({name,weekly:!!draft.weekly});draft.name='';kept()}}
  else if(d.gone){n.g.names.splice(+d.gone,1);kept()}
```
