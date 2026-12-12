# New event page, part B: sheet host + Name, When and Description sheets (ledger row create-4-steps)

Size: 5 files, 400 lines
Repo 123constante/bachata-website, base main. Flag `organiserMatchCreate` (already exists) stays off.

## Design (frozen mockup, 390x844, px exact)
On this brief branch: `docs/briefs/new-night/sheet-name.json`, `sheet-date.json`, `sheet-words.json` (every element: box, font, colour, border, radius, padding, margin, gap). The mockup source lines that drive behaviour are at the end of this brief. Read with `git fetch origin brief/new-night-b && git show origin/brief/new-night-b:docs/briefs/new-night/sheet-name.json`. Build from these values, not from this description.

## Inventory first
BEFORE building, write INVENTORY.md (in the PR body, not a sixth file): every field, state and option of these three sheets from the admin app, the current Website (`v2/NameSheet`, `sheets.tsx`, `v2/AboutSheet`, `model.ts`) and the public event page, each with file:line, GAPs listed. End with a coverage count.

## Files (only these, all under `src/modules/organiser/p3/new/`)
1. New `newNightSheets.tsx`: the host. Gets the open `SheetId`, the draft, a commit function and close. Parts C, D, E will each add their own sheet here in parallel, so keep one entry per id on its own line with a comment line between entries. Also holds the Description sheet.
2. New `sheetsNameDate.tsx`: Name and When sheets.
3. New `sheetsB.css`, every rule scoped under a root class of these sheets.
4. `NewNightPage.tsx`: render the host with the existing `sheet` state (today only the setter is used).
5. New `__tests__/newNightSheetsB.test.tsx`.

## Behaviour
- Reuse `v2/V2Sheet` as the frame if its DOM can reach the spec values with scoped CSS; else a small frame in the host.
- A sheet edits a local copy. Done writes it to the draft (existing save sends it). Close discards. Unchanged value = just close.
- Name: maxlength 120, placeholder "Name your event"; weekly repeat shows the "same for every <weekday>" note.
- When: chips One event / Every week / Every month / Pick dates + date input, written to the existing `CreateDraft` repeat fields. Past dates follow the rule the wizard already uses.
- Description: full screen. "Write it for me" and "Tidy my words" are shown DISABLED with the mockup note; no AI call exists and none is added. Show them as the mockup does while unnamed; once named, hide them.
- Typed input is never lost: a failed save keeps the text in the draft.

## Tests
Each sheet: opens from its chip/row, Done writes the draft, Close does not, unchanged Done does not dirty the draft. AI buttons disabled. Flag off: wizard unchanged.

## Rules
HTML entities in JSX. Font stack says `"Inter Variable"`. px sizes. 44px minimum tap targets. Do not touch density-excluded files or `ui/dialog.tsx`. PR body from the template; both body check scripts exit 0.

## Mockup source (behaviour only)

