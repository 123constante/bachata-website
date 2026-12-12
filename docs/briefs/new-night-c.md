# New event page: part C, session and place sheets

Size: 5 files, 400 lines
Repo 123constante/bachata-website, base main. Flag `organiserMatchCreate` (already exists) stays off.

## Design (frozen mockup, 390x844, px exact)
On this brief branch: `docs/briefs/new-night/sheet-session.json`, `docs/briefs/new-night/sheet-place.json` (every element: box, font, colour, border, radius, padding, margin, gap). Read with `git show origin/brief/new-night-c:docs/briefs/new-night/<name>.json`. Build from these values, not from a description.

## Inventory first
BEFORE building, write INVENTORY.md (in the PR body, not a sixth file): every field, state and option of these sheets from the admin app, the current Website and the public event page, each with file:line, GAPs listed. End with a coverage count.

## Files (all under src/modules/organiser/p3/new/)
1. New `SheetSession.tsx`: type chips, name, start, end, level, teachers, "Add it". Reuse the row shape of `v2/SessionSheetV2` and the existing teachers picker. "Ends (you can leave this)": an empty end is allowed in the sheet (server go-live still refuses it until a separate DB change; do not work around that).
2. New `SheetPlace.tsx`: "Find it by" chooser (Venue name, Postcode, Google Maps link) with Back, then the existing find/check flow (`shared/VenueAddSheet`, `shared/venueAdd.ts`). No new lookup code.
3. New `sheetsC.css`, every rule scoped.
4. `newNightSheets.tsx`: register `session` and `place` (check the SheetId names in NewNightPage).
5. New `__tests__/newNightSheetsC.test.tsx`.

## Rules
A sheet edits a local copy. Done writes the draft (existing save sends it). Close discards. Unchanged = just close. Typed input is never lost on a failed save. HTML entities in JSX. Font stack says "Inter Variable". px sizes. 44px minimum tap targets. Do not touch density-excluded files or ui/dialog.tsx. Do not edit a file outside the list. In newNightSheets.tsx add only your import and your own case line(s) under the comment line, plus your title in TITLE: other workers add theirs in parallel. PR body from the template; both body check scripts exit 0.