```js
  !paid()&&['price','Say how dancers pay'],
  !n.pics.length&&['flyer','Add a flyer']].filter(Boolean);
const dateWords=()=>!n.date?'Pick a date':n.repeat==='One event'?day(n.date):n.repeat==='Every week'?`Every ${day(n.date).split(' ')[0]}, from ${day(n.date)}`:n.repeat==='Every month'?`Every month, from ${day(n.date)}`:`${day(n.date)}, more dates to pick`;
const bigDate=()=>!n.date?'Pick a date':n.repeat==='Every week'?'Every '+weekday(n.date):n.repeat==='Every month'?'Every month':short(n.date);
  }
}
function describe(){
  $('sheet').className='sheet full';
  $('sheet').innerHTML=`<header><button class="x" data-x="done" aria-label="Close">×</button><b>Description</b><button data-x="done">Done</button></header><div class="ai"><button id="aiwrite" data-x="aiwrite">✨ Write it for me</button><button id="aitidy" data-x="aitidy">🧹 Tidy my words</button></div><div class="msg" aria-live="polite"><span id="aimsg"></span><button id="aiundo" data-x="aiundo">Put my words back</button></div><textarea id="words" data-in="v" aria-label="Description" placeholder="Type or paste your post here">${esc(draft.v)}</textarea><div class="links" id="links"></div>`;
  $('scrim').hidden=false;
  descState();
}
function descState(){
  const v=draft.v,named=!!n.name.trim();
  $('words').readOnly=!!draft.busy;
  $('aiwrite').disabled=draft.busy||!named;
  $('aitidy').disabled=draft.busy||!v.trim();
  $('aiundo').hidden=draft.busy||draft.before==null;
  $('aimsg').textContent=draft.note||(!named?'Name your event first, then it can write for you.':!v.trim()?'To tidy, type or paste something first.':'');
  const found=(v.match(/(https?:\/\/|www\.|instagram\.com\/)\S+/gi)||[]).length;
  $('links').hidden=!found;
  $('links').textContent=found===1?'✓ 1 link. Dancers can tap it.':`✓ ${found} links. Dancers can tap them.`;
}
function written(){
  const times=[...n.s].sort((a,b)=>a.start.localeCompare(b.start)).map(s=>`${time(s.start)} ${s.title}${s.level?' ('+s.level+')':''}`).join('\n');
  return[n.name.trim(),[n.date&&dateWords(),n.place].filter(Boolean).join(' at '),times,'See you on the floor!'].filter(Boolean).join('\n\n');
}
function ai(make,said,waiting){
  const d=draft,old=d.v;
  d.busy=true;d.note=waiting;descState();
  setTimeout(()=>{if(draft!==d)return;d.before=old;d.v=make(old);d.busy=false;d.note=said;$('words').value=d.v;descState()},900);
}
function sheet(title,body,x='close',word='Close'){$('sheet').className='sheet';$('sheet').innerHTML=`<header>${title}<button class="link" data-x="${x}">${word}</button></header>${body}`;$('scrim').hidden=false}
  if(f==='name')sheet('Name',`<input id="name" data-in="v" aria-label="What is your event called?" placeholder="Name your event" value="${esc(draft.v)}" maxlength="120" style="font-size:27px;font-weight:800;min-height:80px;text-align:center">${n.repeat==='Every week'&&n.date?`<p class="why">The name is the same for every ${weekday(n.date)}.</p>`:''}${done}`);
  else if(f==='date')sheet('When',`${chips(REPEATS,draft.repeat,'rep')}<label>${draft.repeat==='One event'?'Date':'First date'}<input id="date" data-in="v" type="date" value="${draft.v}" style="font-size:24px;font-weight:800;min-height:80px;text-align:center"></label><div id="monthly" style="display:contents">${monthlyPick()}</div>${done}`);
  if(f==='name'||f==='words')draft.v=n[f];
  if(f==='music'||f==='org')draft.v=[...n[f]];
  if(f==='date'){draft.v=n.date;draft.repeat=n.repeat;draft.by=n.by||'week'}
    if(f==='name'||f==='words'||f==='music'||f==='org')n[f]=draft.v;
    if(f==='date'){n.date=draft.v;n.repeat=draft.repeat;n.by=draft.by}
217:const REPEATS=['One event','Every week','Every month','Pick dates'];
218-const PAGES=['Latin Nights London','Sunday Social Crew'];
219-const LEVELS=['Beginner','Improver','Intermediate','Advanced'];
220-const NAMES={teacher:['Ana Example','Andre Sample'],DJ:['DJ Example','DJ Sample']};
--
310:function describe(){
311-  $('sheet').className='sheet full';
312-  $('sheet').innerHTML=`<header><button class="x" data-x="done" aria-label="Close">×</button><b>Description</b><button data-x="done">Done</button></header><div class="ai"><button id="aiwrite" data-x="aiwrite">✨ Write it for me</button><button id="aitidy" data-x="aitidy">🧹 Tidy my words</button></div><div class="msg" aria-live="polite"><span id="aimsg"></span><button id="aiundo" data-x="aiundo">Put my words back</button></div><textarea id="words" data-in="v" aria-label="Description" placeholder="Type or paste your post here">${esc(draft.v)}</textarea><div class="links" id="links"></di
313-  $('scrim').hidden=false;
--
316:function descState(){
317-  const v=draft.v,named=!!n.name.trim();
318-  $('words').readOnly=!!draft.busy;
319-  $('aiwrite').disabled=draft.busy||!named;
--
463:function monthlyPick(){
464-  if(draft.repeat!=='Every month'||!draft.v)return'';
465-  const[y,m,d]=draft.v.split('-').map(Number),M=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
466-  const ord=d+(d%100>=11&&d%100<=13?'th':({1:'st',2:'nd',3:'rd'})[d%10]||'th'),nth=Math.ceil(d/7),dow=new Date(Date.UTC(y,m-1,d)).getUTCDay();
```