## Mockup source (behaviour only; CSS comes from the spec json)
```js
const blankVenue=()=>({step:'find',q:'',name:'',street:'',city:'',post:'',web:'',phone:'',photo:false,step_free:false,facts:{},err:'',near:false});
let V=blankVenue();
function venueBase(k,d){
  const field=(key,label,attrs)=>'<label>'+label+'<input data-va="'+key+'" '+(attrs||'')+' value="'+esc(V[key])+'"></label>';
  const row=(act,title,note)=>'<button class="row" data-vx="'+act+'"><span><b>'+title+'</b>'+(note?'<small>'+note+'</small>':'')+'</span><i>&rsaquo;</i></button>';
  if(k==='start'){if(V.step==='find')V.err=''}
  else if(k==='back')return close()
  else if(k==='pick'){const near=d.near==='1';Object.assign(V,near?{name:'Vaults Basement',street:'2 Example Street',city:'London',post:'W1 1AA',near:true}:{name:'Sample Dance Rooms',street:'14 Example Road',city:'London',post:'E1 1AA',near:false},{step:'check',err:''})}
  else if(k==='link'||k==='postcode')V.err=k==='link'?'Paste the Google Maps link in the box above.':'Type the postcode in the box above.';
  else if(k==='card'||k==='again')V.step=k==='again'?'find':'check';
  else if(k==='photo'||k==='web'||k==='dancers')V.step=k;
  else if(k==='addphoto')V.photo=!V.photo;
  else if(k==='stepfree')V.step_free=!V.step_free;
  else if(k==='fact'){const[f,v]=d.fact.split(':');V.facts[f]=V.facts[f]===v?'':v}
  else if(k==='save'||k==='diff'){
    if(!V.name.trim())V.err='Add the venue name to save.';
    else if(k==='save'&&V.near)V.step='nearby';
    else{n.place=V.name.trim()+', '+V.city.trim();V=blankVenue();return changed()}
  }
  else if(k==='usenear'){n.place='The Vaults Bar, Soho';V=blankVenue();return changed()}
  const sub=(title,body)=>sheet(title,body+'<button class="main" data-vx="card">Done</button>');
  if(V.step==='photo')return sub('Photo','<button class="ghost" data-vx="addphoto">'+(V.photo?'Remove':'Add a photo')+'</button>'+(V.photo?'<p class="why">Photo added</p>':''));
  if(V.step==='web')return sub('Website and phone',field('web','Website (optional)','inputmode="url"')+field('phone','Phone (optional)','inputmode="tel"'));
  if(V.step==='dancers'){
    const set=(title,f,opts)=>'<p><b>'+title+'</b></p><div class="sq" style="grid-template-columns:repeat('+opts.length+',1fr)">'+opts.map(o=>'<button data-vx="fact" data-fact="'+f+':'+o+'" aria-pressed="'+(V.facts[f]===o)+'">'+o+'</button>').join('')+'</div>';
    return sub('For dancers','<div class="sq" style="grid-template-columns:1fr"><button data-vx="stepfree" aria-pressed="'+V.step_free+'">Step-free / wheelchair access</button></div>'+set('Floor','floor',['Wood','Sprung','Tiles','Concrete'])+set('Cloakroom','cloakroom',['Yes','No'])+set('Bar','bar',['Yes','No'])+set('Free water','water',['Yes','No'])+'<p class="why">Skip any you don&rsquo;t know. Skipped ones don&rsquo;t show to dancers.</p>');
  }
  if(V.step==='nearby')return sheet('Add a venue','<p><b>Is it The Vaults Bar?</b></p><p class="why">We already have a venue 40 m away: The Vaults Bar, Soho.</p><button class="main" data-vx="usenear">Yes, use that one</button><button class="ghost" data-vx="diff">No, it&rsquo;s a different place</button>');
  if(V.step==='check')return sheet('Add a venue','<div class="preview" style="width:100%;height:110px;background:var(--soft);color:var(--mute);font-size:15px">Map with a pin</div><p class="why">Drag the pin if it&rsquo;s in the wrong spot</p>'+field('name','Name')+field('street','Number and street')+field('city','City')+field('post','Postcode')+'<p class="why">Nearest station: Example station, 4 min walk<br>Parking nearby: None found nearby</p><div class="tiles three"><button data-vx="photo"><b>'+(V.photo?'✓':'+')+'</b>Photo</button><button data-vx="web"><b>'+(V.web||V.phone?'✓':'+')+'</b>Website</button><button data-vx="dancers"><b>'+(V.step_free||Object.values(V.facts).some(Boolean)?'✓':'+')+'</b>For dancers</button></div>'+(V.err?'<p style="color:var(--red);font-weight:700">'+V.err+'</p>':'')+'<button class="main" data-vx="save">Save venue</button><button class="link" data-vx="again">Start again</button>');
  sheet('Add a venue',field('q','Where is it?','placeholder="Venue name, Google Maps link or postcode"')+(V.err?'<p class="why">'+V.err+'</p>':'')+'<p><b>Map results</b></p>'+row('pick','Sample Dance Rooms','14 Example Road, E1 1AA, London')+'<button class="row" data-vx="pick" data-near="1"><span><b>Vaults Basement</b><small>2 Example Street, W1 1AA, London</small></span><i>&rsaquo;</i></button><p><b>Not there?</b></p>'+row('link','Paste a Google Maps link')+row('postcode','Use postcode instead')+'<button class="link" data-vx="back">Back</button>');
}
const VHOW={name:'Venue name',post:'Postcode',link:'Google Maps link'};
const vCard=(act,name,note,near)=>'<button data-vx="'+act+'"'+(near?' data-near="1"':'')+'>'+name+'<span style="display:block;font-size:13px;font-weight:600;color:var(--mute)">'+note+'</span></button>';
const vBack=to=>'<button class="link" data-vx="'+to+'">Back</button>';
function vFind(){
  if(V.found)return sheet('Which one is it?','<div class="sq" style="grid-template-columns:1fr">'+vCard('usenear','The Vaults Bar','Soho &middot; already on Bachata Calendar')+vCard('pick','Sample Dance Rooms','14 Example Road, E1 1AA')+vCard('pick','Vaults Basement','2 Example Street, W1 1AA',true)+'</div><button class="ghost" data-vx="again2">None of these</button>');
  if(!V.how)return sheet('Find it by',(n.place?'<p class="why">Now: '+esc(n.place)+'</p>':'')+'<div class="sq" style="grid-template-columns:1fr">'+Object.keys(VHOW).map(k=>'<button data-vx="how" data-how="'+k+'">'+VHOW[k]+'</button>').join('')+'</div>'+vBack('back'));
  sheet(VHOW[V.how],'<input data-va="q" aria-label="'+VHOW[V.how]+'" placeholder="'+VHOW[V.how]+'" value="'+esc(V.q)+'" style="font-size:25px;font-weight:800;min-height:80px;text-align:center">'+(V.err?'<p style="color:var(--red);font-weight:700;text-align:center">'+V.err+'</p>':'')+'<button class="main" data-vx="find">Find it</button>'+vBack('again2'));
}
function vCheck(){
  sheet('Is this it?','<div style="text-align:center"><b style="display:block;font-size:28px;line-height:1.15">'+esc(V.name)+'</b><span class="why">'+esc(V.street+', '+V.post)+'</span></div><div class="preview" style="width:100%;height:150px;background:var(--soft);color:var(--mute);font-size:15px">Map with a pin</div><button class="main" data-vx="save">Yes, save venue</button><button class="ghost" data-vx="fix">Change or add details</button><button class="link" data-vx="again">No, start again</button>');
}
function venue(k,d){
  if(k==='pick')V.fix=false;
  if(k==='fix'||k==='card')V.fix=true;
  if(k==='again'||k==='again2'){V.found=false;V.how='';V.q='';V.err='';V.fix=false}
  if(k==='how'){V.how=d.how;V.err=''}
  if(k==='find'){V.found=!!V.q.trim();V.err=V.found?'':'Type it first.'}
  venueBase(k==='again2'?'again':k,d);
  if(k==='back'||$('scrim').hidden)return;
  if(V.step==='find')vFind();else if(V.step==='check'&&!V.fix)vCheck();
}
// form(), session and place branches:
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
```
